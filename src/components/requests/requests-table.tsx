"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { decideChangeRequest, type ChangeRequestRow } from "@/lib/actions/change-requests";
import { AMENDMENT_FEE } from "@/lib/amendment-fee";

const STATUS_STYLES: Record<string, string> = {
  PENDING: "bg-amber-50 text-amber-700",
  APPROVED: "bg-emerald-50 text-emerald-700",
  REJECTED: "bg-red-50 text-red-700",
};

function fmt(iso: string) {
  return new Date(iso).toLocaleDateString("en-PK", { day: "2-digit", month: "short", year: "numeric" });
}

function describe(r: ChangeRequestRow) {
  if (r.kind === "CANCEL") return "Cancel booking";
  if (r.productType === "HOTEL") return `Change dates to ${r.newCheckIn} → ${r.newCheckOut}`;
  return `Change date to ${r.newDate}`;
}

export function RequestsTable({ rows, isAdmin }: { rows: ChangeRequestRow[]; isAdmin: boolean }) {
  const router = useRouter();
  const [penalty, setPenalty] = useState<Record<string, string>>({});
  const [refund, setRefund] = useState<Record<string, string>>({});
  const [note, setNote] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState<string | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});

  async function decide(r: ChangeRequestRow, decision: "APPROVE" | "REJECT") {
    setBusy(r.id);
    setErrors((e) => ({ ...e, [r.id]: "" }));
    const res = await decideChangeRequest(r.id, decision, {
      penalty: penalty[r.id] !== undefined && penalty[r.id] !== "" ? Number(penalty[r.id]) : undefined,
      refundPercent: refund[r.id] !== undefined && refund[r.id] !== "" ? Number(refund[r.id]) : undefined,
      note: note[r.id],
    });
    setBusy(null);
    if (res.error) return setErrors((e) => ({ ...e, [r.id]: res.error! }));
    router.refresh();
  }

  if (rows.length === 0) {
    return (
      <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center text-sm text-slate-500">
        No requests yet.
      </div>
    );
  }

  const input =
    "w-full rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-sm outline-none focus:border-indigo-400 focus:bg-white";

  return (
    <div className="space-y-3">
      {rows.map((r) => (
        <div key={r.id} className="rounded-2xl border border-slate-100 bg-white p-5 shadow-sm">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-mono text-sm font-semibold text-slate-900">{r.bookingRef}</span>
            <span className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${r.kind === "CANCEL" ? "bg-red-50 text-red-700" : "bg-indigo-50 text-indigo-700"}`}>
              {r.kind === "CANCEL" ? "Cancellation" : "Amendment"}
            </span>
            <span className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${STATUS_STYLES[r.status]}`}>{r.status}</span>
            <span className="ml-auto text-xs text-slate-400">{fmt(r.createdAt)}</span>
          </div>

          <p className="mt-2 text-sm text-slate-700">{describe(r)}</p>
          {isAdmin && <p className="text-xs text-slate-500">Requested by {r.requesterName}</p>}
          {r.reason && <p className="mt-1 text-xs text-slate-500">Reason: {r.reason}</p>}

          {r.status !== "PENDING" && (
            <p className="mt-2 text-xs text-slate-500">
              {r.penaltyAmount != null && <>Penalty applied: PKR {r.penaltyAmount.toLocaleString("en-PK")}. </>}
              {r.refundPercent != null && <>Refund: {r.refundPercent}% of net cost. </>}
              {r.adminNote && <>Admin note: {r.adminNote}</>}
            </p>
          )}

          {isAdmin && r.status === "PENDING" && (
            <div className="mt-4 space-y-3 rounded-xl bg-slate-50 p-3">
              <div className="grid gap-3 sm:grid-cols-2">
                {r.kind === "AMEND" ? (
                  <div>
                    <label className="mb-1 block text-xs font-medium text-slate-500">Airline/hotel penalty (PKR)</label>
                    <input
                      type="number"
                      min={0}
                      value={penalty[r.id] ?? String(AMENDMENT_FEE)}
                      onChange={(e) => setPenalty((p) => ({ ...p, [r.id]: e.target.value }))}
                      className={input}
                    />
                  </div>
                ) : (
                  <div>
                    <label className="mb-1 block text-xs font-medium text-slate-500">Refund % of net cost</label>
                    <input
                      type="number"
                      min={0}
                      max={100}
                      value={refund[r.id] ?? "100"}
                      onChange={(e) => setRefund((p) => ({ ...p, [r.id]: e.target.value }))}
                      className={input}
                    />
                  </div>
                )}
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-500">Note to agent (optional)</label>
                  <input
                    value={note[r.id] ?? ""}
                    onChange={(e) => setNote((p) => ({ ...p, [r.id]: e.target.value }))}
                    className={input}
                  />
                </div>
              </div>
              {errors[r.id] && <p className="text-sm text-red-600">{errors[r.id]}</p>}
              <div className="flex gap-2">
                <button
                  onClick={() => decide(r, "APPROVE")}
                  disabled={busy === r.id}
                  className="rounded-lg bg-emerald-600 px-3.5 py-1.5 text-sm font-medium text-white hover:bg-emerald-700 disabled:opacity-50"
                >
                  {busy === r.id ? "Working..." : "Approve"}
                </button>
                <button
                  onClick={() => decide(r, "REJECT")}
                  disabled={busy === r.id}
                  className="rounded-lg border border-red-200 px-3.5 py-1.5 text-sm font-medium text-red-600 hover:bg-red-50 disabled:opacity-50"
                >
                  Reject
                </button>
              </div>
            </div>
          )}
        </div>
      ))}
    </div>
  );
}