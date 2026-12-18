import { prisma } from "@/lib/prisma";
import type { PermissionKey } from "@/lib/permissions";

// Server-side checks used inside server actions. Always reads the database,
// never the session token, so changes to someone's access apply immediately.

/** null = unrestricted (full access). An array = restricted to those keys. */
export async function getAdminPermissions(userId: string): Promise<readonly string[] | null> {
  const u = await prisma.user.findUnique({
    where: { id: userId },
    select: { role: true, restrictedAdmin: true, permissions: true },
  });
  if (!u) return [];
  if (u.role === "SUPER_ADMIN") return null;
  if (u.role === "AGENCY_ADMIN") return u.restrictedAdmin ? u.permissions : null;
  return []; // sub-agents have no admin permissions at all
}

export async function hasAdminPermission(userId: string, key: PermissionKey): Promise<boolean> {
  const perms = await getAdminPermissions(userId);
  return perms === null || perms.includes(key);
}

/** True for Super Admins and Agency Admins who are not restricted. */
export async function isFullAdmin(userId: string): Promise<boolean> {
  return (await getAdminPermissions(userId)) === null;
}
