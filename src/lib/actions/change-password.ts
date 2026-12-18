"use server";

import bcrypt from "bcryptjs";
import { z } from "zod";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { logActivity } from "@/lib/activity-log";
import { validateNewPassword } from "@/lib/password-policy";
import { notifyAccountChange } from "@/lib/security-alerts";

export type ChangePasswordState = { error?: string; success?: boolean };

const schema = z
  .object({
    currentPassword: z.string().min(1, "Enter your current password"),
    newPassword: z.string().min(8, "New password must be at least 8 characters"),
    confirmPassword: z.string().min(1, "Confirm your new password"),
  })
  .refine((data) => data.newPassword === data.confirmPassword, {
    message: "New passwords don't match",
    path: ["confirmPassword"],
  });

export async function changePassword(
  _prevState: ChangePasswordState,
  formData: FormData
): Promise<ChangePasswordState> {
  const session = await auth();
  if (!session) return { error: "Not authenticated" };

  const parsed = schema.safeParse({
    currentPassword: formData.get("currentPassword"),
    newPassword: formData.get("newPassword"),
    confirmPassword: formData.get("confirmPassword"),
  });
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Invalid input" };
  }

  const user = await prisma.user.findUnique({ where: { id: session.user.id } });
  if (!user || !user.password) return { error: "Not authenticated" };

  const currentValid = await bcrypt.compare(parsed.data.currentPassword, user.password);
  if (!currentValid) {
    return { error: "Current password is incorrect" };
  }

  const sameAsOld = await bcrypt.compare(parsed.data.newPassword, user.password);
  if (sameAsOld) {
    return { error: "New password must be different from your current password" };
  }

  const passwordError = await validateNewPassword(parsed.data.newPassword, { email: user.email, name: user.name });
  if (passwordError) return { error: passwordError };

  const hashed = await bcrypt.hash(parsed.data.newPassword, 10);
  await prisma.user.update({ where: { id: user.id }, data: { password: hashed } });

  // A changed password signs out every OTHER device (keep this one).
  const sid = (session.user as { sid?: string }).sid;
  await prisma.activeSession.updateMany({
    where: { userId: user.id, revokedAt: null, ...(sid ? { id: { not: sid } } : {}) },
    data: { revokedAt: new Date() },
  });
  await prisma.trustedDevice.deleteMany({ where: { userId: user.id } });
  await logActivity(prisma, {
    actorId: user.id,
    agencyId: user.agencyId,
    action: "PASSWORD_CHANGED",
    description: `${user.name} changed their password`,
  });
  await notifyAccountChange(user.id, "Your password was changed", "Your account password was just changed. All your other devices were signed out.");

  return { success: true };
}