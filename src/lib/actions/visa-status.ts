"use server";

import { revalidatePath } from "next/cache";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { logActivity } from "@/lib/activity-log";
import { Role, type VisaStage } from "@prisma/client";
import { getVisaTimeline } from "@/lib/visa-status";
import { stageLabel, VISA_STAGES, type VisaTimelineEntry } from "@/lib/visa-stages";

const ADMIN_ROLES = [Role.SUPER_ADMIN, Role.AGENCY_ADMIN];

export type VisaStatusState = { error?: string; success?: boolean };

async function authorizedVisa(bookingId: string) {
  const session = await auth();
  if (!session) return null;
  const user = await prisma.user.findUnique({ where: { id: session.user.id } });
  if (!user) return null;
  const booking = await prisma.visaBooking.findUnique({ where: { id: bookingId } });
  if (!booking) return null;
  const isAdmin = (ADMIN_ROLES as Role[]).includes(user.role);
  const ok = booking.userId === user.id || (isAdmin && booking.agencyId === user.agencyId);
  return ok ? { user, booking } : null;
}

export async function getVisaStatus(
  bookingId: string
): Promise<{ current: VisaStage; history: VisaTimelineEntry[] } | null> {
  const found = await authorizedVisa(bookingId);
  if (!found) return null;
  return getVisaTimeline(bookingId);
}

export async function updateVisaStage(
  bookingId: string,
  stage: VisaStage,
  note?: string
): Promise<VisaStatusState> {
  const found = await authorizedVisa(bookingId);
  if (!found) return { error: "Booking not found" };
  const { user, booking } = found;

  if (booking.status === "CANCELLED") return { error: "This booking is cancelled" };
  if (!VISA_STAGES.some((s) => s.stage === stage)) return { error: "Unknown stage" };

  const timeline = await getVisaTimeline(bookingId);
  if (timeline.current === stage && !note?.trim()) return { error: "Already at this stage" };

  const cleanNote = note?.trim().slice(0, 300) || null;

  await prisma.$transaction(async (tx) => {
    await tx.visaStageLog.create({
      data: { bookingId, stage, note: cleanNote, changedById: user.id },
    });

    // Tell the booking owner when somebody else (the admin) moves it.
    if (booking.userId !== user.id) {
      await tx.notification.create({
        data: {
          userId: booking.userId,
          type: "VISA_STATUS",
          title: `Visa ${stageLabel(stage).toLowerCase()}`,
          message: `${booking.bookingRef} (${booking.destinationCountry}) is now: ${stageLabel(stage)}.${cleanNote ? ` ${cleanNote}` : ""}`,
          link: "/agent/visa",
        },
      });
    }

    await logActivity(tx, {
      actorId: user.id,
      agencyId: user.agencyId,
      action: "VISA_STATUS_CHANGED",
      description: `${user.name} set visa ${booking.bookingRef} to "${stageLabel(stage)}"`,
    });
  });

  revalidatePath("/admin/bookings");
  revalidatePath("/agent/bookings");
  revalidatePath("/admin/visa");
  revalidatePath("/agent/visa");
  return { success: true };
}