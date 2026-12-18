import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { getMonthlyLedger } from "@/lib/ledger-query";
import { LedgerExport } from "@/components/accounting/ledger-export";

function money(n: number) {
  return `PKR ${n.toLocaleString("en-PK", { maximumFractionDigits: 0 })}`;
}

export default async function AccountsPage({
  searchParams,
}: {
  searchParams: Promise<{ month?: string }>;
}) {
  const session = await auth();
  if (!session) redirect("/login");
  const admin = await prisma.user.findUnique({ where: { id: session.user.id } });
  if (!admin || !["SUPER_ADMIN", "AGENCY_ADMIN"].includes(admin.role)) redirect("/agent");

  const { month: monthParam } = await searchParams;
  const month = monthParam && /^\d{4}-\d{2}$/.test(monthParam) ? monthParam : new Date().toISOString().slice(0, 7);

  const [ledger, agency] = await Promise.all([
    getMonthlyLedger(admin.agencyId, month),
    admin.agencyId ? prisma.agency.findUnique({ where: { id: admin.agencyId }, select: { name: true } }) : null,
  ]);

  const t = ledger.totals;
  const tiles = [
    ["Active bookings", String(t.bookings)],
    ["Revenue", money(t.revenue)],
    ["Net cost", money(t.netCost)],
    ["Markup", money(t.markup)],
    ["Agent commission", money(t.commission)],
    ["Agency share", money(t.agencyShare)],
    ["Wallet top-ups", money(t.topups)],
    ["Refunds paid", money(t.refunded)],
    ["Expenses", money(t.expenses)],
    ["Net profit", money(t.netProfit)],
  ];

  return (
    <div>
      <h1 className="mb-1 text-2xl font-semibold tracking-tight text-slate-900">Accounts export</h1>
      <p className="mb-6 text-sm text-slate-500">
        Monthly ledger for your accountant: bookings, wallet movements and refunds in one Excel file or a printable PDF.
      </p>

      <form className="mb-5 flex flex-wrap items-end gap-3">
        <div>
          <label className="mb-1 block text-xs font-medium text-slate-500">Month</label>
          <input
            type="month"
            name="month"
            defaultValue={month}
            className="rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-sm outline-none focus:border-indigo-400 focus:bg-white"
          />
        </div>
        <button className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50">
          Show
        </button>
      </form>

      <h2 className="mb-3 text-sm font-semibold text-slate-900">{ledger.label}</h2>
      <div className="mb-5 grid grid-cols-2 gap-3 md:grid-cols-4">
        {tiles.map(([label, value]) => (
          <div key={label} className="rounded-2xl border border-slate-100 bg-white p-4 shadow-sm">
            <p className="text-xs text-slate-500">{label}</p>
            <p className="mt-1 text-lg font-semibold text-slate-900">{value}</p>
          </div>
        ))}
      </div>

      <LedgerExport ledger={ledger} month={month} agencyName={agency?.name ?? "Travel Agency"} />

      <p className="mt-4 text-xs text-slate-400">
        {ledger.bookings.length} bookings, {ledger.wallet.length} wallet entries and {ledger.refunds.length} refunds in this month.
        Cancelled bookings are listed but not counted in the totals.
      </p>
    </div>
  );
}