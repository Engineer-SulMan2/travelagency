"use server";

import { revalidatePath } from "next/cache";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { logActivity } from "@/lib/activity-log";
import { Role, type ProductType, type ChangeKind } from "@prisma/client";
import { AMENDMENT_FEE } from "@/lib/amendment-fee";
import { cancelBooking } from "@/lib/actions/cancel-booking";
import { hasAdminPermission } from "@/lib/permission-check";
import {
  amendFlightBooking,
  amendHotelBooking,
  amendPackageBooking,
  amendVisaBooking,
} from "@/lib/actions/amend-booking";

const ADMIN_ROLES = [Role.SUPER_ADMIN, Role.AGENCY_ADMIN];

export type RequestState = { error?: string; success?: boolean };

export type ChangeRequestRow = {
  id: string;
  productType: ProductType;
  bookingId: string;
  bookingRef: string;
  kind: ChangeKind;
  status: "PENDING" | "APPROVED" | "REJECTED";
  requesterName: string;
  newDate: string | null;
  newCheckIn: string | null;
  newCheckOut: string | null;
  reason: string | null;
  penaltyAmount: number | null;
  refundPercent: number | null;
  adminNote: string | null;
  createdAt: string;
  decidedAt: string | null;
};

async function me() {
  const session = await auth();
  if (!session) return null;
  return prisma.user.findUnique({ where: { id: session.user.id } });
}

async function loadBooking(type: ProductType, id: string) {
  if (type === "FLIGHT") return prisma.booking.findUnique({ where: { id } });
  if (type === "HOTEL") return prisma.hotelBooking.findUnique({ where: { id } });
  if (type === "PACKAGE") return prisma.packageBooking.findUnique({ where: { id } });
  return prisma.visaBooking.findUnique({ where: { id } });
}

function revalidateAll() {
  revalidatePath("/admin/requests");
  revalidatePath("/agent/requests");
  revalidatePath("/admin/bookings");
  revalidatePath("/agent/bookings");
  revalidatePath("/admin/wallet");
  revalidatePath("/agent/wallet");
}

// ---------- sub-agent: send a request ----------

export async function createChangeRequest(input: {
  type: ProductType;
  bookingId: string;
  kind: ChangeKind;
  newDate?: string;
  newCheckIn?: string;
  newCheckOut?: string;
  reason?: string;
}): Promise<RequestState> {
  const user = await me();
  if (!user) return { error: "Not authenticated" };

  const booking = await loadBooking(input.type, input.bookingId);
  if (!booking || booking.userId !== user.id) return { error: "Booking not found" };
  if (booking.status === "CANCELLED") return { error: "This booking is already cancelled" };
  if (input.kind === "AMEND" && booking.status !== "CONFIRMED") {
    return { error: "Only confirmed bookings can be amended" };
  }

  if (input.kind === "AMEND") {
    if (input.type === "HOTEL") {
      if (!input.newCheckIn || !input.newCheckOut) return { error: "Choose the new check-in and check-out dates" };
    } else if (!input.newDate) {
      return { error: "Choose the new date" };
    }
  }

  const existing = await prisma.changeRequest.findFirst({
    where: { productType: input.type, bookingId: input.bookingId, status: "PENDING" },
  });
  if (existing) return { error: "A request for this booking is already waiting for approval" };

  const reason = input.reason?.trim().slice(0, 500) || null;

  await prisma.$transaction(async (tx) => {
    await tx.changeRequest.create({
      data: {
        productType: input.type,
        bookingId: input.bookingId,
        bookingRef: booking.bookingRef,
        kind: input.kind,
        requesterId: user.id,
        agencyId: booking.agencyId,
        newDate: input.type === "HOTEL" ? null : input.newDate || null,
        newCheckIn: input.type === "HOTEL" ? input.newCheckIn || null : null,
        newCheckOut: input.type === "HOTEL" ? input.newCheckOut || null : null,
        reason,
      },
    });

    if (booking.agencyId) {
      const admins = await tx.user.findMany({
        where: { agencyId: booking.agencyId, role: { in: ["SUPER_ADMIN", "AGENCY_ADMIN"] } },
        select: { id: true },
      });
      for (const a of admins) {
        await tx.notification.create({
          data: {
            userId: a.id,
            type: "REQUEST_UPDATE",
            title: input.kind === "CANCEL" ? "Cancellation request" : "Amendment request",
            message: `${user.name} asked to ${input.kind === "CANCEL" ? "cancel" : "change"} booking ${booking.bookingRef}.`,
            link: "/admin/requests",
          },
        });
      }
    }

    await logActivity(tx, {
      actorId: user.id,
      agencyId: user.agencyId,
      action: "CHANGE_REQUESTED",
      description: `${user.name} requested ${input.kind === "CANCEL" ? "cancellation" : "amendment"} of ${booking.bookingRef}`,
    });
  });

  revalidateAll();
  return { success: true };
}

// ---------- lists ----------

function toRow(r: {
  id: string; productType: ProductType; bookingId: string; bookingRef: string; kind: ChangeKind;
  status: "PENDING" | "APPROVED" | "REJECTED"; newDate: string | null; newCheckIn: string | null;
  newCheckOut: string | null; reason: string | null; penaltyAmount: unknown; refundPercent: unknown;
  adminNote: string | null; createdAt: Date; decidedAt: Date | null;
}, requesterName: string): ChangeRequestRow {
  return {
    id: r.id,
    productType: r.productType,
    bookingId: r.bookingId,
    bookingRef: r.bookingRef,
    kind: r.kind,
    status: r.status,
    requesterName,
    newDate: r.newDate,
    newCheckIn: r.newCheckIn,
    newCheckOut: r.newCheckOut,
    reason: r.reason,
    penaltyAmount: r.penaltyAmount == null ? null : Number(r.penaltyAmount),
    refundPercent: r.refundPercent == null ? null : Number(r.refundPercent),
    adminNote: r.adminNote,
    createdAt: r.createdAt.toISOString(),
    decidedAt: r.decidedAt ? r.decidedAt.toISOString() : null,
  };
}

