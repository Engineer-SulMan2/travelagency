import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { monthRange } from "@/lib/ledger-query";
import { ExpenseForm } from "@/components/expenses/expense-form";
import { DeleteExpenseButton } from "@/components/expenses/delete-expense-button";

const pkr = (n: number) => `PKR ${n.toLocaleString("en-PK", { maximumFractionDigits: 0 })}`;

export default async function ExpensesPage({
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
  const { start, end, label } = monthRange(month);

  const rows = await prisma.expense.findMany({
    where: { agencyId: admin.agencyId, spentOn: { gte: start, lt: end } },
    orderBy: { spentOn: "desc" },
  });

  const total = rows.reduce((s, r) => s + Number(r.amount), 0);
  const byCategory = new Map<string, number>();
  for (const r of rows) byCategory.set(r.category, (byCategory.get(r.category) ?? 0) + Number(r.amount));

  return (
    <div>
      <h1 className="mb-1 text-2xl font-semibold tracking-tight text-slate-900">Expenses</h1>
      <p className="mb-6 text-sm text-slate-500">
        Track office running costs. They are deducted from the agency share in the monthly accounts export.
      </p>

      <ExpenseForm />

      <form className="mb-4 mt-6 flex items-end gap-3">
        <input
          type="month"
          name="month"
          defaultValue={month}
          className="rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-sm outline-none focus:border-indigo-400 focus:bg-white"
        />
        <button className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50">Show</button>
      </form>

      <div className="mb-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-2xl border border-slate-100 bg-white p-4 shadow-sm">
          <p className="text-xs text-slate-500">{label} total</p>
          <p className="mt-1 text-lg font-semibold text-slate-900">{pkr(total)}</p>
        </div>
        {[...byCategory.entries()].map(([c, v]) => (
          <div key={c} className="rounded-2xl border border-slate-100 bg-white p-4 shadow-sm">
            <p className="text-xs text-slate-500">{c}</p>
            <p className="mt-1 text-lg font-semibold text-slate-900">{pkr(v)}</p>
          </div>
        ))}
      </div>

      {rows.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center text-sm text-slate-500">
          No expenses in {label}.
        </div>
      ) : (
        <div className="overflow-hidden rounded-2xl border border-slate-100 bg-white shadow-sm">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 text-left text-xs uppercase tracking-wide text-slate-500">
              <tr>
                <th className="px-4 py-3">Date</th>
                <th className="px-4 py-3">Category</th>
                <th className="px-4 py-3">Note</th>
                <th className="px-4 py-3 text-right">Amount</th>
                <th className="px-4 py-3"></th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id} className="border-t border-slate-100">
                  <td className="px-4 py-3 text-slate-600">{r.spentOn.toLocaleDateString("en-GB", { timeZone: "Asia/Karachi" })}</td>
                  <td className="px-4 py-3 text-slate-900">{r.category}</td>
                  <td className="px-4 py-3 text-slate-500">{r.note ?? ""}</td>
                  <td className="px-4 py-3 text-right text-slate-800">{pkr(Number(r.amount))}</td>
                  <td className="px-4 py-3 text-right"><DeleteExpenseButton id={r.id} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}