"use server";

import { z } from "zod";
import { revalidatePath } from "next/cache";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { Role } from "@prisma/client";
import { SHARING, pricePerPerson, type SharingKey } from "@/lib/umrah-pricing";

export type UmrahBuilderState = { error?: string; success?: boolean; created?: number };

const money = z.coerce.number().min(0).max(10_000_000);
const rooms = z.object({ quad: money, triple: money, double: money });

const schema = z.object({
  name: z.string().trim().min(2, "Give the package a name").max(80),
  makkahHotel: z.string().trim().min(2, "Enter the Makkah hotel").max(80),
  madinahHotel: z.string().trim().min(2, "Enter the Madinah hotel").max(80),
  makkahNights: z.coerce.number().int().min(0).max(40),
  madinahNights: z.coerce.number().int().min(0).max(40),
  flight: money,
  visa: money,
  transport: money,
  extras: money,
  makkahRoom: rooms,
  madinahRoom: rooms,
  shares: z.array(z.enum(["quad", "triple", "double"])).min(1, "Pick at least one room sharing"),
  maxSeats: z.coerce.number().int().min(1).optional(),
  validUntil: z.string().optional(),
});

export async function createUmrahPackages(payload: string): Promise<UmrahBuilderState> {
  const session = await auth();
  if (!session) return { error: "Not authenticated" };
  const admin = await prisma.user.findUnique({ where: { id: session.user.id } });
  if (!admin || !([Role.SUPER_ADMIN, Role.AGENCY_ADMIN] as Role[]).includes(admin.role)) {
    return { error: "Not authorized" };
  }

  let raw: unknown;
  try {
    raw = JSON.parse(payload);
  } catch {
    return { error: "Invalid form data" };
  }
  const parsed = schema.safeParse(raw);
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Invalid input" };
  const d = parsed.data;

  if (d.makkahNights + d.madinahNights < 1) return { error: "Add at least one hotel night" };

  const nights = d.makkahNights + d.madinahNights;
  const days = nights + 1;
  const fmt = (n: number) => n.toLocaleString("en-PK");

  const created = await prisma.$transaction(
    d.shares.map((share: SharingKey) => {
      const price = pricePerPerson(d, share);
      const inclusions = [
        d.flight > 0 && "Return flights",
        d.visa > 0 && "Umrah visa",
        d.makkahNights > 0 && `${d.makkahNights} nights at ${d.makkahHotel}, Makkah`,
        d.madinahNights > 0 && `${d.madinahNights} nights at ${d.madinahHotel}, Madinah`,
        d.transport > 0 && "Ground transport",
        d.extras > 0 && "Ziyarat & extras",
        `${SHARING[share].short} room sharing`,
      ].filter(Boolean) as string[];

      const description = [
        `${d.name}: ${nights} nights (${d.makkahNights} Makkah, ${d.madinahNights} Madinah), ${SHARING[share].label.toLowerCase()}.`,
        `Cost per person (PKR): flight ${fmt(d.flight)}, visa ${fmt(d.visa)}, transport ${fmt(d.transport)}, extras ${fmt(d.extras)}, hotels ${fmt(
          price - d.flight - d.visa - d.transport - d.extras
        )}.`,
      ].join(" ");

      return prisma.package.create({
        data: {
          title: `${d.name} — ${SHARING[share].short} sharing`,
          destination: "Makkah & Madinah",
          durationDays: days,
          description,
          inclusions,
          basePrice: price,
          maxSeats: d.maxSeats ?? null,
          category: "UMRAH",
          validUntil: d.validUntil ? new Date(d.validUntil) : null,
          agencyId: admin.agencyId,
        },
      });
    })
  );

  revalidatePath("/admin/packages/manage");
  revalidatePath("/admin/umrah");
  revalidatePath("/agent/umrah");
  return { success: true, created: created.length };
}