export async function getMyChangeRequests(): Promise<ChangeRequestRow[]> {
  const user = await me();
  if (!user) return [];
  const rows = await prisma.changeRequest.findMany({
    where: { requesterId: user.id },
    orderBy: { createdAt: "desc" },
    take: 100,
  });
  return rows.map((r) => toRow(r, user.name));
}

export async function getAgencyChangeRequests(): Promise<ChangeRequestRow[]> {
  const user = await me();
  if (!user || !(ADMIN_ROLES as Role[]).includes(user.role)) return [];
  if (!(await hasAdminPermission(user.id, "APPROVALS"))) return [];
  const rows = await prisma.changeRequest.findMany({
    where: { agencyId: user.agencyId },
    orderBy: [{ status: "asc" }, { createdAt: "desc" }],
    take: 200,
  });
  const people = await prisma.user.findMany({
    where: { id: { in: [...new Set(rows.map((r: { requesterId: string }) => r.requesterId))] as string[] } },
    select: { id: true, name: true },
  });
  const names = new Map<string, string>(
    people.map((p: { id: string; name: string }) => [p.id, p.name] as [string, string])
  );
  return rows.map((r) => toRow(r, names.get(r.requesterId) ?? "Unknown"));
}

// ---------- admin: approve / reject ----------

export async function decideChangeRequest(
  id: string,
  decision: "APPROVE" | "REJECT",
  opts: { penalty?: number; refundPercent?: number; note?: string } = {}
): Promise<RequestState> {
  const admin = await me();
  if (!admin || !(ADMIN_ROLES as Role[]).includes(admin.role)) return { error: "Not authorized" };
  if (!(await hasAdminPermission(admin.id, "APPROVALS"))) return { error: "Not authorized" };

  const req = await prisma.changeRequest.findUnique({ where: { id } });
  if (!req || req.agencyId !== admin.agencyId) return { error: "Request not found" };
  if (req.status !== "PENDING") return { error: "This request was already handled" };

  const note = opts.note?.trim().slice(0, 500) || null;

  // Claim it first so two admins can't both approve the same request.
  const claimed = await prisma.changeRequest.updateMany({
    where: { id, status: "PENDING" },
    data: { status: decision === "APPROVE" ? "APPROVED" : "REJECTED" },
  });
  if (claimed.count === 0) return { error: "This request was already handled" };

  let penalty: number | null = null;
  let refundPercent: number | null = null;

  if (decision === "APPROVE") {
    let result: { error?: string; success?: boolean };

    if (req.kind === "AMEND") {
      penalty = opts.penalty ?? AMENDMENT_FEE;
      if (!Number.isFinite(penalty) || penalty < 0) {
        await prisma.changeRequest.update({ where: { id }, data: { status: "PENDING" } });
        return { error: "Enter a valid penalty amount" };
      }
      if (req.productType === "FLIGHT") result = await amendFlightBooking(req.bookingId, req.newDate ?? "", penalty);
      else if (req.productType === "HOTEL") result = await amendHotelBooking(req.bookingId, req.newCheckIn ?? "", req.newCheckOut ?? "", penalty);
      else if (req.productType === "PACKAGE") result = await amendPackageBooking(req.bookingId, req.newDate ?? "", penalty);
      else result = await amendVisaBooking(req.bookingId, req.newDate ?? "", penalty);
    } else {
      refundPercent = opts.refundPercent ?? 100;
      if (!Number.isFinite(refundPercent) || refundPercent < 0 || refundPercent > 100) {
        await prisma.changeRequest.update({ where: { id }, data: { status: "PENDING" } });
        return { error: "Refund % must be between 0 and 100" };
      }
      result = await cancelBooking(
        req.productType,
        req.bookingId,
        refundPercent < 100
          ? { mode: "PERCENT", value: refundPercent, reason: note ?? "Cancellation request approved" }
          : undefined
      );
    }

    if (result.error) {
      // The booking change failed (e.g. low wallet) — put the request back.
      await prisma.changeRequest.update({ where: { id }, data: { status: "PENDING" } });
      return { error: result.error };
    }
  }

  await prisma.$transaction(async (tx) => {
    await tx.changeRequest.update({
      where: { id },
      data: {
        penaltyAmount: penalty,
        refundPercent,
        adminNote: note,
        decidedById: admin.id,
        decidedAt: new Date(),
      },
    });

    const what = req.kind === "CANCEL" ? "cancellation" : "amendment";
    await tx.notification.create({
      data: {
        userId: req.requesterId,
        type: "REQUEST_UPDATE",
        title: decision === "APPROVE" ? `Request approved` : `Request rejected`,
        message:
          decision === "APPROVE"
            ? `Your ${what} request for ${req.bookingRef} was approved.${
                penalty != null ? ` Penalty PKR ${penalty.toLocaleString("en-PK")} applied.` : ""
              }${refundPercent != null ? ` Refund: ${refundPercent}% of net cost.` : ""}`
            : `Your ${what} request for ${req.bookingRef} was rejected.${note ? ` Note: ${note}` : ""}`,
        link: "/agent/requests",
      },
    });

    await logActivity(tx, {
      actorId: admin.id,
      agencyId: admin.agencyId,
      action: "CHANGE_REQUEST_DECIDED",
      description: `${admin.name} ${decision === "APPROVE" ? "approved" : "rejected"} the ${what} request for ${req.bookingRef}`,
    });
  });

  revalidateAll();
  return { success: true };
}
