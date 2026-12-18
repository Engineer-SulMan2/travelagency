import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { getLeaderboard } from "@/lib/ledger-query";
import { LeaderboardTable } from "@/components/accounting/leaderboard-table";

export default async function LeaderboardPage({
  searchParams,
}: {
  searchParams: Promise<{ month?: string }>;
}) {
  const session = await auth();
  if (!session) redirect("/login");
  const user = await prisma.user.findUnique({ where: { id: session.user.id } });
  if (!user || !["SUPER_ADMIN", "AGENCY_ADMIN"].includes(user.role)) redirect("/agent");

  const { month: monthParam } = await searchParams;
  const month = monthParam && /^\d{4}-\d{2}$/.test(monthParam) ? monthParam : new Date().toISOString().slice(0, 7);
  const { label, rows } = await getLeaderboard(user.agencyId, month);

  return (
    <div>
      <h1 className="mb-1 text-2xl font-semibold tracking-tight text-slate-900">Leaderboard</h1>
      <p className="mb-6 text-sm text-slate-500">Top sub-agents of your agency this month, ranked by revenue.</p>

      <form className="mb-5 flex items-end gap-3">
        <input
          type="month"
          name="month"
          defaultValue={month}
          className="rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-sm outline-none focus:border-indigo-400 focus:bg-white"
        />
        <button className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50">Show</button>
      </form>

      <h2 className="mb-3 text-sm font-semibold text-slate-900">{label}</h2>
      <LeaderboardTable rows={rows} showMoney={true} meId={user.id} />
    </div>
  );
}