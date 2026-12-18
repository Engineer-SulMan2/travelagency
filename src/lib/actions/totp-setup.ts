"use server";

import QRCode from "qrcode";
import { revalidatePath } from "next/cache";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { generateTotpSecret, getOtpauthUri, verifyTotpCode } from "@/lib/totp";
import { rateLimit, tooManyMessage } from "@/lib/rate-limit";
import { replaceBackupCodes, countBackupCodes } from "@/lib/backup-codes";
import { notifyAccountChange } from "@/lib/security-alerts";

// backupCodes is only present right after codes are generated — it's the
// one and only time the plain codes are available.
export type TotpActionState = { error?: string; success?: boolean; backupCodes?: string[] };
export type TotpSetupData = { secret: string; qrCodeDataUrl: string };

export async function startTotpSetup(): Promise<TotpSetupData | { error: string }> {
  const session = await auth();
  if (!session) return { error: "Not authenticated" };

  const user = await prisma.user.findUnique({ where: { id: session.user.id } });
  if (!user) return { error: "Not authenticated" };

  const secret = generateTotpSecret();
  // Stored immediately so confirmTotpSetup can verify against it, but
  // totpEnabled stays false — and therefore has no effect on login — until
  // the user proves they scanned it correctly.
  await prisma.user.update({ where: { id: user.id }, data: { totpSecret: secret, totpEnabled: false } });

  const uri = getOtpauthUri(user.email, secret);
  const qrCodeDataUrl = await QRCode.toDataURL(uri, { width: 220, margin: 1 });

  return { secret, qrCodeDataUrl };
}

export async function confirmTotpSetup(code: string): Promise<TotpActionState> {
  const session = await auth();
  if (!session) return { error: "Not authenticated" };

  const limited = await rateLimit(`totp:confirm:${session.user.id}`, 10, 600);
  if (!limited.ok) return { error: tooManyMessage(limited) };

  const user = await prisma.user.findUnique({ where: { id: session.user.id } });
  if (!user?.totpSecret) return { error: "Start setup first" };

  const valid = verifyTotpCode(user.email, user.totpSecret, code);
  if (!valid) return { error: "Incorrect code. Please try again." };

  await prisma.user.update({ where: { id: user.id }, data: { totpEnabled: true } });
  // Fresh recovery codes every time 2FA is switched on.
  const backupCodes = await replaceBackupCodes(user.id);

  revalidatePath("/admin/security");
  revalidatePath("/agent/security");
  return { success: true, backupCodes };
}

export async function disableTotp(code: string): Promise<TotpActionState> {
  const session = await auth();
  if (!session) return { error: "Not authenticated" };

  const limited = await rateLimit(`totp:disable:${session.user.id}`, 5, 600);
  if (!limited.ok) return { error: tooManyMessage(limited) };

  const user = await prisma.user.findUnique({ where: { id: session.user.id } });
  if (!user?.totpEnabled || !user.totpSecret) return { error: "Authenticator app isn't enabled" };

  const valid = verifyTotpCode(user.email, user.totpSecret, code);
  if (!valid) return { error: "Incorrect code" };

  await prisma.$transaction([
    prisma.user.update({ where: { id: user.id }, data: { totpSecret: null, totpEnabled: false } }),
    prisma.backupCode.deleteMany({ where: { userId: user.id } }),
  ]);
  await notifyAccountChange(user.id, "Two-factor authentication was turned off", "The authenticator app was removed from your account. Anyone with your password can now sign in with an emailed code only.");

  revalidatePath("/admin/security");
  revalidatePath("/agent/security");
  return { success: true };
}

/** Throws away the old codes (used or not) and issues a new set. Needs a current authenticator code. */
export async function regenerateBackupCodes(code: string): Promise<TotpActionState> {
  const session = await auth();
  if (!session) return { error: "Not authenticated" };

  const limited = await rateLimit(`totp:regen:${session.user.id}`, 5, 600);
  if (!limited.ok) return { error: tooManyMessage(limited) };

  const user = await prisma.user.findUnique({ where: { id: session.user.id } });
  if (!user?.totpEnabled || !user.totpSecret) return { error: "Authenticator app isn't enabled" };

  if (!verifyTotpCode(user.email, user.totpSecret, code)) return { error: "Incorrect code" };

  const backupCodes = await replaceBackupCodes(user.id);
  await notifyAccountChange(user.id, "New 2FA backup codes were generated", "A new set of backup codes was created for your account. The old codes no longer work.");
  return { success: true, backupCodes };
}

export async function getBackupCodeStatus(): Promise<{ remaining: number }> {
  const session = await auth();
  if (!session) return { remaining: 0 };
  return { remaining: await countBackupCodes(session.user.id) };
}

export async function getTotpStatus(): Promise<{ enabled: boolean }> {
  const session = await auth();
  if (!session) return { enabled: false };

  const user = await prisma.user.findUnique({ where: { id: session.user.id }, select: { totpEnabled: true } });
  return { enabled: user?.totpEnabled ?? false };
}
