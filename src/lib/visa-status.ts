import { prisma } from "@/lib/prisma";
import type { VisaStage } from "@prisma/client";
import type { VisaTimelineEntry } from "@/lib/visa-stages";

// Server-only (imports the database). Client components must use
// "@/lib/visa-stages" instead.

// No authorization here: callers (dashboard actions, the customer portal)
// have already checked who may see this booking.
export async function getVisaTimeline(bookingId: string): Promise<{
  current: VisaStage;
  history: VisaTimelineEntry[];
}> {
  const logs = await prisma.visaStageLog.findMany({
    where: { bookingId },
    orderBy: { createdAt: "asc" },
  });
  const history = logs.map((l: { stage: VisaStage; note: string | null; createdAt: Date }) => ({
    stage: l.stage,
    note: l.note,
    createdAt: l.createdAt.toISOString(),
  }));
  return { current: history.length ? history[history.length - 1].stage : "SUBMITTED", history };
}