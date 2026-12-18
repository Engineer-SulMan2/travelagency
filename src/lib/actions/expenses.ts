"use server";

import { z } from "zod";
import { revalidatePath } from "next/cache";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { logActivity } from "@/lib/activity-log";
import { Role } from "@prisma/client";
import { EXPENSE_CATEGORIES } from "@/lib/expense-categories";
import { hasAdminPermission } from "@/lib/permission-check";

const ADMIN_ROLES = [Role.SUPER_ADMIN, Role.AGENCY_ADMIN];

export type ExpenseState = { error?: string; success?: boolean };

const schema = z.object({
  category: z.enum(EXPENSE_CATEGORIES),
  amount: z.coerce.number().positive("Enter an amount"),
  spentOn: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Choose a date"),
  note: z.string().trim().max(200).optional(),
});

async function admin() {
  const session = await auth();
  if (!session) return null;
  const user = await prisma.user.findUnique({ where: { id: session.user.id } });
  if (!user || !(ADMIN_ROLES as Role[]).includes(user.role)) return null;
  return (await hasAdminPermission(user.id, "ACCOUNTS")) ? user : null;
}

export async function addExpense(_prev: ExpenseState, formData: FormData): Promise<ExpenseState> {
  const user = await admin();
  if (!user) return { error: "Not authorized" };

  const parsed = schema.safeParse({
    category: formData.get("category"),
    amount: formData.get("amount"),
    spentOn: formData.get("spentOn"),
    note: formData.get("note") || undefined,
  });
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Invalid input" };
  const d = parsed.data;

  await prisma.$transaction(async (tx) => {
    await tx.expense.create({
      data: {
        agencyId: user.agencyId,
        createdById: user.id,
        category: d.category,
        amount: d.amount,
        note: d.note || null,
        // Noon Pakistan time, so the date never slips into another day/month.
        spentOn: new Date(`${d.spentOn}T12:00:00+05:00`),
      },
    });
    await logActivity(tx, {
      actorId: user.id,
      agencyId: user.agencyId,
      action: "EXPENSE_ADDED",
      description: `${user.name} added expense ${d.category}: PKR ${d.amount.toLocaleString("en-PK")}`,
    });
  });

  revalidatePath("/admin/expenses");
  revalidatePath("/admin/accounts");
  return { success: true };
}

export async function deleteExpense(id: string): Promise<ExpenseState> {
  const user = await admin();
  if (!user) return { error: "Not authorized" };

  const res = await prisma.expense.deleteMany({ where: { id, agencyId: user.agencyId } });
  if (res.count === 0) return { error: "Expense not found" };

  revalidatePath("/admin/expenses");
  revalidatePath("/admin/accounts");
  return { success: true };
}
