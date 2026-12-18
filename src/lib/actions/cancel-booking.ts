"use server";

import { revalidatePath } from "next/cache";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { recordWalletTransaction } from "@/lib/wallet";
import { logActivity } from "@/lib/activity-log";
import { Role } from "@prisma/client";
import type { ProductType } from "@/types/booking-summary";

const ADMIN_ROLES = [Role.SUPER_ADMIN, Role.AGENCY_ADMIN];

export type CancelState = { error?: string; success?: boolean };

// Omit `options` for a full refund (the old behaviour, still used by bulk
// cancel and by sub-agents). Only agency admins may pass a partial refund.
export type RefundOptions = {
  mode: "PERCENT" | "FIXED";
  value: number; // percent (0-100) or fixed PKR amount
  reason?: string;
};

const LABELS: Record<ProductType, string> = {
  FLIGHT: "flight",
  HOTEL: "hotel",
  PACKAGE: "package",
  VISA: "visa",
};

export async function cancelBooking(
  type: ProductType,
  id: string,
  options?: RefundOptions
): Promise<CancelState> {
  const session = await auth();
  if (!session) return { error: "Not authenticated" };

  const currentUser = await prisma.user.findUnique({ where: { id: session.user.id } });
  if (!currentUser) return { error: "Not authenticated" };

  const isAdmin = (ADMIN_ROLES as Role[]).includes(currentUser.role);
  // Sub-agents send a cancellation request instead (see change-requests.ts).
  if (!isAdmin) return { error: "Please send a cancellation request for admin approval" };

  // Load the booking in a uniform shape, whatever its type.
  let record: {
    userId: string;
    agencyId: string | null;
    bookingRef: string;
    status: string;
    netCost: number;
  } | null = null;

  if (type === "FLIGHT") {
    const b = await prisma.booking.findUnique({ where: { id }, include: { passengers: true } });
    if (b) record = { ...b, netCost: Number(b.netFare) * b.passengers.length };
  } else if (type === "HOTEL") {
    const b = await prisma.hotelBooking.findUnique({ where: { id } });
    if (b) record = { ...b, netCost: Number(b.netFare) * b.nights * b.rooms };
  } else if (type === "PACKAGE") {
    const b = await prisma.packageBooking.findUnique({ where: { id } });
    if (b) record = { ...b, netCost: Number(b.netFare) * b.travelers };
  } else {
    const b = await prisma.visaBooking.findUnique({ where: { id } });
    if (b) record = { ...b, netCost: Number(b.netFare) * b.applicants };
  }

  const allowed =
    record &&
    (record.userId === currentUser.id ||
      (isAdmin && record.agencyId === currentUser.agencyId));
  if (!record || !allowed) return { error: "Booking not found" };
  if (record.status === "CANCELLED") return { error: "Already cancelled" };

  const { netCost } = record;

  // Work out how much goes back to the wallet.
  let refundAmount = netCost;
  if (options) {
    if (!Number.isFinite(options.value) || options.value < 0) {
      return { error: "Enter a valid refund value" };
    }
    if (options.mode === "PERCENT") {
      if (options.value > 100) return { error: "Percent cannot be more than 100" };
      refundAmount = (netCost * options.value) / 100;
    } else {
      if (options.value > netCost) {
        return { error: `Refund cannot be more than the net cost (${netCost})` };
      }
      refundAmount = options.value;
    }
  }
  refundAmount = Math.round(refundAmount * 100) / 100;
  const retained = Math.round((netCost - refundAmount) * 100) / 100;

  const commissionWhere =
    type === "FLIGHT"
      ? { bookingId: id }
      : type === "HOTEL"
        ? { hotelBookingId: id }
        : type === "PACKAGE"
          ? { packageBookingId: id }
          : { visaBookingId: id };
  const commission = await prisma.commissionEntry.findUnique({ where: commissionWhere });
  const commissionFull = commission ? Number(commission.commissionAmount) : 0;
  // Commission is clawed back in the same proportion as the refund.
  const ratio = netCost > 0 ? refundAmount / netCost : 1;
  const clawback = Math.round(commissionFull * ratio * 100) / 100;

  const label = LABELS[type];
  const partial = retained > 0;

  await prisma.$transaction(async (tx) => {
    const data = { status: "CANCELLED" as const };
    if (type === "FLIGHT") await tx.booking.update({ where: { id }, data });
    else if (type === "HOTEL") await tx.hotelBooking.update({ where: { id }, data });
    else if (type === "PACKAGE") await tx.packageBooking.update({ where: { id }, data });
    else await tx.visaBooking.update({ where: { id }, data });

    if (refundAmount > 0) {
      await recordWalletTransaction(tx, {
        userId: record!.userId,
        type: "CREDIT",
        reason: "REFUND",
        amount: refundAmount,
        referenceType: type,
        referenceId: id,
        description: partial
          ? `Partial refund — ${label} booking ${record!.bookingRef} cancelled (penalty ${retained})`
          : `Refund — ${label} booking ${record!.bookingRef} cancelled`,
      });
    }
    if (clawback > 0) {
      await recordWalletTransaction(tx, {
        userId: record!.userId,
        type: "DEBIT",
        reason: "ADJUSTMENT",
        amount: clawback,
        referenceType: type,
        referenceId: id,
        description: `Commission clawback — ${label} booking ${record!.bookingRef} cancelled`,
      });
    }

    await tx.refund.create({
      data: {
        productType: type,
        bookingId: id,
        bookingRef: record!.bookingRef,
        userId: record!.userId,
        agencyId: record!.agencyId,
        mode: options?.mode ?? "PERCENT",
        percent: options ? (options.mode === "PERCENT" ? options.value : null) : 100,
        netCost,
        refundAmount,
        retainedAmount: retained,
        commissionReversed: clawback,
        reason: options?.reason?.trim() || null,
        createdById: currentUser.id,
      },
    });

    await logActivity(tx, {
      actorId: currentUser.id,
      agencyId: currentUser.agencyId,
      action: "BOOKING_CANCELLED",
      description: partial
        ? `${currentUser.name} cancelled ${label} booking ${record!.bookingRef} with partial refund (${refundAmount} of ${netCost})`
        : `${currentUser.name} cancelled ${label} booking ${record!.bookingRef}`,
    });
  });

  revalidatePath("/admin/bookings");
  revalidatePath("/agent/bookings");
  revalidatePath("/admin/wallet");
  revalidatePath("/agent/wallet");
  revalidatePath("/admin/activity");
  return { success: true };
}

