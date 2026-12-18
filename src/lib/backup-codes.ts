import crypto from "crypto";
import { prisma } from "@/lib/prisma";

// One-time recovery codes for accounts that use an authenticator app.
// If the phone is lost, a backup code lets the user sign in once and set up
// a new authenticator. Only an HMAC of each code is stored.

// No 0/O/1/I so codes are easy to read out or copy by hand.
const ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const CODE_LENGTH = 10;
export const BACKUP_CODE_COUNT = 10;

function pepper(): string {
  const s = process.env.AUTH_SECRET;
  if (!s) throw new Error("AUTH_SECRET is not set");
  return s;
}

export function normalizeBackupCode(input: string): string {
  return input.toUpperCase().replace(/[^A-Z0-9]/g, "");
}

function hashCode(userId: string, normalized: string): string {
  return crypto.createHmac("sha256", pepper()).update(`${userId}:${normalized}`).digest("hex");
}

function makeCode(): string {
  let raw = "";
  for (let i = 0; i < CODE_LENGTH; i++) raw += ALPHABET[crypto.randomInt(ALPHABET.length)];
  return `${raw.slice(0, 5)}-${raw.slice(5)}`;
}

/** Replaces ALL of the user's codes with a fresh set and returns the plain codes (shown once). */
export async function replaceBackupCodes(userId: string): Promise<string[]> {
  const codes = Array.from({ length: BACKUP_CODE_COUNT }, makeCode);
  await prisma.$transaction([
    prisma.backupCode.deleteMany({ where: { userId } }),
    prisma.backupCode.createMany({
      data: codes.map((c) => ({ userId, codeHash: hashCode(userId, normalizeBackupCode(c)) })),
    }),
  ]);
  return codes;
}

/**
 * Atomically marks a matching unused code as used. updateMany with
 * "usedAt: null" in the filter means two parallel requests can never both
 * succeed with the same code.
 */
export async function consumeBackupCode(
  userId: string,
  input: string
): Promise<{ ok: boolean; remaining: number }> {
  const normalized = normalizeBackupCode(input);
  if (normalized.length !== CODE_LENGTH) return { ok: false, remaining: 0 };

  const res = await prisma.backupCode.updateMany({
    where: { userId, codeHash: hashCode(userId, normalized), usedAt: null },
    data: { usedAt: new Date() },
  });
  const remaining = await prisma.backupCode.count({ where: { userId, usedAt: null } });
  return { ok: res.count === 1, remaining };
}

export async function countBackupCodes(userId: string): Promise<number> {
  return prisma.backupCode.count({ where: { userId, usedAt: null } });
}
