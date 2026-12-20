"use server";

import bcrypt from "bcryptjs";
import { z } from "zod";
import { validateNewPassword } from "@/lib/password-policy";
import { revalidatePath } from "next/cache";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { logActivity } from "@/lib/activity-log";
import { checkPassword } from "@/lib/reauth";
import { Role, UserStatus } from "@prisma/client";
import { hasAdminPermission } from "@/lib/permission-check";
import { validateDataUrl } from "@/lib/upload-validation";
import { encryptField } from "@/lib/field-crypto";
import { REMOVED_EMAIL_DOMAIN } from "@/lib/removed-account";

// Role[] explicit type set ki hai taake TypeScript type mismatch fail na kare
const ADMIN_ROLES: Role[] = [Role.SUPER_ADMIN, Role.AGENCY_ADMIN];

async function requireAgencyAdmin() {
  const session = await auth();
  if (!session?.user?.role || !ADMIN_ROLES.includes(session.user.role as Role)) {
    throw new Error("Not authorized");
  }
  const admin = await prisma.user.findUnique({ where: { id: session.user.id } });
  if (!admin) throw new Error("Not authorized");
  if (!(await hasAdminPermission(admin.id, "SUB_AGENTS"))) throw new Error("Not authorized");
  return admin;
}

// -------------------- Create sub-agent --------------------

const createSubAgentSchema = z.object({
  name: z.string().min(2, "Name is too short"),
  email: z.string().email("Invalid email"),
  password: z.string().min(8, "Password must be at least 8 characters"),
  markupPct: z.coerce.number().min(0).max(100),
  commissionPct: z.coerce.number().min(0).max(100),
  creditLimit: z.coerce.number().min(0).default(0),
  phone: z.string().trim().max(20).optional(),
  cnicNumber: z.string().trim().optional(),
  city: z.string().trim().min(2, "Enter the city").max(80),
  address: z.string().trim().min(5, "Enter the address / location").max(300),
});

// 13 digits, with or without dashes -> 12345-1234567-1
function normaliseCnic(raw: string | undefined | null): string | null {
  const digits = (raw ?? "").replace(/\D/g, "");
  if (digits.length !== 13) return null;
  return `${digits.slice(0, 5)}-${digits.slice(5, 12)}-${digits.slice(12)}`;
}

const MAX_CNIC_PHOTO_BYTES = 2.5 * 1024 * 1024;

export type SubAgentFormState = { error?: string; success?: boolean; canRemove?: boolean };

export async function createSubAgent(
  _prevState: SubAgentFormState,
  formData: FormData
): Promise<SubAgentFormState> {
  const admin = await requireAgencyAdmin();

  const parsed = createSubAgentSchema.safeParse({
    name: formData.get("name"),
    email: formData.get("email"),
    password: formData.get("password"),
    markupPct: formData.get("markupPct"),
    commissionPct: formData.get("commissionPct"),
    creditLimit: formData.get("creditLimit") || 0,
    phone: formData.get("phone") || undefined,
    cnicNumber: formData.get("cnicNumber") || undefined,
    city: formData.get("city"),
    address: formData.get("address"),
  });

  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Invalid input" };
  }

  const { name, email, password, markupPct, commissionPct, creditLimit, phone, city, address } = parsed.data;

  const cnic = normaliseCnic(parsed.data.cnicNumber);
  if (!cnic) return { error: "CNIC number must be 13 digits (e.g. 42101-1234567-1)" };

  const front = formData.get("cnicFront");
  const back = formData.get("cnicBack");
  const frontCheck = validateDataUrl(front, MAX_CNIC_PHOTO_BYTES);
  if (!frontCheck.ok) return { error: `CNIC front photo: ${frontCheck.error}` };
  const backCheck = validateDataUrl(back, MAX_CNIC_PHOTO_BYTES);
  if (!backCheck.ok) return { error: `CNIC back photo: ${backCheck.error}` };

  const passwordError = await validateNewPassword(password, { email, name });
  if (passwordError) return { error: passwordError };

  const existing = await prisma.user.findUnique({ where: { email } });
  if (existing) {
    return { error: "An account with this email already exists." };
  }

  const hashedPassword = await bcrypt.hash(password, 10);

  await prisma.$transaction(async (tx) => {
    const created = await tx.user.create({
      data: {
        name,
        email,
        password: hashedPassword,
        role: Role.SUB_AGENT,
        agencyId: admin.agencyId,
        parentId: admin.id,
        defaultMarkupPct: markupPct,
        commissionPct,
        creditLimit,
        phone: phone || null,
        cnicNumber: encryptField(cnic),
        city,
        address,
      },
    });

    // CNIC photos are kept like any other sub-agent document (encrypted).
    for (const [label, data, mime] of [
      ["CNIC front", front as string, frontCheck.mime],
      ["CNIC back", back as string, backCheck.mime],
    ] as const) {
      await tx.subAgentDocument.create({
        data: {
          userId: created.id,
          agencyId: admin.agencyId,
          uploadedById: admin.id,
          name: label,
          fileType: mime,
          fileData: encryptField(data),
        },
      });
    }

    await logActivity(tx, {
      actorId: admin.id,
      agencyId: admin.agencyId,
      action: "SUB_AGENT_CREATED",
      description: `${admin.name} added sub-agent ${name} (${email})`,
    });
  });

  revalidatePath("/admin/sub-agents");
  revalidatePath("/admin/activity");
  return { success: true };
}

