"use server";

import bcrypt from "bcryptjs";
import { z } from "zod";
import { revalidatePath } from "next/cache";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { checkPassword } from "@/lib/reauth";
import { logActivity } from "@/lib/activity-log";
import { validateNewPassword } from "@/lib/password-policy";
import { rateLimit, tooManyMessage } from "@/lib/rate-limit";
import { sanitizePermissions } from "@/lib/permissions";
import { isFullAdmin } from "@/lib/permission-check";
import { alertAgencyAdmins, notifyAccountChange } from "@/lib/security-alerts";
import { Role, UserStatus } from "@prisma/client";

// Staff = Agency Admin accounts with limited access. Only a FULL Agency Admin
// can create them or change what they can do, and every change needs the
// admin's password.

export type StaffActionState = { error?: string; success?: boolean };

export type StaffRow = {
  id: string;
  name: string;
  email: string;
  status: string;
  totpEnabled: boolean;
  restricted: boolean;
  permissions: string[];
  isSelf: boolean;
  createdAt: string;
};

async function requireFullAdmin() {
  const session = await auth();
  if (!session || session.user.role !== Role.AGENCY_ADMIN) return null;
  const admin = await prisma.user.findUnique({ where: { id: session.user.id } });
  if (!admin?.agencyId || admin.status !== UserStatus.ACTIVE) return null;
  if (!(await isFullAdmin(admin.id))) return null;
  return admin;
}

/** null when the caller is not a full Agency Admin. */
export async function getStaff(): Promise<StaffRow[] | null> {
  const admin = await requireFullAdmin();
  if (!admin) return null;

  const users = await prisma.user.findMany({
    where: { agencyId: admin.agencyId, role: Role.AGENCY_ADMIN },
    orderBy: [{ restrictedAdmin: "asc" }, { name: "asc" }],
  });
  return users.map((u) => ({
    id: u.id,
    name: u.name,
    email: u.email,
    status: u.status,
    totpEnabled: u.totpEnabled,
    restricted: u.restrictedAdmin,
    permissions: u.permissions,
    isSelf: u.id === admin.id,
    createdAt: u.createdAt.toISOString(),
  }));
}

const createSchema = z.object({
  name: z.string().trim().min(2, "Name is too short").max(80),
  email: z.string().trim().toLowerCase().email("Invalid email"),
  password: z.string().min(8, "Password must be at least 8 characters"),
});

export async function createStaff(
  input: { name: string; email: string; password: string; permissions: string[] },
  confirmPassword: string
): Promise<StaffActionState> {
  const admin = await requireFullAdmin();
  if (!admin) return { error: "Only a full Agency Admin can add staff" };

  const limited = await rateLimit(`staff:create:${admin.id}`, 10, 3600);
  if (!limited.ok) return { error: tooManyMessage(limited) };

  const pwError = await checkPassword(admin.id, confirmPassword);
  if (pwError) return { error: pwError };

  const parsed = createSchema.safeParse(input);
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Invalid input" };
  const permissions = sanitizePermissions(input.permissions);
  if (permissions.length === 0) return { error: "Choose at least one area this person can use" };

  const { name, email, password } = parsed.data;
  if (await prisma.user.findUnique({ where: { email } })) return { error: "An account with this email already exists." };

  const passwordError = await validateNewPassword(password, { email, name });
  if (passwordError) return { error: passwordError };

  const hashed = await bcrypt.hash(password, 10);
  const user = await prisma.user.create({
    data: {
      name,
      email,
      password: hashed,
      role: Role.AGENCY_ADMIN,
      status: UserStatus.ACTIVE,
      agencyId: admin.agencyId,
      restrictedAdmin: true,
      permissions,
    },
  });

  await logActivity(prisma, {
    actorId: admin.id,
    agencyId: admin.agencyId,
    action: "STAFF_CREATED",
    description: `${admin.name} added staff member ${name} (${email})`,
    details: { staffId: user.id, permissions },
  });
  await alertAgencyAdmins({
    agencyId: admin.agencyId,
    title: "New staff account created",
    message: `${admin.name} added ${name} (${email}) with access to: ${permissions.join(", ")}.`,
    link: "/admin/team",
  });

  revalidatePath("/admin/team");
  return { success: true };
}

