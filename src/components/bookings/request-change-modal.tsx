"use client";

import { useState } from "react";
import { createPortal } from "react-dom";
import { useRouter } from "next/navigation";
import { X } from "lucide-react";
import { DatePicker } from "@/components/ui/date-picker";
import { createChangeRequest } from "@/lib/actions/change-requests";
import type { BookingSummary } from "@/types/booking-summary";

export function RequestChangeModal({
  booking,
  kind,
  onClose,
}: {
  booking: BookingSummary;
  kind: "AMEND" | "CANCEL";
  onClose: () => void;
}) {
  const router = useRouter();
  const isHotel = booking.type === "HOTEL";
  const [newDate, setNewDate] = useState(booking.amendableDate ?? "");
  const [newCheckIn, setNewCheckIn] = useState(booking.checkIn ?? "");
  const [newCheckOut, setNewCheckOut] = useState(booking.checkOut ?? "");
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [sent, setSent] = useState(false);

  async function submit() {
    setBusy(true);
    setError("");
    const res = await createChangeRequest({
      type: booking.type,
      bookingId: booking.id,
      kind,
      newDate: isHotel ? undefined : newDate,
      newCheckIn: isHotel ? newCheckIn : undefined,
      newCheckOut: isHotel ? newCheckOut : undefined,
      reason,
    });
    setBusy(false);
    if (res.error) return setError(res.error);
    setSent(true);
    router.refresh();
  }

  const today = new Date().toISOString().slice(0, 10);

  return createPortal(
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
      <div className="w-full max-w-sm rounded-2xl bg-white p-6 shadow-xl">
        <div className="flex items-start justify-between">
          <div>
            <h3 className="text-lg font-semibold text-slate-900">
              {kind === "CANCEL" ? "Request cancellation" : "Request amendment"}
            </h3>
            <p className="text-sm text-slate-500">{booking.bookingRef} — {booking.title}</p>
          </div>
          <button onClick={onClose} className="rounded-lg p-1 text-slate-400 hover:bg-slate-100">
            <X className="h-5 w-5" />
          </button>
        </div>

        {sent ? (
          <div className="mt-5 space-y-4">
            <p className="text-sm text-emerald-700">
              Request sent. Your admin will review it, and any airline penalty is applied to your wallet once approved.
            </p>
            <button onClick={onClose} className="rounded-xl bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700">
              Done
            </button>
          </div>
        ) : (
          <div className="mt-5 space-y-3">
            {kind === "AMEND" &&
              (isHotel ? (
                <>
                  <div>
                    <label className="mb-1.5 block text-xs font-medium text-slate-500">New check-in</label>
                    <DatePicker value={newCheckIn} onChange={setNewCheckIn} min={today} />
                  </div>
                  <div>
                    <label className="mb-1.5 block text-xs font-medium text-slate-500">New check-out</label>
                    <DatePicker value={newCheckOut} onChange={setNewCheckOut} min={newCheckIn || today} />
                  </div>
                </>
              ) : (
                <div>
                  <label className="mb-1.5 block text-xs font-medium text-slate-500">New date</label>
                  <DatePicker value={newDate} onChange={setNewDate} min={today} />
                </div>
              ))}

            <textarea
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              rows={3}
              placeholder="Reason / customer's request (optional)"
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-sm outline-none focus:border-indigo-400 focus:bg-white focus:ring-2 focus:ring-indigo-100"
            />

            {error && <p className="text-sm text-red-600">{error}</p>}

            <div className="flex justify-end gap-2">
              <button onClick={onClose} className="rounded-xl border border-slate-200 px-4 py-2 text-sm text-slate-600 hover:bg-slate-50">
                Close
              </button>
              <button
                onClick={submit}
                disabled={busy}
                className="rounded-xl bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700 disabled:opacity-50"
              >
                {busy ? "Sending..." : "Send request"}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>,
    document.body
  );
}