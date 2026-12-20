"use server";

import crypto from "crypto";
import bcrypt from "bcryptjs";
import { cookies, headers } from "next/headers";
import { prisma } from "@/lib/prisma";
import {
  TRUSTED_DEVICE_COOKIE,
  TRUSTED_DEVICE_DAYS,
  generateDeviceToken,
  hashDeviceToken,
} from "@/lib/trusted-device";
import { verifyTotpCode } from "@/lib/totp";
import { sendLoginOtpEmail, sendNewLoginEmail } from "@/lib/email";
import { ipMatches } from "@/lib/ip-allowlist";
import { rateLimit, getClientIp, tooManyMessage } from "@/lib/rate-limit";
import { issueLoginTicket } from "@/lib/login-ticket";
import { consumeBackupCode } from "@/lib/backup-codes";
import { verifyCaptcha } from "@/lib/turnstile";
import { checkLoginBurst, notifyAccountChange } from "@/lib/security-alerts";

export type OtpRequestResult = {
  success: boolean;
  error?: string;
  otpCode?: string;
  skipOtp?: boolean;
  method?: "email" | "totp";
};
export type OtpVerifyResult = { success: boolean; error?: string };

function generateOtp() {
  return crypto.randomInt(0, 1_000_000).toString().padStart(6, "0");
}

function describeUserAgent(ua: string | undefined) {
  if (!ua) return "an unknown device";
  const browser = ua.includes("Edg/")
    ? "Edge"
    : ua.includes("Chrome/")
      ? "Chrome"
      : ua.includes("Firefox/")
        ? "Firefox"
        : ua.includes("Safari/")
          ? "Safari"
          : "a browser";
  const os = ua.includes("Windows")
    ? "Windows"
    : ua.includes("Mac OS")
      ? "macOS"
      : ua.includes("Android")
        ? "Android"
        : ua.includes("iPhone") || ua.includes("iPad")
          ? "iOS"
          : "an unknown OS";
  return `${browser} on ${os}`;
}

const FAILED_LOGIN_WINDOW_MINUTES = 15;
const FAILED_LOGIN_THRESHOLD = 3;

/**
 * Step 1 of login: verify email+password, and if valid, either skip OTP
 * (if this browser is a trusted device) or issue a fresh OTP. No SMS/email
 * provider is configured in this demo, so the code is returned directly
 * (otpCode) to be shown on screen — in production this would be sent via
 * SMS/email instead and NOT returned from this function.
 */
