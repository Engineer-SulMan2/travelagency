import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import {
  isWhatsAppConfigured,
  sendWhatsAppTemplate,
  TEMPLATES,
} from "@/lib/whatsapp";

export const dynamic = "force-dynamic";

// Runs once a day (see vercel.json). Finds confirmed bookings travelling in
// about 3 days whose customer number we have, and sends one reminder each.
// Vercel calls this with "Authorization: Bearer <CRON_SECRET>".
export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || req.headers.get("authorization") !== `Bearer ${secret}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (!isWhatsAppConfigured()) {
    return NextResponse.json({ skipped: "WhatsApp not configured" });
  }

  const DAY = 24 * 60 * 60 * 1000;
  const from = new Date(Date.now() + 2 * DAY);
  const to = new Date(Date.now() + 4 * DAY);

  const links = await prisma.portalLink.findMany({
    where: { customerPhone: { not: null }, reminderSentAt: null, revokedAt: null },
  });

  let sent = 0;
  let failed = 0;

  for (const link of links) {
    const info = await travelInfo(link.productType, link.bookingId);
    if (!info || info.status !== "CONFIRMED") continue;
    if (info.date < from || info.date > to) continue;

    const agency = link.agencyId
      ? await prisma.agency.findUnique({ where: { id: link.agencyId } })
      : null;
    const baseUrl = process.env.NEXT_PUBLIC_APP_URL || process.env.AUTH_URL || "https://www.thegmtportal.com";

    const res = await sendWhatsAppTemplate(link.customerPhone!, TEMPLATES.reminder(), [
      info.ref,
      info.date.toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric", timeZone: "Asia/Karachi" }),
      `${baseUrl.replace(/\/$/, "")}/portal/${link.token}`,
    ]);

    if (res.ok) {
      await prisma.portalLink.update({ where: { id: link.id }, data: { reminderSentAt: new Date() } });
      sent++;
    } else {
      failed++;
      console.error("[travel-reminders]", link.bookingId, res.error, agency?.name ?? "");
    }
  }

  return NextResponse.json({ checked: links.length, sent, failed });
}

async function travelInfo(type: string, id: string) {
  if (type === "FLIGHT") {
    const b = await prisma.booking.findUnique({ where: { id } });
    return b && { ref: b.bookingRef, status: b.status, date: b.departureAt };
  }
  if (type === "HOTEL") {
    const b = await prisma.hotelBooking.findUnique({ where: { id } });
    return b && { ref: b.bookingRef, status: b.status, date: b.checkIn };
  }
  if (type === "PACKAGE") {
    const b = await prisma.packageBooking.findUnique({ where: { id } });
    return b && { ref: b.bookingRef, status: b.status, date: b.travelDate };
  }
  const b = await prisma.visaBooking.findUnique({ where: { id } });
  return b && { ref: b.bookingRef, status: b.status, date: b.travelDate };
}