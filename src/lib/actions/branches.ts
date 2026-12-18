"use server";

import { z } from "zod";
import { revalidatePath } from "next/cache";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { logActivity } from "@/lib/activity-log";
import { Role } from "@prisma/client";
import { hasAdminPermission } from "@/lib/permission-check";

export type BranchState = { error?: string; success?: boolean };

async function admin() {
  const session = await auth();
  if (!session) return null;
  const user = await prisma.user.findUnique({ where: { id: session.user.id } });
  if (!user || !([Role.SUPER_ADMIN, Role.AGENCY_ADMIN] as Role[]).includes(user.role)) return null;
  return (await hasAdminPermission(user.id, "BRANCHES")) ? user : null;
}

const schema = z.object({
  name: z.string().trim().min(2, "Branch name is too short").max(60),
  city: z.string().trim().max(60).optional(),
  phone: z.string().trim().max(30).optional(),
});

export async function createBranch(_prev: BranchState, formData: FormData): Promise<BranchState> {
  const user = await admin();
  if (!user || !user.agencyId) return { error: "Not authorized" };

  const parsed = schema.safeParse({
    name: formData.get("name"),
    city: formData.get("city") || undefined,
    phone: formData.get("phone") || undefined,
  });
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Invalid input" };

  await prisma.$transaction(async (tx) => {
    const b = await tx.branch.create({
      data: { agencyId: user.agencyId!, name: parsed.data.name, city: parsed.data.city ?? null, phone: parsed.data.phone ?? null },
    });
    await logActivity(tx, {
      actorId: user.id,
      agencyId: user.agencyId,
      action: "BRANCH_CREATED",
      description: `${user.name} created branch ${b.name}`,
    });
  });

  revalidatePath("/admin/branches");
  return { success: true };
}

export async function toggleBranch(id: string): Promise<BranchState> {
  const user = await admin();
  if (!user) return { error: "Not authorized" };
  const b = await prisma.branch.findFirst({ where: { id, agencyId: user.agencyId ?? "" } });
  if (!b) return { error: "Branch not found" };
  await prisma.branch.update({ where: { id }, data: { isActive: !b.isActive } });
  revalidatePath("/admin/branches");
  return { success: true };
}

export async function deleteBranch(id: string): Promise<BranchState> {
  const user = await admin();
  if (!user) return { error: "Not authorized" };
  const res = await prisma.branch.deleteMany({ where: { id, agencyId: user.agencyId ?? "" } });
  if (res.count === 0) return { error: "Branch not found" };
  // Users keep working; their branchId is cleared by onDelete: SetNull.
  revalidatePath("/admin/branches");
  return { success: true };
}

// branchId "" = no branch
export async function assignUserBranch(userId: string, branchId: string): Promise<BranchState> {
  const user = await admin();
  if (!user || !user.agencyId) return { error: "Not authorized" };

  const target = await prisma.user.findFirst({ where: { id: userId, agencyId: user.agencyId } });
  if (!target) return { error: "User not found" };

  if (branchId) {
    const b = await prisma.branch.findFirst({ where: { id: branchId, agencyId: user.agencyId } });
    if (!b) return { error: "Branch not found" };
  }

  await prisma.user.update({ where: { id: userId }, data: { branchId: branchId || null } });
  revalidatePath("/admin/branches");
  return { success: true };
}
