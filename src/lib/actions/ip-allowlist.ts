"use server";

import { revalidatePath } from "next/cache";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { getClientIp } from "@/lib/rate-limit";
import { ipMatches, isValidAllowEntry } from "@/lib/ip-allowlist";
import { logActivity } from "@/lib/activity-log";
import { alertAgencyAdmins } from "@/lib/security-alerts";
import { Role } from "@prisma/client";
import { isFullAdmin } from "@/lib/permission-check";

export type IpAllowlistState = { error?: string; success?: boolean };

async function agencyAdmin() {
  const session = await auth();
  if (!session || session.user.role !== Role.AGENCY_ADMIN) return null;
  if (!(await isFullAdmin(session.user.id))) return null;
  return prisma.user.findUnique({ where: { id: session.user.id } });
}

export async function getIpAllowlist() {
  const admin = await agencyAdmin();
  if (!admin?.agencyId) return null;
  const agency = await prisma.agency.findUnique({ where: { id: admin.agencyId }, select: { adminIpAllowlist: true } });
  return { entries: agency?.adminIpAllowlist ?? [], yourIp: await getClientIp() };
}

// Saving is refused unless YOUR current IP is on the list, so you can never
// lock yourself out by accident. An empty list turns the restriction off.
export async function saveIpAllowlist(raw: string): Promise<IpAllowlistState> {
  const admin = await agencyAdmin();
  if (!admin?.agencyId) return { error: "Only an Agency Admin can change this" };

  const entries = [
    ...new Set(
      raw
        .split(/[\s,]+/)
        .map((e) => e.trim())
        .filter(Boolean)
    ),
  ];
  if (entries.length > 20) return { error: "Maximum 20 entries" };
  const bad = entries.find((e) => !isValidAllowEntry(e));
  if (bad) return { error: `"${bad}" is not a valid IP address or IPv4 range (e.g. 203.0.113.5 or 203.0.113.0/24)` };

  const yourIp = await getClientIp();
  if (entries.length > 0 && !ipMatches(yourIp, entries)) {
    return { error: `Your current IP (${yourIp}) must be on the list, otherwise you'd lock yourself out.` };
  }

  await prisma.$transaction(async (tx) => {
    await tx.agency.update({ where: { id: admin.agencyId! }, data: { adminIpAllowlist: entries } });
    await logActivity(tx, {
      actorId: admin.id,
      agencyId: admin.agencyId,
      action: "SECURITY_SETTINGS_CHANGED",
      description:
        entries.length === 0
          ? `${admin.name} turned off the admin IP restriction`
          : `${admin.name} restricted admin sign-in to ${entries.length} IP entr${entries.length === 1 ? "y" : "ies"}`,
    });
  });

  await alertAgencyAdmins({
    agencyId: admin.agencyId,
    title: "Admin IP restriction changed",
    message:
      entries.length === 0
        ? `${admin.name} turned off the admin IP restriction.`
        : `${admin.name} restricted admin sign-in to ${entries.length} IP entr${entries.length === 1 ? "y" : "ies"}.`,
    link: "/admin/security",
  });

  revalidatePath("/admin/security");
  return { success: true };
}