// -------------------- Update identity / location --------------------

export async function updateSubAgentIdentity(input: {
  userId: string;
  phone: string;
  cnicNumber: string;
  city: string;
  address: string;
}): Promise<SubAgentFormState> {
  const admin = await requireAgencyAdmin();

  const target = await prisma.user.findUnique({ where: { id: String(input.userId ?? "") } });
  if (!target || target.agencyId !== admin.agencyId || target.role !== Role.SUB_AGENT) {
    return { error: "Sub-agent not found" };
  }

  const cnic = normaliseCnic(input.cnicNumber);
  if (!cnic) return { error: "CNIC number must be 13 digits (e.g. 42101-1234567-1)" };
  const city = String(input.city ?? "").trim();
  const address = String(input.address ?? "").trim();
  const phone = String(input.phone ?? "").trim();
  if (city.length < 2 || city.length > 80) return { error: "Enter the city" };
  if (address.length < 5 || address.length > 300) return { error: "Enter the address / location" };
  if (phone.length > 20) return { error: "Phone number is too long" };

  await prisma.$transaction(async (tx) => {
    await tx.user.update({
      where: { id: target.id },
      data: { cnicNumber: encryptField(cnic), city, address, phone: phone || null },
    });
    await logActivity(tx, {
      actorId: admin.id,
      agencyId: admin.agencyId,
      action: "SUB_AGENT_STATUS_CHANGED",
      description: `${admin.name} updated identity and location details for ${target.name}`,
    });
  });

  revalidatePath(`/admin/sub-agents/${target.id}`);
  return { success: true };
}

// -------------------- Update markup / commission --------------------

const updateSettingsSchema = z.object({
  userId: z.string().min(1),
  markupPct: z.coerce.number().min(0).max(100),
  commissionPct: z.coerce.number().min(0).max(100),
  creditLimit: z.coerce.number().min(0),
});

export async function updateSubAgentSettings(input: {
  userId: string;
  markupPct: number;
  commissionPct: number;
  creditLimit: number;
}): Promise<SubAgentFormState> {
  const admin = await requireAgencyAdmin();
  const parsed = updateSettingsSchema.safeParse(input);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Invalid input" };
  }

  const target = await prisma.user.findUnique({ where: { id: parsed.data.userId } });
  if (!target || (admin.role !== Role.SUPER_ADMIN && target.agencyId !== admin.agencyId)) {
    return { error: "Sub-agent not found" };
  }

  await prisma.$transaction(async (tx) => {
    await tx.user.update({
      where: { id: target.id },
      data: {
        defaultMarkupPct: parsed.data.markupPct,
        commissionPct: parsed.data.commissionPct,
        creditLimit: parsed.data.creditLimit,
      },
    });

    await logActivity(tx, {
      actorId: admin.id,
      agencyId: admin.agencyId,
      action: "SUB_AGENT_MARKUP_UPDATED",
      details: {
        targetUserId: target.id,
        before: { markupPct: Number(target.defaultMarkupPct), commissionPct: Number(target.commissionPct), creditLimit: Number(target.creditLimit) },
        after: { markupPct: parsed.data.markupPct, commissionPct: parsed.data.commissionPct, creditLimit: parsed.data.creditLimit },
      },
      description: `${admin.name} updated ${target.name}'s rate: markup ${Number(target.defaultMarkupPct)}% → ${parsed.data.markupPct}%, commission ${Number(target.commissionPct)}% → ${parsed.data.commissionPct}%, credit limit PKR ${Number(target.creditLimit).toLocaleString("en-PK")} → PKR ${parsed.data.creditLimit.toLocaleString("en-PK")}`,
    });
  });

  revalidatePath("/admin/sub-agents");
  revalidatePath("/admin/markup");
  revalidatePath("/admin/activity");
  return { success: true };
}

// -------------------- Suspend / activate --------------------

