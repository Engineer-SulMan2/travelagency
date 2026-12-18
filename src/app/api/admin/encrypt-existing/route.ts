import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { encryptField, blindIndex, isEncrypted } from "@/lib/field-crypto";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

// ONE-TIME migration: encrypts passport numbers that were saved as plain
// text before DATA_ENCRYPTION_KEY existed. Safe to run repeatedly — rows that
// are already encrypted are skipped. Call it until "remaining" is 0:
//   curl -H "Authorization: Bearer $CRON_SECRET" https://thegmtportal.com/api/admin/encrypt-existing
const BATCH = 200;

export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || req.headers.get("authorization") !== `Bearer ${secret}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (!process.env.DATA_ENCRYPTION_KEY) {
    return NextResponse.json({ error: "Set DATA_ENCRYPTION_KEY first" }, { status: 400 });
  }

  // Rows whose passport is still plain text. Customer/Passenger passports are
  // optional (nullable); the visa one is required, so it has no null check.
  const plainOptional = { AND: [{ passportNumber: { not: null } }, { NOT: { passportNumber: { startsWith: "enc:v1:" } } }] };
  const plainRequired = { NOT: { passportNumber: { startsWith: "enc:v1:" } } };

  let customers = 0;
  let passengers = 0;
  let visas = 0;

  const cs = await prisma.customer.findMany({ where: plainOptional, take: BATCH, select: { id: true, passportNumber: true } });
  for (const c of cs) {
    if (!c.passportNumber || isEncrypted(c.passportNumber)) continue;
    await prisma.customer.update({
      where: { id: c.id },
      data: { passportNumber: encryptField(c.passportNumber), passportHash: blindIndex(c.passportNumber) },
    });
    customers++;
  }

  const ps = await prisma.passenger.findMany({ where: plainOptional, take: BATCH, select: { id: true, passportNumber: true } });
  for (const p of ps) {
    if (!p.passportNumber || isEncrypted(p.passportNumber)) continue;
    await prisma.passenger.update({ where: { id: p.id }, data: { passportNumber: encryptField(p.passportNumber) } });
    passengers++;
  }

  const vs = await prisma.visaBooking.findMany({ where: plainRequired, take: BATCH, select: { id: true, passportNumber: true } });
  for (const v of vs) {
    if (!v.passportNumber || isEncrypted(v.passportNumber)) continue;
    await prisma.visaBooking.update({ where: { id: v.id }, data: { passportNumber: encryptField(v.passportNumber) as string } });
    visas++;
  }

  const [rc, rp, rv] = await Promise.all([
    prisma.customer.count({ where: plainOptional }),
    prisma.passenger.count({ where: plainOptional }),
    prisma.visaBooking.count({ where: plainRequired }),
  ]);

  return NextResponse.json({
    encrypted: { customers, passengers, visas },
    remaining: rc + rp + rv,
    note: rc + rp + rv > 0 ? "Run again until remaining is 0" : "Done",
  });
}