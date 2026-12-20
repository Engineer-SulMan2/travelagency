"use client";

import { useState } from "react";
import { createPortal } from "react-dom";
import { useRouter } from "next/navigation";
import { X, Ticket } from "lucide-react";
import { setBookingTicketing } from "@/lib/actions/booking-ticketing";

export function TicketingModal({
  bookingId,
  bookingRef,
  pnr,
  ticketNumbers,
  onClose,
}: {
  bookingId: string;
  bookingRef: string;
  pnr: string | null;
  ticketNumbers: string[];
  onClose: () => void;
}) {
  const router = useRouter();
  const [pnrValue, setPnrValue] = useState(pnr ?? "");
  const [tickets, setTickets] = useState(ticketNumbers.join("\n"));
  const [supplier, setSupplier] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function save() {
    setSaving(true);
    setError(null);
    const res = await setBookingTicketing(bookingId, { pnr: pnrValue, ticketNumbers: tickets, supplierName: supplier });
    setSaving(false);
    if (res.error) {
      setError(res.error);
      return;
    }
    router.refresh();
    onClose();
  }

  const fieldClass =
    "w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 outline-none transition focus:border-indigo-400 focus:bg-white focus:ring-2 focus:ring-indigo-100";

  return createPortal(
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-sm">
      <div className="w-full max-w-md rounded-2xl border border-slate-100 bg-white shadow-xl">
        <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
          <div className="flex items-center gap-2.5">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-50">
              <Ticket className="h-4 w-4 text-indigo-600" />
            </span>
            <div>
              <p className="text-sm font-semibold text-slate-900">Airline PNR and ticket</p>
              <p className="font-mono text-xs text-slate-400">{bookingRef}</p>
            </div>
          </div>
          <button onClick={onClose} aria-label="Close" className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700">
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-4 px-5 py-5">
          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-500">PNR (airline booking reference)</label>
            <input
              value={pnrValue}
              onChange={(e) => setPnrValue(e.target.value.toUpperCase())}
              placeholder="e.g. QX7M2K"
              maxLength={8}
              className={`${fieldClass} font-mono tracking-widest`}
            />
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-500">E-ticket number(s), one per line</label>
            <textarea
              value={tickets}
              onChange={(e) => setTickets(e.target.value)}
              rows={3}
              placeholder="2141234567890"
              className={`${fieldClass} font-mono`}
            />
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-500">Issued through (optional)</label>
            <input
              value={supplier}
              onChange={(e) => setSupplier(e.target.value)}
              placeholder="e.g. Sabre, PIA portal"
              className={fieldClass}
            />
          </div>
          <p className="text-xs text-slate-400">
            Enter these after you issue the ticket with the airline or your GDS. They then show on the invoice and the
            customer&apos;s trip summary. Clear the PNR box to remove it.
          </p>
          {error && <p className="text-sm text-red-600">{error}</p>}
        </div>

        <div className="flex justify-end gap-2 border-t border-slate-100 px-5 py-4">
          <button onClick={onClose} className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-medium text-slate-600 hover:bg-slate-50">
            Cancel
          </button>
          <button
            onClick={save}
            disabled={saving}
            className="rounded-xl bg-indigo-600 px-5 py-2 text-sm font-medium text-white hover:bg-indigo-700 disabled:opacity-50"
          >
            {saving ? "Saving..." : "Save"}
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
}
