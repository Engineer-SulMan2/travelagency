import type { VisaStage } from "@prisma/client";

// Pure constants and types only — safe to import from client components.
// (Database code lives in visa-status.ts, which must stay server-only.)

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