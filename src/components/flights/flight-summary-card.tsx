import type { ReactNode } from "react";
import type { FlightResult } from "@/types/flight";

function formatMoney(n: number) {
  return `PKR ${n.toLocaleString("en-PK")}`;
}

function formatTime(iso: string) {
  return new Date(iso).toLocaleTimeString("en-PK", { hour: "2-digit", minute: "2-digit", hour12: false });
}

function formatDate(iso: string) {
  return new Date(iso).toLocaleDateString("en-PK", { weekday: "short", day: "numeric", month: "short", year: "numeric" });
}

function formatDuration(mins: number) {
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  return `${h}h ${m}m`;
}

const CABIN_LABELS: Record<string, string> = {
  ECONOMY: "Economy",
  PREMIUM_ECONOMY: "Premium Economy",
  BUSINESS: "Business",
  FIRST: "First",
};

/** Flight + fare summary shown beside the passenger form and the review step. */
export function FlightSummaryCard({
  flight,
  markupPct,
  passengerCount,
  children,
}: {
  flight: FlightResult;
  markupPct: number;
  passengerCount: number;
  children?: ReactNode;
}) {
  const markupAmount = Math.round(flight.netFare * (markupPct / 100));
  const sellingFare = flight.netFare + markupAmount;
  const total = sellingFare * passengerCount;
  const multi = flight.itineraries.length > 1;

  return (
    <aside className="space-y-4 rounded-2xl border border-slate-100 bg-white p-5 shadow-sm lg:sticky lg:top-6 lg:self-start">
      <p className="text-[15px] font-semibold text-slate-900">Your flight</p>

      {flight.itineraries.map((it, i) => {
        const first = it.segments[0];
        const last = it.segments[it.segments.length - 1];
        const stops = it.segments.length - 1;
        const duration = it.segments.reduce((s, seg) => s + seg.durationMinutes, 0);
        return (
          <div key={i} className="space-y-2.5">
            {multi && (
              <p className="text-xs font-semibold uppercase tracking-wide text-indigo-600">
                {flight.itineraries.length === 2 ? (i === 0 ? "Outbound" : "Return") : `Leg ${i + 1}`}
              </p>
            )}
            <div>
              <p className="text-sm font-semibold text-slate-900">
                {first.airline} · {first.flightNumber}
              </p>
              <p className="text-xs text-slate-500">
                {formatDate(first.departureAt)} · {CABIN_LABELS[flight.cabinClass] ?? flight.cabinClass}
              </p>
            </div>
            <div className="flex items-center justify-between rounded-xl bg-slate-50 px-3.5 py-3">
              <div>
                <p className="text-lg font-bold text-slate-900">{formatTime(first.departureAt)}</p>
                <p className="text-xs text-slate-500">{first.origin}</p>
              </div>
              <p className="text-center text-xs text-slate-500">
                {formatDuration(duration)}
                <br />
                {stops === 0 ? "Non-stop" : `${stops} stop${stops > 1 ? "s" : ""}`}
              </p>
              <div className="text-right">
                <p className="text-lg font-bold text-slate-900">{formatTime(last.arrivalAt)}</p>
                <p className="text-xs text-slate-500">{last.destination}</p>
              </div>
            </div>
          </div>
        );
      })}

      <div className="space-y-2 pt-1 text-sm">
        <div className="flex justify-between text-slate-600">
          <span>Net fare (per passenger)</span>
          <span className="text-slate-900">{formatMoney(flight.netFare)}</span>
        </div>
        <div className="flex justify-between text-slate-600">
          <span>Your markup ({markupPct}%)</span>
          <span className="text-slate-900">{formatMoney(markupAmount)}</span>
        </div>
        {passengerCount > 1 && (
          <div className="flex justify-between text-slate-600">
            <span>Passengers</span>
            <span className="text-slate-900">× {passengerCount}</span>
          </div>
        )}
        <div className="flex justify-between border-t border-slate-200 pt-3 text-base font-bold text-slate-900">
          <span>Customer price</span>
          <span>{formatMoney(total)}</span>
        </div>
      </div>

      {children}
    </aside>
  );
}
