"use server";

import crypto from "crypto";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { sendPasswordResetEmail } from "@/lib/email";
import { rateLimit, getClientIp, tooManyMessage } from "@/lib/rate-limit";
import { verifyCaptcha } from "@/lib/turnstile";
import { validateNewPassword } from "@/lib/password-policy";
import { notifyAccountChange } from "@/lib/security-alerts";

export type ForgotPasswordState = { error?: string; success?: boolean; resetLink?: string };

const emailSchema = z.object({ email: z.string().email() });

export async function requestPasswordReset(
  _prevState: ForgotPasswordState,
  formData: FormData
): Promise<ForgotPasswordState> {
  const parsed = emailSchema.safeParse({ email: formData.get("email") });
  if (!parsed.success) {
    return { error: "Enter a valid email address" };
  }

  const ip = await getClientIp();
  const byIp = await rateLimit(`reset:ip:${ip}`, 5, 3600);
  if (!byIp.ok) return { error: tooManyMessage(byIp) };

  const captchaError = await verifyCaptcha(formData.get("cf-turnstile-response"), ip);
  if (captchaError) return { error: captchaError };
  const byEmail = await rateLimit(`reset:email:${parsed.data.email.toLowerCase()}`, 3, 3600);
  if (!byEmail.ok) return { error: tooManyMessage(byEmail) };

  const user = await prisma.user.findUnique({ where: { email: parsed.data.email } });

  // Don't reveal whether the email exists — but if it does, generate a token.
  if (!user) {
    return { success: true };
  }

  const token = crypto.randomBytes(32).toString("hex");
  const expiresAt = new Date(Date.now() + 60 * 60 * 1000); // 1 hour

  await prisma.passwordResetToken.create({
    data: { userId: user.id, token, expiresAt },
  });

  const path = `/reset-password?token=${token}`;
  const base = (process.env.NEXT_PUBLIC_APP_URL || process.env.AUTH_URL || "https://www.thegmtportal.com").replace(/\/$/, "");

  const { sent } = await sendPasswordResetEmail(user.email, `${base}${path}`);
  if (sent) return { success: true };

  // Showing the link on screen lets ANYONE reset ANY account, so it is only
  // done when ALLOW_ONSCREEN_OTP=true is set explicitly (temporary).
  if (process.env.ALLOW_ONSCREEN_OTP === "true") {
    return { success: true, resetLink: path };
  }
  console.error("[password-reset] email could not be sent for", user.email);
  return { success: true };
}

const resetSchema = z.object({
  token: z.string().min(1),
  password: z.string().min(8, "Password must be at least 8 characters"),
});

export type ResetPasswordState = { error?: string; success?: boolean };

export async function resetPassword(
  _prevState: ResetPasswordState,
  formData: FormData
): Promise<ResetPasswordState> {
  const parsed = resetSchema.safeParse({
    token: formData.get("token"),
    password: formData.get("password"),
  });
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Invalid input" };
  }

  const { token, password } = parsed.data;

  const ip = await getClientIp();
  const limited = await rateLimit(`reset-submit:ip:${ip}`, 10, 3600);
  if (!limited.ok) return { error: tooManyMessage(limited) };

  const resetToken = await prisma.passwordResetToken.findUnique({ where: { token } });
  if (!resetToken || resetToken.usedAt || resetToken.expiresAt < new Date()) {
    return { error: "This reset link is invalid or has expired. Request a new one." };
  }

  const resetUser = await prisma.user.findUnique({
    where: { id: resetToken.userId },
    select: { email: true, name: true },
  });
  const passwordError = await validateNewPassword(password, resetUser ?? undefined);
  if (passwordError) return { error: passwordError };

  const hashedPassword = await bcrypt.hash(password, 10);

  await prisma.$transaction([
    prisma.user.update({ where: { id: resetToken.userId }, data: { password: hashedPassword } }),
    prisma.passwordResetToken.update({ where: { id: resetToken.id }, data: { usedAt: new Date() } }),
    // Anyone holding the old password / an old session is signed out.
    prisma.activeSession.updateMany({ where: { userId: resetToken.userId, revokedAt: null }, data: { revokedAt: new Date() } }),
    prisma.trustedDevice.deleteMany({ where: { userId: resetToken.userId } }),
  ]);

  await notifyAccountChange(
    resetToken.userId,
    "Your password was reset",
    "Your account password was just reset using the 'Forgot password' link. All devices were signed out."
  );

  return { success: true };
}