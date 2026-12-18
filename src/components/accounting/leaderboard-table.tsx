import type { LeaderboardRow } from "@/lib/ledger-query";

const MEDALS = ["🥇", "🥈", "🥉"];

export function LeaderboardTable({
  rows,
  showMoney,
  meId,
}: {
  rows: LeaderboardRow[];
  showMoney: boolean;
  meId?: string;
}) {
  if (rows.length === 0) {
    return (
      <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center text-sm text-slate-500">
        No sub-agents yet.
      </div>
    );
  }
  const pkr = (n: number) => `PKR ${n.toLocaleString("en-PK", { maximumFractionDigits: 0 })}`;

  return (
    <div className="overflow-hidden rounded-2xl border border-slate-100 bg-white shadow-sm">
      <table className="w-full text-sm">
        <thead className="bg-slate-50 text-left text-xs uppercase tracking-wide text-slate-500">
          <tr>
            <th className="px-4 py-3">Rank</th>
            <th className="px-4 py-3">Agent</th>
            <th className="px-4 py-3 text-right">Bookings</th>
            {showMoney && <th className="px-4 py-3 text-right">Revenue</th>}
            {showMoney && <th className="px-4 py-3 text-right">Commission</th>}
          </tr>
        </thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={r.userId} className={`border-t border-slate-100 ${r.userId === meId ? "bg-indigo-50/60" : ""}`}>
              <td className="px-4 py-3 font-medium text-slate-700">{MEDALS[i] ?? i + 1}</td>
              <td className="px-4 py-3 text-slate-900">
                {r.name}
                {r.userId === meId && <span className="ml-2 text-xs text-indigo-600">(you)</span>}
              </td>
              <td className="px-4 py-3 text-right text-slate-700">{r.bookings}</td>
              {showMoney && <td className="px-4 py-3 text-right text-slate-700">{pkr(r.revenue)}</td>}
              {showMoney && <td className="px-4 py-3 text-right text-slate-700">{pkr(r.commission)}</td>}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}