"use server";

import { revalidatePath } from "next/cache";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { Role } from "@prisma/client";
import { checkPassword } from "@/lib/reauth";
import { logActivity } from "@/lib/activity-log";
import { notifyAccountChange } from "@/lib/security-alerts";
import { hasAdminPermission } from "@/lib/permission-check";

export async function getMyLoginEvents() {
  const session = await auth();
  if (!session) return [];

  const events = await prisma.loginEvent.findMany({
    where: { userId: session.user.id },
    orderBy: { createdAt: "desc" },
    take: 10,
  });

  return events.map((e) => ({
    id: e.id,
    success: e.success,
    userAgent: e.userAgent,
    createdAt: e.createdAt.toISOString(),
  }));
}

export async function getMyTrustedDevices() {
  const session = await auth();
  if (!session) return [];

  const devices = await prisma.trustedDevice.findMany({
    where: { userId: session.user.id },
    orderBy: { lastUsedAt: "desc" },
  });

  return devices.map((d) => ({
    id: d.id,
    userAgent: d.userAgent,
    createdAt: d.createdAt.toISOString(),
    lastUsedAt: d.lastUsedAt.toISOString(),
    expiresAt: d.expiresAt.toISOString(),
  }));
}

export type SecurityActionState = { error?: string; success?: boolean };

// -------------------- Active sessions --------------------

export async function getMySessions() {
  const session = await auth();
  if (!session) return { currentSid: null as string | null, sessions: [] };

  const rows = await prisma.activeSession.findMany({
    where: { userId: session.user.id, revokedAt: null },
    orderBy: { lastSeenAt: "desc" },
    take: 20,
  });

  return {
    currentSid: ((session.user as { sid?: string }).sid ?? null) as string | null,
    sessions: rows.map((r) => ({
      id: r.id,
      userAgent: r.userAgent,
      ip: r.ip,
      createdAt: r.createdAt.toISOString(),
      lastSeenAt: r.lastSeenAt.toISOString(),
    })),
  };
}

export async function revokeMySession(id: string): Promise<SecurityActionState> {
  const session = await auth();
  if (!session) return { error: "Not authenticated" };
  await prisma.activeSession.updateMany({
    where: { id, userId: session.user.id, revokedAt: null },
    data: { revokedAt: new Date() },
  });
  revalidatePath("/admin/security");
  revalidatePath("/agent/security");
  return { success: true };
}

// Signs out every session except the one making the request.
export async function revokeOtherSessions(): Promise<SecurityActionState> {
  const session = await auth();
  if (!session) return { error: "Not authenticated" };
  const sid = (session.user as { sid?: string }).sid;
  await prisma.activeSession.updateMany({
    where: { userId: session.user.id, revokedAt: null, ...(sid ? { id: { not: sid } } : {}) },
    data: { revokedAt: new Date() },
  });
  await prisma.trustedDevice.deleteMany({ where: { userId: session.user.id } });
  revalidatePath("/admin/security");
  revalidatePath("/agent/security");
  return { success: true };
}

export async function revokeTrustedDevice(id: string): Promise<SecurityActionState> {
  const session = await auth();
  if (!session) return { error: "Not authenticated" };

  await prisma.trustedDevice.deleteMany({ where: { id, userId: session.user.id } });

  return { success: true };
}

// Self-service version of forceSignOutUser below — a user clearing every
// one of their OWN trusted devices, e.g. after losing a phone.
export async function signOutAllMyDevices(): Promise<SecurityActionState> {
  const session = await auth();
  if (!session) return { error: "Not authenticated" };

  await prisma.trustedDevice.deleteMany({ where: { userId: session.user.id } });

  return { success: true };
}

// -------------------- Agency-wide (Agency Admin only) --------------------

async function requireAgencyAdmin() {
  const session = await auth();
  if (!session || !([Role.SUPER_ADMIN, Role.AGENCY_ADMIN] as Role[]).includes(session.user.role as Role)) return null;
  const admin = await prisma.user.findUnique({ where: { id: session.user.id } });
  if (!admin || !(await hasAdminPermission(admin.id, "SUB_AGENTS"))) return null;
  return admin;
}

export async function getAgencyLoginEvents() {
  const admin = await requireAgencyAdmin();
  if (!admin?.agencyId) return [];

  const events = await prisma.loginEvent.findMany({
    where: { user: { agencyId: admin.agencyId } },
    orderBy: { createdAt: "desc" },
    take: 30,
    include: { user: { select: { name: true } } },
  });

  return events.map((e) => ({
    id: e.id,
    userName: e.user?.name ?? e.email,
    success: e.success,
    userAgent: e.userAgent,
    createdAt: e.createdAt.toISOString(),
  }));
}