export async function requestLoginOtp(
  email: string,
  password: string,
  captchaToken?: string | null
): Promise<OtpRequestResult> {
  const headersList = await headers();
  const userAgent = headersList.get("user-agent") ?? undefined;

  const ip = await getClientIp();
  const emailKey = email.trim().toLowerCase();
  const byIp = await rateLimit(`login:ip:${ip}`, 30, 600);
  if (!byIp.ok) return { success: false, error: tooManyMessage(byIp) };
  const byEmail = await rateLimit(`login:email:${emailKey}`, 10, 600);
  if (!byEmail.ok) return { success: false, error: tooManyMessage(byEmail) };

  const captchaError = await verifyCaptcha(captchaToken, ip);
  if (captchaError) return { success: false, error: captchaError };

  const user = await prisma.user.findUnique({ where: { email } });

  if (!user || !user.password) {
    await prisma.loginEvent.create({ data: { email, success: false, userAgent, ip } });
    await checkLoginBurst(ip);
    return { success: false, error: "Invalid email or password." };
  }

  if (user.status !== "ACTIVE") {
    return {
      success: false,
      error:
        user.status === "PENDING"
          ? "Your account is awaiting admin approval."
          : "Account is not active. Contact your agency admin.",
    };
  }

  // Agencies need platform approval (new self-registered agencies) and can
  // be suspended by the Super Admin — either blocks every user in them.
  if (user.agencyId) {
    const agency = await prisma.agency.findUnique({ where: { id: user.agencyId } });
    if (agency) {
      if (!agency.approvedAt) {
        return { success: false, error: "Your agency is pending platform approval." };
      }
      if (!agency.isActive) {
        return { success: false, error: "Your agency has been suspended. Contact platform support." };
      }
    }
  }

  // Optional IP restriction for Agency Admins (set on the Security page).
  if (user.role === "AGENCY_ADMIN" && user.agencyId && process.env.DISABLE_IP_ALLOWLIST !== "true") {
    const ag = await prisma.agency.findUnique({ where: { id: user.agencyId }, select: { adminIpAllowlist: true } });
    const list = ag?.adminIpAllowlist ?? [];
    if (list.length > 0 && !ipMatches(ip, list)) {
      await prisma.loginEvent.create({ data: { userId: user.id, email, success: false, userAgent, ip } });
      return { success: false, error: "Admin sign-in is only allowed from your agency's approved network." };
    }
  }

  // Auto-lock: if this account has already hit the failed-attempt threshold
  // within the window, refuse the attempt outright — don't even check the
  // password — until the window rolls past the most recent failure.
  const lockWindowStart = new Date(Date.now() - FAILED_LOGIN_WINDOW_MINUTES * 60 * 1000);
  const recentFailureEvents = await prisma.loginEvent.findMany({
    where: { userId: user.id, success: false, createdAt: { gte: lockWindowStart } },
    orderBy: { createdAt: "desc" },
    take: FAILED_LOGIN_THRESHOLD,
  });
  if (recentFailureEvents.length >= FAILED_LOGIN_THRESHOLD) {
    const mostRecentFailure = recentFailureEvents[0].createdAt;
    const unlocksAt = new Date(mostRecentFailure.getTime() + FAILED_LOGIN_WINDOW_MINUTES * 60 * 1000);
    const minutesLeft = Math.max(1, Math.ceil((unlocksAt.getTime() - Date.now()) / 60000));
    return {
      success: false,
      error: `Too many failed attempts. Try again in ${minutesLeft} minute${minutesLeft > 1 ? "s" : ""}.`,
    };
  }

  const isValid = await bcrypt.compare(password, user.password);
  if (!isValid) {
    await prisma.loginEvent.create({ data: { userId: user.id, email, success: false, userAgent, ip } });
    await checkLoginBurst(ip);

    // Alert agency admins after repeated failures in a short window.
    const since = new Date(Date.now() - FAILED_LOGIN_WINDOW_MINUTES * 60 * 1000);
    const recentFailures = await prisma.loginEvent.count({
      where: { userId: user.id, success: false, createdAt: { gte: since } },
    });

    if (recentFailures === FAILED_LOGIN_THRESHOLD && user.agencyId) {
      const admins = await prisma.user.findMany({
        where: { agencyId: user.agencyId, role: { in: ["SUPER_ADMIN", "AGENCY_ADMIN"] } },
        select: { id: true },
      });
      for (const admin of admins) {
        await prisma.notification.create({
          data: {
            userId: admin.id,
            type: "SYSTEM",
            title: "Repeated failed login attempts",
            message: `${user.name} (${email}) has had ${recentFailures} failed login attempts in the last ${FAILED_LOGIN_WINDOW_MINUTES} minutes.`,
            link: "/admin/sub-agents",
          },
        });
      }
    }

    return { success: false, error: "Invalid email or password." };
  }

  await prisma.loginEvent.create({ data: { userId: user.id, email, success: true, userAgent, ip } });

  // Trusted device? Skip OTP entirely.
  const cookieStore = await cookies();
  const deviceToken = cookieStore.get(TRUSTED_DEVICE_COOKIE)?.value;
  if (deviceToken) {
    const tokenHash = hashDeviceToken(deviceToken);
    const trusted = await prisma.trustedDevice.findUnique({ where: { tokenHash } });
    if (trusted && trusted.userId === user.id && trusted.expiresAt > new Date()) {
      await prisma.trustedDevice.update({ where: { id: trusted.id }, data: { lastUsedAt: new Date() } });
      await issueLoginTicket(user.id);
      return { success: true, skipOtp: true };
    }
  }

  // Authenticator app enabled? Skip generating/storing an email code
  // entirely — the login page will prompt for the app's rotating code
  // instead, verified live in verifyLoginOtp() against no DB record.
  if (user.totpEnabled) {
    return { success: true, method: "totp" };
  }

  const code = generateOtp();
  const expiresAt = new Date(Date.now() + 5 * 60 * 1000); // 5 minutes

  await prisma.otpCode.create({
    data: { userId: user.id, code, purpose: "LOGIN", expiresAt },
  });

  // Email the code. It is only shown on screen if email could not be sent
  // AND ALLOW_ONSCREEN_OTP=true is set (temporary escape hatch while email
  // is being set up) — otherwise anyone who knows a password could log in
  // without ever having access to the mailbox.
  const { sent } = await sendLoginOtpEmail(user.email, code);
  if (sent) return { success: true, method: "email" };

  // Email isn't reaching the user (provider not set up, or an outage).
  // Sub-agent accounts are created by their admin, who hands over the
  // password, so they may sign in with the password alone instead of being
  // locked out. Admin accounts never get this: they always need the 2nd step.
  // Set SUBAGENT_EMAIL_OTP_FALLBACK=false to turn this off once email works.
  if (user.role === "SUB_AGENT" && process.env.SUBAGENT_EMAIL_OTP_FALLBACK !== "false") {
    await issueLoginTicket(user.id);
    await prisma.notification.create({
      data: {
        userId: user.id,
        type: "SYSTEM",
        title: "Signed in without an email code",
        message:
          "We could not send you a verification email, so you were signed in with your password only. Turn on the authenticator app in Security for stronger protection.",
        link: "/agent/security",
      },
    });
    return { success: true, skipOtp: true };
  }

  if (process.env.ALLOW_ONSCREEN_OTP === "true") {
    return { success: true, otpCode: code, method: "email" };
  }
  return {
    success: false,
    error: "We couldn't send your verification email. Please try again, or contact your admin.",
  };
}

