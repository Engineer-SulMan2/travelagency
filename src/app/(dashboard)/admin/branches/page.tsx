import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { getMonthlyLedger, monthRange } from "@/lib/ledger-query";
import { BranchForm } from "@/components/branches/branch-form";
import { BranchActions, UserBranchSelect } from "@/components/branches/branch-controls";

const pkr = (n: number) => `PKR ${n.toLocaleString("en-PK", { maximumFractionDigits: 0 })}`;

export default async function BranchesPage({
  searchParams,
}: {
  searchParams: Promise<{ month?: string }>;
}) {
  const session = await auth();
  if (!session) redirect("/login");
  const admin = await prisma.user.findUnique({ where: { id: session.user.id } });
  if (!admin || !["SUPER_ADMIN", "AGENCY_ADMIN"].includes(admin.role)) redirect("/agent");
  if (!admin.agencyId) redirect("/admin");

  const { month: monthParam } = await searchParams;
  const month = monthParam && /^\d{4}-\d{2}$/.test(monthParam) ? monthParam : new Date().toISOString().slice(0, 7);
  const { label } = monthRange(month);

  const [branches, users, ledger] = await Promise.all([
    prisma.branch.findMany({ where: { agencyId: admin.agencyId }, orderBy: { createdAt: "asc" } }),
    prisma.user.findMany({
      where: { agencyId: admin.agencyId, status: "ACTIVE" },
      select: { id: true, name: true, role: true, branchId: true },
      orderBy: { name: "asc" },
    }),
    getMonthlyLedger(admin.agencyId, month),
  ]);

  // agentId -> branchId
  const branchOf = new Map<string, string>(users.map((u): [string, string] => [u.id, u.branchId ?? ""]));

  const stats = new Map<string, { bookings: number; selling: number; agencyShare: number }>();
  for (const b of ledger.bookings) {
    if (b.status === "CANCELLED") continue;
    const key = branchOf.get(b.agentId) ?? "";
    const cur = stats.get(key) ?? { bookings: 0, selling: 0, agencyShare: 0 };
    cur.bookings += 1;
    cur.selling += b.selling;
    cur.agencyShare += b.agencyShare;
    stats.set(key, cur);
  }

  const rows = [
    ...branches.map((b) => ({ id: b.id, name: b.name, city: b.city, phone: b.phone, isActive: b.isActive })),
  ];
  const unassigned = stats.get("");

  return (
    <div>
      <h1 className="mb-1 text-2xl font-semibold tracking-tight text-slate-900">Branches</h1>
      <p className="mb-6 text-sm text-slate-500">
        Add your offices, assign agents to them, and compare each branch&apos;s monthly sales.
      </p>

      <BranchForm />

      <form className="mb-4 mt-6 flex items-end gap-3">
        <input
          type="month"
          name="month"
          defaultValue={month}
          className="rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-sm outline-none focus:border-indigo-400 focus:bg-white"
        />
        <button className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50">Show</button>
      </form>

      {rows.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center text-sm text-slate-500">
          No branches yet. Add your first one above.
        </div>
      ) : (
        <div className="mb-8 overflow-x-auto rounded-2xl border border-slate-100 bg-white shadow-sm">
          <table className="w-full min-w-[640px] text-sm">
            <thead className="bg-slate-50 text-left text-xs uppercase tracking-wide text-slate-500">
              <tr>
                <th className="px-4 py-3">Branch</th>
                <th className="px-4 py-3">Agents</th>
                <th className="px-4 py-3 text-right">Bookings ({label})</th>
                <th className="px-4 py-3 text-right">Sales</th>
                <th className="px-4 py-3 text-right">Agency share</th>
                <th className="px-4 py-3"></th>
              </tr>
            </thead>
            <tbody>
              {rows.map((b) => {
                const st = stats.get(b.id);
                return (
                  <tr key={b.id} className="border-t border-slate-100">
                    <td className="px-4 py-3">
                      <p className="font-medium text-slate-900">
                        {b.name} {!b.isActive && <span className="ml-1 rounded bg-slate-100 px-1.5 py-0.5 text-[10px] text-slate-500">inactive</span>}
                      </p>
                      <p className="text-xs text-slate-500">{[b.city, b.phone].filter(Boolean).join(" · ")}</p>
                    </td>
                    <td className="px-4 py-3 text-slate-600">{users.filter((u) => u.branchId === b.id).length}</td>
                    <td className="px-4 py-3 text-right text-slate-800">{st?.bookings ?? 0}</td>
                    <td className="px-4 py-3 text-right text-slate-800">{pkr(st?.selling ?? 0)}</td>
                    <td className="px-4 py-3 text-right text-slate-800">{pkr(st?.agencyShare ?? 0)}</td>
                    <td className="px-4 py-3 text-right"><BranchActions id={b.id} isActive={b.isActive} /></td>
                  </tr>
                );
              })}
              {unassigned && (
                <tr className="border-t border-slate-100 text-slate-500">
                  <td className="px-4 py-3">No branch</td>
                  <td className="px-4 py-3">{users.filter((u) => !u.branchId).length}</td>
                  <td className="px-4 py-3 text-right">{unassigned.bookings}</td>
                  <td className="px-4 py-3 text-right">{pkr(unassigned.selling)}</td>
                  <td className="px-4 py-3 text-right">{pkr(unassigned.agencyShare)}</td>
                  <td />
                </tr>
              )}
            </tbody>
          </table>
        </div>
      )}

      <h2 className="mb-3 text-sm font-semibold text-slate-900">Assign agents to branches</h2>
      <div className="overflow-hidden rounded-2xl border border-slate-100 bg-white shadow-sm">
        <table className="w-full text-sm">
          <tbody>
            {users.map((u) => (
              <tr key={u.id} className="border-t border-slate-100 first:border-t-0">
                <td className="px-4 py-3 text-slate-900">{u.name}</td>
                <td className="px-4 py-3 text-xs text-slate-500">{u.role.replace("_", " ").toLowerCase()}</td>
                <td className="px-4 py-3 text-right">
                  <UserBranchSelect
                    userId={u.id}
                    branchId={u.branchId ?? ""}
                    branches={branches.filter((b) => b.isActive || b.id === u.branchId).map((b) => ({ id: b.id, name: b.name }))}
                  />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}