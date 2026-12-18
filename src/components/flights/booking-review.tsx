"use client";

import { useState } from "react";
import { ChevronLeft, CheckCircle2 } from "lucide-react";
import type { FlightResult } from "@/types/flight";
import type { PassengerDraft } from "@/stores/booking-store";
import { FlightSummaryCard } from "./flight-summary-card";

export function BookingReview({
  flight,
  passengers,
  markupPct,
  onBack,
  onConfirm,
}: {
  flight: FlightResult;
  passengers: PassengerDraft[];
  markupPct: number;
  onBack: () => void;
  onConfirm: () => Promise<void>;
}) {
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleConfirm() {
    setSubmitting(true);
    setError(null);
    try {
      await onConfirm();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong creating the booking. Please try again.");
      setSubmitting(false);
    }
  }

  return (
    <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-[1fr_340px]">
      <div className="space-y-4">
        <button onClick={onBack} className="flex items-center gap-1 text-sm text-slate-500 hover:text-slate-900">
          <ChevronLeft className="h-4 w-4" /> Edit passengers
        </button>

        <div className="rounded-2xl border border-slate-100 bg-white p-6 shadow-sm">
          <p className="mb-2 text-[15px] font-semibold text-slate-900">
            Passenger{passengers.length > 1 ? "s" : ""}
          </p>
          <ul className="divide-y divide-slate-100">
            {passengers.map((p, i) => (
              <li key={i} className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-sm">
                <span className="font-medium text-slate-900">
                  {p.title} {p.firstName} {p.lastName}
                </span>
                <span className="text-slate-500">
                  {p.type.charAt(0) + p.type.slice(1).toLowerCase()}
                  {p.passportNumber ? ` · Passport ${p.passportNumber}` : ""}
                </span>
              </li>
            ))}
          </ul>
        </div>
      </div>

      <FlightSummaryCard flight={flight} markupPct={markupPct} passengerCount={passengers.length}>
        {error && <p className="text-sm text-red-600">{error}</p>}
        <button
          onClick={handleConfirm}
          disabled={submitting}
          className="flex w-full items-center justify-center gap-2 rounded-xl bg-indigo-600 py-3 text-sm font-semibold text-white transition hover:bg-indigo-700 disabled:opacity-50"
        >
          <CheckCircle2 className="h-4 w-4" />
          {submitting ? "Confirming..." : "Confirm booking"}
        </button>
      </FlightSummaryCard>
    </div>
  );
}