async function loadStaffTarget(admin: { id: string; agencyId: string | null }, userId: string) {
  const target = await prisma.user.findUnique({ where: { id: userId } });
  if (!target || target.agencyId !== admin.agencyId || target.role !== Role.AGENCY_ADMIN || target.id === admin.id) return null;
  return target;
}

async function endSessions(userId: string) {
  await prisma.activeSession.updateMany({ where: { userId, revokedAt: null }, data: { revokedAt: new Date() } });
  await prisma.trustedDevice.deleteMany({ where: { userId } });
}

/** restricted=false makes the person a full admin; true limits them to `permissions`. */
export async function updateStaffAccess(
  userId: string,
  restricted: boolean,
  permissionsInput: string[],
  confirmPassword: string
): Promise<StaffActionState> {
  const admin = await requireFullAdmin();
  if (!admin) return { error: "Only a full Agency Admin can change access" };

  const pwError = await checkPassword(admin.id, confirmPassword);
  if (pwError) return { error: pwError };

  const target = await loadStaffTarget(admin, userId);
  if (!target) return { error: "Staff member not found" };

  const permissions = restricted ? sanitizePermissions(permissionsInput) : [];
  if (restricted && permissions.length === 0) return { error: "Choose at least one area" };

  await prisma.user.update({ where: { id: target.id }, data: { restrictedAdmin: restricted, permissions } });
  // Force a fresh sign-in so the new access takes effect everywhere.
  await endSessions(target.id);

  await logActivity(prisma, {
    actorId: admin.id,
    agencyId: admin.agencyId,
    action: "STAFF_ACCESS_CHANGED",
    description: restricted
      ? `${admin.name} changed ${target.name}'s access to: ${permissions.join(", ")}`
      : `${admin.name} gave ${target.name} full admin access`,
    details: { staffId: target.id, before: { restricted: target.restrictedAdmin, permissions: target.permissions }, after: { restricted, permissions } },
  });
  await alertAgencyAdmins({
    agencyId: admin.agencyId,
    title: restricted ? "Staff access changed" : "Full admin access granted",
    message: restricted
      ? `${admin.name} changed ${target.name}'s access to: ${permissions.join(", ")}.`
      : `${admin.name} gave ${target.name} FULL admin access.`,
    link: "/admin/team",
  });
  await notifyAccountChange(target.id, "Your access was changed", `${admin.name} changed what you can access. Please sign in again.`);

  revalidatePath("/admin/team");
  return { success: true };
}

export async function setStaffStatus(userId: string, active: boolean, confirmPassword: string): Promise<StaffActionState> {
  const admin = await requireFullAdmin();
  if (!admin) return { error: "Only a full Agency Admin can do this" };

  const pwError = await checkPassword(admin.id, confirmPassword);
  if (pwError) return { error: pwError };

  const target = await loadStaffTarget(admin, userId);
  if (!target) return { error: "Staff member not found" };

  await prisma.user.update({ where: { id: target.id }, data: { status: active ? UserStatus.ACTIVE : UserStatus.SUSPENDED } });
  if (!active) await endSessions(target.id);

  await logActivity(prisma, {
    actorId: admin.id,
    agencyId: admin.agencyId,
    action: "STAFF_STATUS_CHANGED",
    description: `${admin.name} ${active ? "re-activated" : "suspended"} ${target.name}`,
  });
  await alertAgencyAdmins({
    agencyId: admin.agencyId,
    title: active ? "Admin account re-activated" : "Admin account suspended",
    message: `${admin.name} ${active ? "re-activated" : "suspended"} ${target.name} (${target.email}).`,
    link: "/admin/team",
  });

  revalidatePath("/admin/team");
  return { success: true };
}