export async function toggleSubAgentStatus(userId: string): Promise<SubAgentFormState> {
  const admin = await requireAgencyAdmin();

  const target = await prisma.user.findUnique({ where: { id: userId } });
  if (!target || (admin.role !== Role.SUPER_ADMIN && target.agencyId !== admin.agencyId)) {
    return { error: "Sub-agent not found" };
  }

  const nextStatus = target.status === UserStatus.ACTIVE ? UserStatus.SUSPENDED : UserStatus.ACTIVE;

  await prisma.$transaction(async (tx) => {
    await tx.user.update({
      where: { id: target.id },
      data: { status: nextStatus },
    });

    await tx.notification.create({
      data: {
        userId: target.id,
        type: "SUB_AGENT_STATUS_CHANGED",
        title: nextStatus === "SUSPENDED" ? "Account suspended" : "Account reactivated",
        message:
          nextStatus === "SUSPENDED"
            ? "Your account has been suspended by your agency admin."
            : "Your account has been reactivated.",
      },
    });

    await logActivity(tx, {
      actorId: admin.id,
      agencyId: admin.agencyId,
      action: "SUB_AGENT_STATUS_CHANGED",
      description: `${admin.name} ${nextStatus === "SUSPENDED" ? "suspended" : "activated"} ${target.name}`,
    });
  });

  revalidatePath("/admin/sub-agents");
  revalidatePath("/admin/activity");
  return { success: true };
}

// -------------------- Wallet lock --------------------

export async function toggleWalletLock(userId: string): Promise<SubAgentFormState> {
  const admin = await requireAgencyAdmin();

  const target = await prisma.user.findUnique({ where: { id: userId } });
  if (!target || (admin.role !== Role.SUPER_ADMIN && target.agencyId !== admin.agencyId)) {
    return { error: "Sub-agent not found" };
  }

  const nextLocked = !target.walletLocked;

  await prisma.$transaction(async (tx) => {
    await tx.user.update({ where: { id: target.id }, data: { walletLocked: nextLocked } });

    await tx.notification.create({
      data: {
        userId: target.id,
        type: "SYSTEM",
        title: nextLocked ? "Wallet locked" : "Wallet unlocked",
        message: nextLocked
          ? "Your agency admin has locked your wallet. You can't make new bookings or top up until it's unlocked."
          : "Your wallet has been unlocked. You can make bookings and top up again.",
        link: "/agent/wallet",
      },
    });

    await logActivity(tx, {
      actorId: admin.id,
      agencyId: admin.agencyId,
      action: "SUB_AGENT_STATUS_CHANGED",
      description: `${admin.name} ${nextLocked ? "locked" : "unlocked"} ${target.name}'s wallet`,
    });
  });

  revalidatePath("/admin/sub-agents");
  revalidatePath("/admin/activity");
  return { success: true };
}

// -------------------- Agency-wide default markup --------------------

const agencyMarkupSchema = z.object({
  defaultMarkupPct: z.coerce.number().min(0).max(100),
});

export async function updateAgencyDefaultMarkup(
  _prevState: SubAgentFormState,
  formData: FormData
): Promise<SubAgentFormState> {
  const admin = await requireAgencyAdmin();
  if (!admin.agencyId) return { error: "No agency associated with this account" };

  const parsed = agencyMarkupSchema.safeParse({
    defaultMarkupPct: formData.get("defaultMarkupPct"),
  });
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Invalid input" };
  }

  await prisma.$transaction(async (tx) => {
    await tx.agency.update({
      where: { id: admin.agencyId! },
      data: { defaultMarkupPct: parsed.data.defaultMarkupPct },
    });

    await logActivity(tx, {
      actorId: admin.id,
      agencyId: admin.agencyId,
      action: "AGENCY_MARKUP_UPDATED",
      description: `${admin.name} updated the agency default markup to ${parsed.data.defaultMarkupPct}%`,
    });
  });

  revalidatePath("/admin/markup");
  revalidatePath("/admin/activity");
  return { success: true };
}

// -------------------- Permanent delete (Agency Admin) --------------------

export async function deleteSubAgent(userId: string, confirmPassword?: string): Promise<SubAgentFormState> {
  const admin = await requireAgencyAdmin();

  const pwError = await checkPassword(admin.id, confirmPassword);
  if (pwError) return { error: pwError };

  const target = await prisma.user.findUnique({ where: { id: userId } });
  if (
    !target ||
    target.role !== Role.SUB_AGENT ||
    (admin.role !== Role.SUPER_ADMIN && target.agencyId !== admin.agencyId)
  ) {
    return { error: "Sub-agent not found" };
  }

  try {
    await prisma.$transaction(async (tx) => {
      await logActivity(tx, {
        actorId: admin.id,
        agencyId: admin.agencyId,
        action: "SUB_AGENT_STATUS_CHANGED",
        description: `${admin.name} permanently deleted sub-agent ${target.name} (${target.email})`,
      });
      await tx.user.delete({ where: { id: target.id } });
    });
  } catch (err) {
    if (err instanceof Error && "code" in err && (err as { code?: string }).code === "P2003") {
      return {
        error: "This sub-agent has bookings, customers or other records, so the account can't be erased completely.",
        canRemove: true,
      };
    }
    throw err;
  }

  revalidatePath("/admin/sub-agents");
  revalidatePath("/admin/activity");
  return { success: true };
}