/**
 * Step 2 of login: verify the OTP code matches, isn't expired, and hasn't
 * already been used. Does NOT establish the session itself — the caller
 * (login page) still calls next-auth's signIn() with the same credentials
 * once this returns success, so bcrypt password verification happens again
 * on the real login, keeping this a pure second factor.
 *
 * If rememberDevice is set, also marks this browser as trusted for
 * TRUSTED_DEVICE_DAYS so future logins skip OTP.
 */
export async function verifyLoginOtp(
  email: string,
  code: string,
  rememberDevice?: boolean
): Promise<OtpVerifyResult> {
  // Brute-force guard: a 6-digit code has only a million combinations.
  const ip = await getClientIp();
  const byEmail = await rateLimit(`otp:email:${email.trim().toLowerCase()}`, 5, 600);
  if (!byEmail.ok) return { success: false, error: tooManyMessage(byEmail) };
  const byIp = await rateLimit(`otp:ip:${ip}`, 20, 600);
  if (!byIp.ok) return { success: false, error: tooManyMessage(byIp) };

  const user = await prisma.user.findUnique({ where: { email } });
  if (!user) {
    return { success: false, error: "Invalid or expired code." };
  }

  let backupCodeRemaining: number | null = null;

  if (user.totpEnabled && user.totpSecret) {
    if (/^\d{6}$/.test(code.trim())) {
      const valid = verifyTotpCode(user.email, user.totpSecret, code.trim());
      if (!valid) {
        return { success: false, error: "Incorrect authenticator code." };
      }
    } else {
      // Anything that isn't a 6-digit code is treated as a recovery code
      // (lost phone). Each one works exactly once.
      const used = await consumeBackupCode(user.id, code);
      if (!used.ok) {
        return { success: false, error: "Incorrect or already-used backup code." };
      }
      backupCodeRemaining = used.remaining;
    }
  } else {
    const otp = await prisma.otpCode.findFirst({
      where: { userId: user.id, code, purpose: "LOGIN", usedAt: null },
      orderBy: { createdAt: "desc" },
    });

    if (!otp || otp.expiresAt < new Date()) {
      return { success: false, error: "Invalid or expired code. Request a new one." };
    }

    await prisma.otpCode.update({ where: { id: otp.id }, data: { usedAt: new Date() } });
  }

  // Second factor passed — allow the follow-up signIn() for the next 2 minutes.
  await issueLoginTicket(user.id);

  // Reaching here always means this was NOT a trusted device (those skip
  // OTP entirely in requestLoginOtp) — so this is exactly a "new device"
  // login, worth alerting the account owner about.
  const headersList = await headers();
  const userAgent = headersList.get("user-agent") ?? undefined;
  await prisma.notification.create({
    data: {
      userId: user.id,
      type: "SYSTEM",
      title: "New login to your account",
      message: `A new sign-in was verified from ${describeUserAgent(userAgent)}. If this wasn't you, change your password right away.`,
    },
  });

  if (backupCodeRemaining !== null) {
    await prisma.notification.create({
      data: {
        userId: user.id,
        type: "SYSTEM",
        title: "A backup code was used to sign in",
        message:
          backupCodeRemaining === 0
            ? "You have no backup codes left. Open Security and generate new ones now."
            : `You have ${backupCodeRemaining} backup code${backupCodeRemaining > 1 ? "s" : ""} left. If you lost your phone, set up the authenticator app again and generate new codes.`,
        link: user.role === "SUB_AGENT" ? "/agent/security" : "/admin/security",
      },
    });
  }

  if (backupCodeRemaining !== null) {
    // Email too: a backup code being used is exactly what a hijacker would do.
    await notifyAccountChange(
      user.id,
      "A backup code was used to sign in",
      `A 2FA backup code was just used to sign in to your account. ${backupCodeRemaining} code${backupCodeRemaining === 1 ? "" : "s"} left.`,
      { inApp: false }
    );
  }

  // Also email the owner (in-app alerts are easy to miss).
  const fwd = headersList.get("x-forwarded-for");
  const clientIp = (fwd ? fwd.split(",")[0].trim() : headersList.get("x-real-ip")) ?? "unknown";
  sendNewLoginEmail(user.email, describeUserAgent(userAgent), clientIp).catch(() => {});

  if (rememberDevice) {
    const rawToken = generateDeviceToken();
    const tokenHash = hashDeviceToken(rawToken);
    const expiresAt = new Date(Date.now() + TRUSTED_DEVICE_DAYS * 24 * 60 * 60 * 1000);

    await prisma.trustedDevice.create({
      data: { userId: user.id, tokenHash, userAgent, expiresAt },
    });

    const cookieStore = await cookies();
    cookieStore.set(TRUSTED_DEVICE_COOKIE, rawToken, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
      expires: expiresAt,
    });
  }

  return { success: true };
}