export async function getAgencyTrustedDevices() {
  const admin = await requireAgencyAdmin();
  if (!admin?.agencyId) return [];

  const devices = await prisma.trustedDevice.findMany({
    where: { user: { agencyId: admin.agencyId } },
    orderBy: { lastUsedAt: "desc" },
    include: { user: { select: { name: true } } },
  });

  return devices.map((d) => ({
    id: d.id,
    userId: d.userId,
    userName: d.user.name,
    userAgent: d.userAgent,
    lastUsedAt: d.lastUsedAt.toISOString(),
  }));
}

// Remotely signs a team member out everywhere by revoking every trusted
// device of theirs — their next request will require OTP again. Doesn't
// (and can't) kill an already-active browser session, but forces
// re-verification the next time they need to skip OTP.
export async function forceSignOutUser(userId: string): Promise<SecurityActionState> {
  const admin = await requireAgencyAdmin();
  if (!admin?.agencyId) return { error: "Not authorized" };

  const target = await prisma.user.findUnique({ where: { id: userId } });
  if (!target || target.agencyId !== admin.agencyId) return { error: "User not found" };

  await prisma.trustedDevice.deleteMany({ where: { userId } });
  // Also kills their already-signed-in browsers (within about a minute).
  await prisma.activeSession.updateMany({ where: { userId, revokedAt: null }, data: { revokedAt: new Date() } });

  await prisma.notification.create({
    data: {
      userId,
      type: "SYSTEM",
      title: "Signed out remotely",
      message: `${admin.name} signed you out of all devices. You'll need to sign in again.`,
    },
  });

  revalidatePath("/admin/sub-agents");
  revalidatePath("/admin/security");
  return { success: true };
}

// -------------------- Lost phone: reset a team member's 2FA --------------------

// Team members (not admins) who use an authenticator app. Admins' own
// 2FA is recovered with their backup codes — see docs/BACKUP-RESTORE.md.
export async function getAgencyTotpUsers() {
  const admin = await requireAgencyAdmin();
  if (!admin?.agencyId) return [];

  const users = await prisma.user.findMany({
    where: {
      agencyId: admin.agencyId,
      totpEnabled: true,
      id: { not: admin.id },
      role: { notIn: [Role.SUPER_ADMIN, Role.AGENCY_ADMIN] },
    },
    orderBy: { name: "asc" },
    select: { id: true, name: true, email: true },
  });
  return users;
}

// For a team member who lost their phone AND their backup codes. Switches
// their authenticator off (they sign in with an emailed code again and can
// set it up anew), kills their sessions and trusted devices, and leaves an
// audit trail. Needs the admin's password.
export async function resetUserTotp(userId: string, password: string): Promise<SecurityActionState> {
  const admin = await requireAgencyAdmin();
  if (!admin?.agencyId) return { error: "Not authorized" };

  const pwError = await checkPassword(admin.id, password);
  if (pwError) return { error: pwError };

  const target = await prisma.user.findUnique({ where: { id: userId } });
  if (
    !target ||
    target.agencyId !== admin.agencyId ||
    target.id === admin.id ||
    target.role === Role.SUPER_ADMIN ||
    target.role === Role.AGENCY_ADMIN
  ) {
    return { error: "User not found" };
  }

  await prisma.$transaction([
    prisma.user.update({ where: { id: userId }, data: { totpSecret: null, totpEnabled: false } }),
    prisma.backupCode.deleteMany({ where: { userId } }),
    prisma.trustedDevice.deleteMany({ where: { userId } }),
    prisma.activeSession.updateMany({ where: { userId, revokedAt: null }, data: { revokedAt: new Date() } }),
    prisma.notification.create({
      data: {
        userId,
        type: "SYSTEM",
        title: "Your authenticator app was reset",
        message: `${admin.name} reset your two-factor authentication. Sign in with the emailed code, then set up your authenticator app again from Security.`,
      },
    }),
  ]);

  await logActivity(prisma, {
    actorId: admin.id,
    agencyId: admin.agencyId,
    action: "USER_2FA_RESET",
    description: `Reset two-factor authentication for ${target.name} (${target.email})`,
  });

  await notifyAccountChange(
    userId,
    "Your authenticator app was reset",
    `${admin.name} reset your two-factor authentication.`,
    { inApp: false } // the in-app notification was already created above
  );

  revalidatePath("/admin/security");
  return { success: true };
}
