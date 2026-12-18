"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Check, Download, FileText } from "lucide-react";
import type { FlightResult } from "@/types/flight";
import type { PassengerDraft } from "@/stores/booking-store";

function formatMoney(n: number) {
  return `PKR ${n.toLocaleString("en-PK")}`;
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between gap-4 border-t border-slate-100 py-2.5 text-sm first:border-t-0">
      <span className="text-slate-500">{label}</span>
      <span className="text-right font-semibold text-slate-900">{value}</span>
    </div>
  );
}

export function BookingConfirmation({
  bookingRef,
  bookingId,
  flight,
  passengers,
  markupPct,
  onNewSearch,
}: {
  bookingRef: string;
  bookingId: string | null;
  flight: FlightResult | null;
  passengers: PassengerDraft[];
  markupPct: number;
  onNewSearch: () => void;
}) {
  const pathname = usePathname();
  const bookingsHref = pathname.startsWith("/admin") ? "/admin/bookings" : "/agent/bookings";

  const first = flight?.itineraries[0]?.segments[0];
  const lastItin = flight?.itineraries[0];
  const last = lastItin?.segments[lastItin.segments.length - 1];
  const markupAmount = flight ? Math.round(flight.netFare * (markupPct / 100)) : 0;
  const sellingFare = flight ? flight.netFare + markupAmount : 0;

  return (
    <div className="space-y-5">
      <div className="flex flex-col items-center rounded-2xl border border-slate-100 bg-white px-6 py-10 text-center shadow-sm">
        <span className="flex h-14 w-14 items-center justify-center rounded-full bg-emerald-50">
          <Check className="h-7 w-7 text-emerald-700" strokeWidth={2.4} />
        </span>
        <h2 className="mt-3 text-[22px] font-semibold text-slate-900">Booking confirmed</h2>
        <p className="mt-1 text-sm text-slate-600">Booking reference</p>
        <p className="mt-1 font-mono text-2xl font-bold tracking-widest text-indigo-900">{bookingRef}</p>
        <div className="mt-5 flex flex-wrap justify-center gap-2.5">
          {bookingId && (
            <>
              <a
                href={`/trip-summary/flight/${bookingId}`}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center gap-2 rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-indigo-700"
              >
                <Download className="h-4 w-4" />
                Download ticket
              </a>
              <a
                href={`/invoice/flight/${bookingId}`}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-5 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
              >
                <FileText className="h-4 w-4" />
                Invoice
              </a>
            </>
          )}
          <Link
            href={bookingsHref}
            className="rounded-xl border border-slate-200 bg-white px-5 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
          >
            View bookings
          </Link>
          <button
            onClick={onNewSearch}
            className="rounded-xl border border-slate-200 bg-white px-5 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
          >
            Search another flight
          </button>
        </div>
      </div>

      {flight && first && last && (
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
          <div className="rounded-2xl border border-slate-100 bg-white p-5 shadow-sm">
            <p className="mb-1 text-[15px] font-semibold text-slate-900">Flight</p>
            <Row label="Route" value={`${first.origin} → ${last.destination}`} />
            <Row
              label="Date"
              value={`${new Date(first.departureAt).toLocaleDateString("en-PK", { weekday: "short", day: "numeric", month: "short", year: "numeric" })}`}
            />
            <Row label="Airline" value={`${first.airline} · ${first.flightNumber}`} />
            <Row
              label="Passengers"
              value={passengers.map((p) => `${p.firstName} ${p.lastName}`).join(", ") || "-"}
            />
          </div>
          <div className="rounded-2xl border border-slate-100 bg-white p-5 shadow-sm">
            <p className="mb-1 text-[15px] font-semibold text-slate-900">Payment</p>
            <Row label="Net fare (per passenger)" value={formatMoney(flight.netFare)} />
            <Row label={`Your markup (${markupPct}%)`} value={formatMoney(markupAmount)} />
            <Row label="Customer price (per passenger)" value={formatMoney(sellingFare)} />
            <Row label="Total" value={formatMoney(sellingFare * passengers.length)} />
          </div>
        </div>
      )}
    </div>
  );
}
