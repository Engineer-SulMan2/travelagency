import { Check } from "lucide-react";
import { cn } from "@/lib/utils";

export type FlightStep = "search" | "passengers" | "review" | "confirmed";

const STEPS: { key: FlightStep; label: string }[] = [
  { key: "search", label: "Search" },
  { key: "passengers", label: "Passengers" },
  { key: "review", label: "Review" },
  { key: "confirmed", label: "Confirmed" },
];

export function FlightSteps({ current }: { current: FlightStep }) {
  const currentIndex = STEPS.findIndex((s) => s.key === current);
  // On the last step everything is done, so show it ticked too.
  const allDone = current === "confirmed";

  return (
    <ol className="flex flex-wrap items-center gap-x-2 gap-y-2" aria-label="Booking progress">
      {STEPS.map((s, i) => {
        const done = i < currentIndex || allDone;
        const active = i === currentIndex && !allDone;
        return (
          <li key={s.key} className="flex items-center gap-2" aria-current={active ? "step" : undefined}>
            <span
              className={cn(
                "flex h-6 w-6 items-center justify-center rounded-full text-xs font-bold",
                done || active ? "bg-indigo-600 text-white" : "bg-slate-200 text-slate-600"
              )}
            >
              {done ? <Check className="h-3.5 w-3.5" strokeWidth={3} /> : i + 1}
            </span>
            <span
              className={cn(
                "text-[13px]",
                active ? "font-semibold text-slate-900" : done ? "font-medium text-slate-700" : "font-medium text-slate-500"
              )}
            >
              {s.label}
            </span>
            {i < STEPS.length - 1 && (
              <span aria-hidden="true" className={cn("mx-1 hidden h-0.5 w-8 sm:block", done ? "bg-indigo-600" : "bg-slate-200")} />
            )}
          </li>
        );
      })}
    </ol>
  );
}
