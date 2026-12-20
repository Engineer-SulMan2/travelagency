"use server";

import { revalidatePath } from "next/cache";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { logActivity } from "@/lib/activity-log";
import { hasAdminPermission } from "@/lib/permission-check";
import { Role } from "@prisma/client";

export type TicketingState = { error?: string; success?: boolean };

// Admin-only: record (or correct) the airline PNR and e-ticket numbers for a
// flight booking — typed in after the ticket was issued in a GDS / airline
// portal, until a live supplier integration fills them automatically.
export async function setBookingTicketing(
  bookingId: string,
  input: { pnr: string; ticketNumbers: string; supplierName: string }
): Promise<TicketingState> {
  const session = await auth();
  if (!session) return { error: "Not authenticated" };
  const user = await prisma.user.findUnique({ where: { id: session.user.id } });
  if (!user) return { error: "Not authenticated" };
  if (!([Role.SUPER_ADMIN, Role.AGENCY_ADMIN] as Role[]).includes(user.role)) return { error: "Not authorized" };
  if (!(await hasAdminPermission(user.id, "BOOKINGS"))) return { error: "You don't have access to bookings" };

  const booking = await prisma.booking.findUnique({ where: { id: bookingId } });
  if (!booking || booking.agencyId !== user.agencyId) return { error: "Booking not found" };
  if (booking.status === "CANCELLED") return { error: "This booking is cancelled" };

  const pnr = input.pnr.trim().toUpperCase();
  if (pnr && !/^[A-Z0-9]{5,8}$/.test(pnr)) {
    return { error: "PNR must be 5 to 8 letters or digits, for example ABC123" };
  }

  const tickets = input.ticketNumbers
    .split(/[\s,;]+/)
    .map((t) => t.replace(/[^0-9]/g, ""))
    .filter(Boolean);
  if (tickets.some((t) => t.length < 10 || t.length > 14)) {
    return { error: "Each e-ticket number must have 10 to 14 digits (for example 2141234567890)" };
  }
  if (tickets.length > 20) return { error: "Too many ticket numbers" };

  const supplierName = input.supplierName.trim().slice(0, 60) || null;

  await prisma.booking.update({
    where: { id: bookingId },
    data: {
      pnr: pnr || null,
      ticketNumbers: tickets,
      supplierName,
      ticketedAt: pnr ? booking.ticketedAt ?? new Date() : null,
    },
  });

  await logActivity(prisma, {
    actorId: user.id,
    agencyId: user.agencyId,
    action: "BOOKING_TICKETING_UPDATED",
    description: `${user.name} ${pnr ? `set PNR ${pnr}` : "cleared the PNR"} on ${booking.bookingRef}`,
    details: { before: { pnr: booking.pnr, ticketNumbers: booking.ticketNumbers }, after: { pnr: pnr || null, ticketNumbers: tickets } },
  });

  revalidatePath("/admin/bookings");
  revalidatePath("/agent/bookings");
  revalidatePath("/admin/activity");
  return { success: true };
}
