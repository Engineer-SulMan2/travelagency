import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { searchFlights } from "@/lib/flights/provider";
import { runBirthdayReminders } from "@/lib/birthdays";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

// Runs once a day (see vercel.json). Re-checks the least recently checked
// alerts, up to a small batch so one run never times out.
const BATCH = 20;

export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || req.headers.get("authorization") !== `Bearer ${secret}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  // Customer birthday reminders ride along on this daily cron.
  let birthdays: { withBirthday: number; notified: number } | { error: string };
  try {
    birthdays = await runBirthdayReminders();
  } catch (err) {
    birthdays = { error: err instanceof Error ? err.message : "failed" };
    console.error("[birthdays]", err);
  }

  const today = new Date().toISOString().slice(0, 10);

  // Alerts whose travel date has passed are finished.
  await prisma.priceAlert.updateMany({
    where: { active: true, departDate: { lt: today } },
    data: { active: false },
  });

  const alerts = await prisma.priceAlert.findMany({
    where: { active: true },
    orderBy: { lastCheckedAt: { sort: "asc", nulls: "first" } },
    take: BATCH,
  });

  let checked = 0;
  let notified = 0;
  let failed = 0;

  for (const a of alerts) {
    try {
      const results = await searchFlights({
        tripType: "ONE_WAY",
        legs: [{ origin: a.origin, destination: a.destination, departureDate: a.departDate }],
        passengers: 1,
        cabinClass: "ECONOMY",
      });
      checked++;

      const cheapest = results.length ? Math.min(...results.map((r) => r.netFare)) : null;
      const target = Number(a.targetPrice);
      const alreadyTold = a.notifiedPrice == null ? null : Number(a.notifiedPrice);

      const shouldNotify = cheapest != null && cheapest <= target && (alreadyTold == null || cheapest < alreadyTold);

      await prisma.$transaction(async (tx) => {
        await tx.priceAlert.update({
          where: { id: a.id },
          data: {
            lastPrice: cheapest,
            lastCheckedAt: new Date(),
            ...(shouldNotify ? { notifiedPrice: cheapest } : {}),
          },
        });
        if (shouldNotify) {
          const owner = await tx.user.findUnique({ where: { id: a.userId }, select: { role: true } });
          const isAdmin = owner?.role === "SUPER_ADMIN" || owner?.role === "AGENCY_ADMIN";
          await tx.notification.create({
            data: {
              userId: a.userId,
              type: "PRICE_ALERT",
              title: `Fare drop: ${a.origin} → ${a.destination}`,
              message: `Cheapest net fare for ${a.departDate} is now PKR ${Math.round(cheapest!).toLocaleString("en-PK")} (your target: PKR ${Math.round(target).toLocaleString("en-PK")}).`,
              link: isAdmin ? "/admin/flights" : "/agent/flights",
            },
          });
        }
      });
      if (shouldNotify) notified++;
    } catch (err) {
      failed++;
      console.error("[price-alerts]", a.id, err instanceof Error ? err.message : err);
      // Mark as checked so one broken route doesn't starve the others.
      await prisma.priceAlert.update({ where: { id: a.id }, data: { lastCheckedAt: new Date() } });
    }
  }

  return NextResponse.json({ alerts: alerts.length, checked, notified, failed, birthdays });
}