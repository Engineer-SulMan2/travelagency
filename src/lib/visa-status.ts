import { prisma } from "@/lib/prisma";
import type { VisaStage } from "@prisma/client";

export const VISA_STAGES: { stage: VisaStage; label: string }[] = [
  { stage: "SUBMITTED", label: "Application submitted" },
  { stage: "DOCUMENTS_RECEIVED", label: "Documents received" },
  { stage: "PROCESSING", label: "Processing" },
  { stage: "APPROVED", label: "Approved" },
  { stage: "REJECTED", label: "Rejected" },
];

export function stageLabel(stage: string) {
  return VISA_STAGES.find((s) => s.stage === stage)?.label ?? stage;
}

export type VisaTimelineEntry = { stage: VisaStage; note: string | null; createdAt: string };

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