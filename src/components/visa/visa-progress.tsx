import { Check, X } from "lucide-react";
import { VISA_STAGES, type VisaTimelineEntry } from "@/lib/visa-stages";

const MAIN_STEPS = VISA_STAGES.filter((s) => s.stage !== "REJECTED");

// Shared by the dashboard modal and the customer portal. Plain markup, no
// hooks, so it works in both server and client components.
export function VisaProgress({
  current,
  history,
  showNotes = false,
}: {
  current: string;
  history: VisaTimelineEntry[];
  showNotes?: boolean;
}) {
  const rejected = current === "REJECTED";
  // When rejected, the steps up to "Processing" stay green and the final
  // slot turns into a red "Rejected".
  const reachedIndex = rejected
    ? MAIN_STEPS.findIndex((s) => s.stage === "PROCESSING")
    : MAIN_STEPS.findIndex((s) => s.stage === current);

  const lastEntry = (stage: string) => [...history].reverse().find((h) => h.stage === stage);
  const dateOf = (stage: string) => {
    const e = lastEntry(stage);
    return e ? new Date(e.createdAt).toLocaleDateString("en-PK", { day: "2-digit", month: "short" }) : null;
  };

  return (
    <ol className="space-y-3">
      {MAIN_STEPS.map((s, i) => {
        const isRejectedSlot = rejected && s.stage === "APPROVED";
        const done = !isRejectedSlot && i <= reachedIndex;
        const isCurrent = s.stage === current;
        const shownStage = isRejectedSlot ? "REJECTED" : s.stage;
        const date = dateOf(shownStage);
        const note = lastEntry(shownStage)?.note ?? null;

        return (
          <li key={s.stage} className="flex items-start gap-3">
            <span
              className={`mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs ${
                isRejectedSlot
                  ? "bg-red-100 text-red-600"
                  : done
                    ? "bg-emerald-500 text-white"
                    : "bg-slate-200 text-slate-400"
              }`}
            >
              {isRejectedSlot ? <X className="h-3.5 w-3.5" /> : done ? <Check className="h-3.5 w-3.5" /> : i + 1}
            </span>
            <div>
              <p
                className={`text-sm ${
                  isCurrent || isRejectedSlot ? "font-semibold text-slate-900" : done ? "text-slate-700" : "text-slate-400"
                }`}
              >
                {isRejectedSlot ? "Rejected" : s.label}
              </p>
              {date && <p className="text-xs text-slate-400">{date}</p>}
              {showNotes && note && <p className="text-xs text-slate-500">{note}</p>}
            </div>
          </li>
        );
      })}
    </ol>
  );
}