// Used by the cancel dialog to preview the numbers before confirming.
export async function getCancelPreview(type: ProductType, id: string) {
  const session = await auth();
  if (!session) return null;
  const user = await prisma.user.findUnique({ where: { id: session.user.id } });
  if (!user) return null;
  const isAdmin = (ADMIN_ROLES as Role[]).includes(user.role);

  let owner: { userId: string; agencyId: string | null } | null = null;
  let netCost = 0;
  if (type === "FLIGHT") {
    const b = await prisma.booking.findUnique({ where: { id }, include: { passengers: true } });
    if (b) { owner = b; netCost = Number(b.netFare) * b.passengers.length; }
  } else if (type === "HOTEL") {
    const b = await prisma.hotelBooking.findUnique({ where: { id } });
    if (b) { owner = b; netCost = Number(b.netFare) * b.nights * b.rooms; }
  } else if (type === "PACKAGE") {
    const b = await prisma.packageBooking.findUnique({ where: { id } });
    if (b) { owner = b; netCost = Number(b.netFare) * b.travelers; }
  } else {
    const b = await prisma.visaBooking.findUnique({ where: { id } });
    if (b) { owner = b; netCost = Number(b.netFare) * b.applicants; }
  }
  if (!owner) return null;
  if (owner.userId !== user.id && !(isAdmin && owner.agencyId === user.agencyId)) return null;
  return { netCost, canPartial: isAdmin };
}