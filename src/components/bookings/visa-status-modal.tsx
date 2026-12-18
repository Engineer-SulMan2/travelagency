"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { useRouter } from "next/navigation";
import { X } from "lucide-react";
import { getVisaStatus, updateVisaStage } from "@/lib/actions/visa-status";
import { VISA_STAGES, type VisaTimelineEntry } from "@/lib/visa-stages";
import { VisaProgress } from "@/components/visa/visa-progress";
import type { BookingSummary } from "@/types/booking-summary";
import type { VisaStage } from "@prisma/client";

export function VisaStatusModal({ booking, onClose }: { booking: BookingSummary; onClose: () => void }) {
  const router = useRouter();
  const [current, setCurrent] = useState<VisaStage>("SUBMITTED");
  const [history, setHistory] = useState<VisaTimelineEntry[]>([]);
  const [stage, setStage] = useState<VisaStage>("SUBMITTED");
  const [note, setNote] = useState("");
  const [loaded, setLoaded] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function load() {
    const res = await getVisaStatus(booking.id);
    if (!res) return setError("Could not load visa status");
    setCurrent(res.current);
    setHistory(res.history);
    setStage(res.current);
    setLoaded(true);
  }

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function save() {
    setBusy(true);
    setError("");
    const res = await updateVisaStage(booking.id, stage, note);
    setBusy(false);
    if (res.error) return setError(res.error);
    setNote("");
    await load();
    router.refresh();
  }

  return createPortal(
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
      <div className="max-h-[90vh] w-full max-w-md overflow-y-auto rounded-2xl bg-white p-6 shadow-xl">
        <div className="flex items-start justify-between">
          <div>
            <h3 className="text-lg font-semibold text-slate-900">Visa status</h3>
            <p className="text-sm text-slate-500">
              {booking.bookingRef} — {booking.title}
            </p>
          </div>
          <button onClick={onClose} className="rounded-lg p-1 text-slate-400 hover:bg-slate-100">
            <X className="h-5 w-5" />
          </button>
        </div>

        {!loaded ? (
          <p className="mt-5 text-sm text-slate-500">{error || "Loading..."}</p>
        ) : (
          <>
            <div className="mt-5">
              <VisaProgress current={current} history={history} showNotes />
            </div>

            <div className="mt-6 space-y-3 border-t border-slate-100 pt-4">
              <p className="text-sm font-semibold text-slate-900">Update status</p>
              <select
                value={stage}
                onChange={(e) => setStage(e.target.value as VisaStage)}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-sm outline-none focus:border-indigo-400 focus:bg-white"
              >
                {VISA_STAGES.map((s) => (
                  <option key={s.stage} value={s.stage}>
                    {s.label}
                  </option>
                ))}
              </select>
              <input
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="Note (optional, e.g. embassy appointment 20 Jan)"
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-sm outline-none focus:border-indigo-400 focus:bg-white"
              />
              {error && <p className="text-sm text-red-600">{error}</p>}
              <button
                onClick={save}
                disabled={busy}
                className="rounded-xl bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700 disabled:opacity-50"
              >
                {busy ? "Saving..." : "Save status"}
              </button>
            </div>
          </>
        )}
      </div>
    </div>,
    document.body
  );
}