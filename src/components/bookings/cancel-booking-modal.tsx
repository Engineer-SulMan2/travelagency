"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { X } from "lucide-react";
import { cancelBooking, getCancelPreview } from "@/lib/actions/cancel-booking";
import { formatCurrency } from "@/lib/currency";
import type { BookingSummary } from "@/types/booking-summary";

export function CancelBookingModal({
  booking,
  currency = "PKR",
  onClose,
  onDone,
}: {
  booking: BookingSummary;
  currency?: string;
  onClose: () => void;
  onDone: () => void;
}) {
  const [netCost, setNetCost] = useState<number | null>(null);
  const [canPartial, setCanPartial] = useState(false);
  const [mode, setMode] = useState<"FULL" | "PERCENT" | "FIXED">("FULL");
  const [value, setValue] = useState("");
  const [reason, setReason] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    getCancelPreview(booking.type, booking.id).then((p) => {
      if (!p) return setError("Could not load booking");
      setNetCost(p.netCost);
      setCanPartial(p.canPartial);
    });
  }, [booking.type, booking.id]);

  const num = Number(value);
  let refund = netCost ?? 0;
  if (netCost !== null && mode === "PERCENT") refund = (netCost * (isNaN(num) ? 0 : num)) / 100;
  if (netCost !== null && mode === "FIXED") refund = isNaN(num) ? 0 : num;
  const retained = netCost !== null ? Math.max(netCost - refund, 0) : 0;

  async function confirm() {
    setBusy(true);
    setError("");
    const res =
      mode === "FULL"
        ? await cancelBooking(booking.type, booking.id)
        : await cancelBooking(booking.type, booking.id, { mode, value: num, reason });
    setBusy(false);
    if (res.error) return setError(res.error);
    onDone();
  }

  const input =
    "w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-sm outline-none focus:border-indigo-400 focus:bg-white focus:ring-2 focus:ring-indigo-100";

  return createPortal(
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
      <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl">
        <div className="flex items-start justify-between">
          <div>
            <h3 className="text-lg font-semibold text-slate-900">Cancel {booking.bookingRef}</h3>
            <p className="text-sm text-slate-500">{booking.title}</p>
          </div>
          <button onClick={onClose} className="rounded-lg p-1 text-slate-400 hover:bg-slate-100">
            <X className="h-5 w-5" />
          </button>
        </div>

        {netCost === null ? (
          <p className="mt-6 text-sm text-slate-500">{error || "Loading..."}</p>
        ) : (
          <div className="mt-5 space-y-4">
            <p className="text-sm text-slate-600">
              Net cost paid from wallet: <b>{formatCurrency(netCost, currency)}</b>
            </p>

            {canPartial && (
              <div className="grid grid-cols-3 gap-2 text-sm">
                {(["FULL", "PERCENT", "FIXED"] as const).map((m) => (
                  <button
                    key={m}
                    onClick={() => { setMode(m); setValue(""); }}
                    className={`rounded-xl border px-3 py-2 font-medium transition ${
                      mode === m
                        ? "border-indigo-500 bg-indigo-50 text-indigo-700"
                        : "border-slate-200 text-slate-600 hover:bg-slate-50"
                    }`}
                  >
                    {m === "FULL" ? "Full refund" : m === "PERCENT" ? "Percent %" : "Fixed amount"}
                  </button>
                ))}
              </div>
            )}

            {mode !== "FULL" && (
              <>
                <input
                  type="number"
                  min={0}
                  max={mode === "PERCENT" ? 100 : netCost}
                  value={value}
                  onChange={(e) => setValue(e.target.value)}
                  placeholder={mode === "PERCENT" ? "Refund % (e.g. 70)" : "Refund amount"}
                  className={input}
                />
                <input
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  placeholder="Reason (e.g. airline penalty)"
                  className={input}
                />
              </>
            )}

            <div className="rounded-xl bg-slate-50 p-3 text-sm">
              <div className="flex justify-between"><span>Refund to wallet</span><b className="text-emerald-700">{formatCurrency(refund, currency)}</b></div>
              <div className="flex justify-between"><span>Penalty kept</span><b className="text-red-600">{formatCurrency(retained, currency)}</b></div>
              <p className="mt-1 text-xs text-slate-400">Commission is reversed in the same proportion.</p>
            </div>

            {error && <p className="text-sm text-red-600">{error}</p>}

            <div className="flex justify-end gap-2">
              <button onClick={onClose} className="rounded-xl border border-slate-200 px-4 py-2 text-sm text-slate-600 hover:bg-slate-50">
                Keep booking
              </button>
              <button
                onClick={confirm}
                disabled={busy || (mode !== "FULL" && value === "")}
                className="rounded-xl bg-red-600 px-4 py-2 text-sm font-medium text-white hover:bg-red-700 disabled:opacity-40"
              >
                {busy ? "Cancelling..." : "Confirm cancel"}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>,
    document.body
  );
}