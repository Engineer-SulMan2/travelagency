"use client";

import { useActionState, useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import { Trash2, BellRing } from "lucide-react";
import { addPriceAlert, deletePriceAlert, type PriceAlertRow, type PriceAlertState } from "@/lib/actions/price-alerts";
import { DatePicker } from "@/components/ui/date-picker";
import { useState } from "react";

const input =
  "w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-sm outline-none focus:border-indigo-400 focus:bg-white focus:ring-2 focus:ring-indigo-100";

export function PriceAlertsManager({ alerts }: { alerts: PriceAlertRow[] }) {
  const router = useRouter();
  const formRef = useRef<HTMLFormElement>(null);
  const [date, setDate] = useState("");
  const [state, action, pending] = useActionState<PriceAlertState, FormData>(addPriceAlert, {});

  useEffect(() => {
    if (state.success) {
      formRef.current?.reset();
      setDate("");
      router.refresh();
    }
  }, [state, router]);

  async function remove(id: string) {
    if (!confirm("Stop watching this route?")) return;
    await deletePriceAlert(id);
    router.refresh();
  }

  const pkr = (n: number) => `PKR ${n.toLocaleString("en-PK", { maximumFractionDigits: 0 })}`;

  return (
    <div className="space-y-5">
      <form ref={formRef} action={action} className="rounded-2xl border border-slate-100 bg-white p-5 shadow-sm">
        <p className="mb-3 flex items-center gap-2 text-sm font-semibold text-slate-900">
          <BellRing className="h-4 w-4 text-indigo-600" /> Watch a route
        </p>
        <div className="grid gap-3 md:grid-cols-5">
          <input name="origin" placeholder="From (KHI)" maxLength={3} className={`${input} uppercase`} />
          <input name="destination" placeholder="To (DXB)" maxLength={3} className={`${input} uppercase`} />
          <div>
            <DatePicker value={date} onChange={setDate} min={new Date().toISOString().slice(0, 10)} />
            <input type="hidden" name="departDate" value={date} />
          </div>
          <input name="targetPrice" type="number" min={1} placeholder="Target net fare (PKR)" className={input} />
          <button
            disabled={pending}
            className="rounded-xl bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700 disabled:opacity-50"
          >
            {pending ? "Saving..." : "Add alert"}
          </button>
        </div>
        {state.error && <p className="mt-2 text-sm text-red-600">{state.error}</p>}
        <p className="mt-3 text-xs text-slate-400">
          Checked once a day. You get a notification when the cheapest one-way economy fare for that date reaches your target.
        </p>
      </form>

      {alerts.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center text-sm text-slate-500">
          No alerts yet.
        </div>
      ) : (
        <div className="overflow-hidden rounded-2xl border border-slate-100 bg-white shadow-sm">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 text-left text-xs uppercase tracking-wide text-slate-500">
              <tr>
                <th className="px-4 py-3">Route</th>
                <th className="px-4 py-3">Date</th>
                <th className="px-4 py-3 text-right">Target</th>
                <th className="px-4 py-3 text-right">Last seen</th>
                <th className="px-4 py-3"></th>
              </tr>
            </thead>
            <tbody>
              {alerts.map((a) => {
                const hit = a.lastPrice != null && a.lastPrice <= a.targetPrice;
                return (
                  <tr key={a.id} className="border-t border-slate-100">
                    <td className="px-4 py-3 font-medium text-slate-900">
                      {a.origin} → {a.destination}
                      {!a.active && <span className="ml-2 text-xs text-slate-400">(ended)</span>}
                    </td>
                    <td className="px-4 py-3 text-slate-600">{a.departDate}</td>
                    <td className="px-4 py-3 text-right text-slate-700">{pkr(a.targetPrice)}</td>
                    <td className={`px-4 py-3 text-right ${hit ? "font-semibold text-emerald-600" : "text-slate-600"}`}>
                      {a.lastPrice != null ? pkr(a.lastPrice) : "Not checked yet"}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <button onClick={() => remove(a.id)} className="text-red-500 hover:text-red-700">
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}