// Used when a full delete is blocked by booking history. The account stops
// working and its personal details are wiped, but the bookings and money
// records stay (the books must still add up). The email is freed up so it
// can be used for a new account.
export async function removeSubAgentAccount(userId: string, confirmPassword?: string): Promise<SubAgentFormState> {
  const admin = await requireAgencyAdmin();

  const pwError = await checkPassword(admin.id, confirmPassword);
  if (pwError) return { error: pwError };

  const target = await prisma.user.findUnique({ where: { id: userId } });
  if (
    !target ||
    target.role !== Role.SUB_AGENT ||
    (admin.role !== Role.SUPER_ADMIN && target.agencyId !== admin.agencyId)
  ) {
    return { error: "Sub-agent not found" };
  }
  if (target.email.endsWith(`@${REMOVED_EMAIL_DOMAIN}`)) return { error: "This account is already removed." };
  if (Number(target.walletBalance) !== 0) {
    return {
      error: `Wallet balance is not zero (${Number(target.walletBalance)}). Settle or adjust it to 0 first, then remove the account.`,
    };
  }

  await prisma.$transaction(async (tx) => {
    await tx.activeSession.deleteMany({ where: { userId: target.id } });
    await tx.trustedDevice.deleteMany({ where: { userId: target.id } });
    await tx.otpCode.deleteMany({ where: { userId: target.id } });
    await tx.backupCode.deleteMany({ where: { userId: target.id } });
    await tx.subAgentDocument.deleteMany({ where: { userId: target.id } });

    await tx.user.update({
      where: { id: target.id },
      data: {
        status: UserStatus.SUSPENDED,
        email: `removed-${target.id}@${REMOVED_EMAIL_DOMAIN}`,
        password: null,
        phone: null,
        cnicNumber: null,
        city: null,
        address: null,
        image: null,
        totpEnabled: false,
        totpSecret: null,
        creditLimit: 0,
        walletLocked: true,
      },
    });

    await logActivity(tx, {
      actorId: admin.id,
      agencyId: admin.agencyId,
      action: "SUB_AGENT_STATUS_CHANGED",
      description: `${admin.name} removed sub-agent ${target.name} (${target.email}); booking history kept`,
    });
  });

  revalidatePath("/admin/sub-agents");
  revalidatePath("/admin/activity");
  return { success: true };
}

export async function approveSubAgentRegistration(userId: string): Promise<SubAgentFormState> {
  const admin = await requireAgencyAdmin();

  const target = await prisma.user.findUnique({ where: { id: userId } });
  if (!target || target.agencyId !== admin.agencyId || target.status !== UserStatus.PENDING) {
    return { error: "Registration request not found" };
  }

  await prisma.$transaction(async (tx) => {
    await tx.user.update({ where: { id: target.id }, data: { status: UserStatus.ACTIVE } });

    await tx.notification.create({
      data: {
        userId: target.id,
        type: "SUB_AGENT_STATUS_CHANGED",
        title: "Account approved",
        message: "Your sub-agent account has been approved. You can now sign in.",
      },
    });

    await logActivity(tx, {
      actorId: admin.id,
      agencyId: admin.agencyId,
      action: "SUB_AGENT_STATUS_CHANGED",
      description: `${admin.name} approved ${target.name}'s registration request`,
    });
  });

  revalidatePath("/admin/sub-agents");
  revalidatePath("/admin/activity");
  return { success: true };
}

export async function rejectSubAgentRegistration(userId: string): Promise<SubAgentFormState> {
  const admin = await requireAgencyAdmin();

  const target = await prisma.user.findUnique({ where: { id: userId } });
  if (!target || target.agencyId !== admin.agencyId || target.status !== UserStatus.PENDING) {
    return { error: "Registration request not found" };
  }

  await prisma.$transaction(async (tx) => {
    await logActivity(tx, {
      actorId: admin.id,
      agencyId: admin.agencyId,
      action: "SUB_AGENT_STATUS_CHANGED",
      description: `${admin.name} rejected ${target.name}'s registration request`,
    });

    await tx.user.delete({ where: { id: target.id } });
  });

  revalidatePath("/admin/sub-agents");
  revalidatePath("/admin/activity");
  return { success: true };
}