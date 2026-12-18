import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { History } from "lucide-react";
import Link from "next/link";
import { buildActivityWhere } from "@/lib/activity-query";

const ACTION_LABELS: Record<string, string> = {
  SUB_AGENT_CREATED: "Sub-agent created",
  SUB_AGENT_MARKUP_UPDATED: "Rate updated",
  SUB_AGENT_STATUS_CHANGED: "Status changed",
  AGENCY_MARKUP_UPDATED: "Agency markup updated",
  WALLET_ADJUSTED: "Wallet adjusted",
  BOOKING_CANCELLED: "Booking cancelled",
  BOOKING_AMENDED: "Booking amended",
  BOOKING_APPROVED: "Booking approved",
  BOOKING_REJECTED: "Booking rejected",
  PAYOUT_BATCH_CREATED: "Payout batch created",
  PACKAGE_CREATED: "Package created",
  PACKAGE_STATUS_CHANGED: "Package status changed",
  PASSWORD_CHANGED: "Password changed",
  SECURITY_SETTINGS_CHANGED: "Security settings",
  EXPENSE_ADDED: "Expense added",
  BRANCH_CREATED: "Branch created",
};

const ACTION_STYLES: Record<string, string> = {
  SUB_AGENT_CREATED: "bg-indigo-50 text-indigo-700",
  SUB_AGENT_MARKUP_UPDATED: "bg-amber-50 text-amber-700",
  SUB_AGENT_STATUS_CHANGED: "bg-rose-50 text-rose-700",
  AGENCY_MARKUP_UPDATED: "bg-amber-50 text-amber-700",
  WALLET_ADJUSTED: "bg-emerald-50 text-emerald-700",
  BOOKING_CANCELLED: "bg-red-50 text-red-700",
  BOOKING_AMENDED: "bg-indigo-50 text-indigo-700",
  BOOKING_APPROVED: "bg-emerald-50 text-emerald-700",
  BOOKING_REJECTED: "bg-red-50 text-red-700",
  PAYOUT_BATCH_CREATED: "bg-violet-50 text-violet-700",
  PACKAGE_CREATED: "bg-sky-50 text-sky-700",
  PACKAGE_STATUS_CHANGED: "bg-sky-50 text-sky-700",
};

function formatDateTime(d: Date) {
  return d.toLocaleString("en-PK", { day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });
}

const PAGE_SIZE = 50;

export default async function ActivityLogPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; action?: string; from?: string; to?: string; page?: string }>;
}) {
  const session = await auth();
  if (!session) redirect("/login");

  const admin = await prisma.user.findUnique({ where: { id: session.user.id } });
  if (!admin) redirect("/login");

  const sp = await searchParams;
  const page = Math.max(1, Number(sp.page) || 1);
  const where = buildActivityWhere(admin.agencyId, sp);

  const [logs, total] = await Promise.all([
    prisma.activityLog.findMany({
      where,
      orderBy: { createdAt: "desc" },
      take: PAGE_SIZE,
      skip: (page - 1) * PAGE_SIZE,
      include: { actor: { select: { name: true } } },
    }),
    prisma.activityLog.count({ where }),
  ]);

  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const qs = (p: number) => {
    const u = new URLSearchParams();
    for (const k of ["q", "action", "from", "to"] as const) if (sp[k]) u.set(k, sp[k]!);
    if (p > 1) u.set("page", String(p));
    const s = u.toString();
    return s ? `?${s}` : "";
  };
  const exportQs = (() => {
    const u = new URLSearchParams();
    for (const k of ["q", "action", "from", "to"] as const) if (sp[k]) u.set(k, sp[k]!);
    return u.toString();
  })();

  const inputCls =
    "rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm outline-none focus:border-indigo-400 focus:bg-white";

  return (
    <div>
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="mb-1 text-2xl font-semibold tracking-tight text-slate-900">Activity Log</h1>
          <p className="text-sm text-slate-500">
            Audit trail of sub-agent, wallet, security and booking changes across your agency. {total} entr{total === 1 ? "y" : "ies"}.
          </p>
        </div>
        <a
          href={`/api/activity/export${exportQs ? `?${exportQs}` : ""}`}
          className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
        >
          Export CSV (all matches)
        </a>
      </div>

      <form className="mb-4 flex flex-wrap items-end gap-2">
        <input name="q" defaultValue={sp.q ?? ""} placeholder="Search text, person or IP" className={`${inputCls} w-56`} />
        <select name="action" defaultValue={sp.action ?? ""} className={inputCls}>
          <option value="">All actions</option>
          {Object.entries(ACTION_LABELS).map(([k, v]) => (
            <option key={k} value={k}>{v}</option>
          ))}
        </select>
        <input type="date" name="from" defaultValue={sp.from ?? ""} className={inputCls} />
        <input type="date" name="to" defaultValue={sp.to ?? ""} className={inputCls} />
        <button className="rounded-xl bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700">Filter</button>
        {(sp.q || sp.action || sp.from || sp.to) && (
          <Link href="/admin/activity" className="px-2 py-2 text-sm text-slate-500 hover:text-slate-800">Clear</Link>
        )}
      </form>

      {logs.length === 0 ? (
        <div className="flex flex-col items-center rounded-2xl border border-dashed border-slate-300 bg-white p-12 text-center">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-indigo-50">
            <History className="h-6 w-6 text-indigo-600" />
          </div>
          <p className="mt-4 text-sm text-slate-500">No matching activity.</p>
        </div>
      ) : (
        <div className="rounded-2xl border border-slate-100 bg-white p-5 shadow-sm">
          <div className="space-y-1">
            {logs.map((log) => (
              <div key={log.id} className="flex items-start gap-3 rounded-xl px-2 py-3 transition hover:bg-slate-50">
                <span
                  className={`mt-0.5 shrink-0 rounded-full px-2.5 py-0.5 text-xs font-medium ${ACTION_STYLES[log.action] ?? "bg-slate-100 text-slate-600"}`}
                >
                  {ACTION_LABELS[log.action] ?? log.action}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="text-sm text-slate-900">{log.description}</p>
                  <p className="mt-0.5 text-xs text-slate-400">
                    {formatDateTime(log.createdAt)} · {log.actor.name}
                    {log.ip ? ` · ${log.ip}` : ""}
                  </p>
                  {log.details != null && (
                    <details className="mt-1">
                      <summary className="cursor-pointer text-xs text-indigo-600">Details</summary>
                      <pre className="mt-1 overflow-x-auto rounded-lg bg-slate-50 p-2 text-[11px] text-slate-600">
                        {JSON.stringify(log.details, null, 2)}
                      </pre>
                    </details>
                  )}
                </div>
              </div>
            ))}
          </div>

          {pages > 1 && (
            <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-4 text-sm">
              {page > 1 ? (
                <Link href={`/admin/activity${qs(page - 1)}`} className="text-indigo-600 hover:text-indigo-800">← Newer</Link>
              ) : <span />}
              <span className="text-slate-400">Page {page} of {pages}</span>
              {page < pages ? (
                <Link href={`/admin/activity${qs(page + 1)}`} className="text-indigo-600 hover:text-indigo-800">Older →</Link>
              ) : <span />}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
