import { prisma } from "@/lib/prisma";
import { sendSecurityAlertEmail } from "@/lib/email";
import { rateLimit } from "@/lib/rate-limit";
import { reportMessage } from "@/lib/monitoring";

// "Something unusual happened" notifications. Everything here is best-effort:
// an alert failing must never break the action that triggered it.

// Money movements at or above this (PKR) alert the agency's admins.
// Override with ALERT_LARGE_AMOUNT_PKR in Vercel.
export function largeAmountThreshold(): number {
  const n = Number(process.env.ALERT_LARGE_AMOUNT_PKR);
  return Number.isFinite(n) && n > 0 ? n : 200_000;
}

/**
 * Tell a user something security-relevant happened to THEIR account
 * (password changed, 2FA turned off, ...): in-app notification + email.
 * That email is what lets a hijacked account's real owner notice.
 */
export async function notifyAccountChange(
  userId: string,
  title: string,
  message: string,
  opts?: { inApp?: boolean }
): Promise<void> {
  try {
    const user = await prisma.user.findUnique({ where: { id: userId }, select: { email: true, role: true } });
    if (!user) return;
    if (opts?.inApp !== false) {
      await prisma.notification.create({
        data: {
          userId,
          type: "SYSTEM",
          title,
          message,
          link: user.role === "SUB_AGENT" ? "/agent/security" : "/admin/security",
        },
      });
    }
    await sendSecurityAlertEmail(user.email, title, message);
  } catch (err) {
    console.error("[security-alerts] notifyAccountChange failed", err);
  }
}

/** Alert every admin of an agency (in-app + email). `dedupeKey` limits repeats to one per hour. */
export async function alertAgencyAdmins(params: {
  agencyId: string | null | undefined;
  title: string;
  message: string;
  link?: string;
  dedupeKey?: string;
}): Promise<void> {
  try {
    if (params.dedupeKey) {
      const gate = await rateLimit(`alert:${params.dedupeKey}`, 1, 3600);
      if (!gate.ok) return;
    }
    if (!params.agencyId) return;
    const admins = await prisma.user.findMany({
      where: { agencyId: params.agencyId, role: { in: ["SUPER_ADMIN", "AGENCY_ADMIN"] }, status: "ACTIVE" },
      select: { id: true, email: true },
    });
    for (const a of admins) {
      await prisma.notification.create({
        data: { userId: a.id, type: "SYSTEM", title: params.title, message: params.message, link: params.link },
      });
      await sendSecurityAlertEmail(a.email, params.title, params.message);
    }
  } catch (err) {
    console.error("[security-alerts] alertAgencyAdmins failed", err);
  }
}

/**
 * Many failed sign-ins from ONE address within 15 minutes (password
 * guessing / credential stuffing). Alerts the platform owner(s) once an hour.
 */
export async function checkLoginBurst(ip: string): Promise<void> {
  try {
    if (!ip || ip === "unknown") return;
    const since = new Date(Date.now() - 15 * 60 * 1000);
    const failures = await prisma.loginEvent.count({ where: { ip, success: false, createdAt: { gte: since } } });
    if (failures < 10) return;

    const gate = await rateLimit(`alert:loginburst:${ip}`, 1, 3600);
    if (!gate.ok) return;

    const message = `${failures} failed sign-in attempts from IP ${ip} in the last 15 minutes. The rate limits are blocking it, but consider blocking this address in the Vercel Firewall.`;
    const title = "Possible password-guessing attack";

    // Platform owner(s)...
    const owners = await prisma.user.findMany({
      where: { role: "SUPER_ADMIN", status: "ACTIVE" },
      select: { id: true, email: true },
    });
    for (const o of owners) {
      await prisma.notification.create({ data: { userId: o.id, type: "SYSTEM", title, message } });
      await sendSecurityAlertEmail(o.email, title, message);
    }

    // ...and the admins of any agency whose real accounts were targeted.
    const targeted = await prisma.loginEvent.findMany({
      where: { ip, success: false, createdAt: { gte: since }, userId: { not: null } },
      select: { user: { select: { agencyId: true } } },
    });
    const agencyIds = new Set<string>();
    for (const t of targeted) if (t.user?.agencyId) agencyIds.add(t.user.agencyId);
    for (const agencyId of agencyIds) {
      await alertAgencyAdmins({ agencyId, title, message, link: "/admin/security", dedupeKey: `loginburst-agency:${ip}:${agencyId}` });
    }
    await reportMessage("Login burst from one IP", { ip, failures }, "warning");
  } catch (err) {
    console.error("[security-alerts] checkLoginBurst failed", err);
  }
}
