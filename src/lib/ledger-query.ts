import { prisma } from "@/lib/prisma";

// Month boundaries in Pakistan time (UTC+5), so "December" means the
// agency's December, not UTC's.
export function monthRange(month: string): { start: Date; end: Date; label: string } {
  const m = /^\d{4}-\d{2}$/.test(month) ? month : new Date().toISOString().slice(0, 7);
  const [y, mo] = m.split("-").map(Number);
  const start = new Date(Date.UTC(y, mo - 1, 1) - 5 * 60 * 60 * 1000);
  const end = new Date(Date.UTC(y, mo, 1) - 5 * 60 * 60 * 1000);
  const label = new Date(Date.UTC(y, mo - 1, 15)).toLocaleDateString("en-GB", { month: "long", year: "numeric" });
  return { start, end, label };
}

export type LedgerBooking = {
  date: string;
  ref: string;
  type: string;
  agent: string;
  agentId: string;
  status: string;
  selling: number;
  netCost: number;
  markup: number;
  commission: number;
  agencyShare: number;
};

export type LedgerWalletRow = {
  date: string;
  agent: string;
  direction: string;
  reason: string;
  amount: number;
  balanceAfter: number;
  description: string;
};

export type LedgerRefundRow = {
  date: string;
  ref: string;
  type: string;
  netCost: number;
  refunded: number;
  penaltyKept: number;
  commissionReversed: number;
  reason: string;
};

export type LedgerExpenseRow = {
  date: string;
  category: string;
  note: string;
  amount: number;
};

export type Ledger = {
  label: string;
  bookings: LedgerBooking[];
  expenses: LedgerExpenseRow[];
  wallet: LedgerWalletRow[];
  refunds: LedgerRefundRow[];
  totals: {
    bookings: number;
    revenue: number;
    netCost: number;
    markup: number;
    commission: number;
    agencyShare: number;
    topups: number;
    refunded: number;
    expenses: number;
    netProfit: number; // agency share minus expenses
  };
};

const day = (d: Date) => d.toLocaleDateString("en-CA", { timeZone: "Asia/Karachi" });

export async function getMonthlyLedger(agencyId: string | null, month: string): Promise<Ledger> {
  const { start, end, label } = monthRange(month);
  const where = { agencyId, createdAt: { gte: start, lt: end } };
  const commissionSel = { select: { commissionAmount: true, agencyShare: true, markupAmount: true } };
  const userSel = { select: { name: true } };

  const [flights, hotels, packages, visas, refunds, expenseRecords] = await Promise.all([
    prisma.booking.findMany({ where, include: { user: userSel, commission: commissionSel, _count: { select: { passengers: true } } } }),
    prisma.hotelBooking.findMany({ where, include: { user: userSel, commission: commissionSel } }),
    prisma.packageBooking.findMany({ where, include: { user: userSel, commission: commissionSel } }),
    prisma.visaBooking.findMany({ where, include: { user: userSel, commission: commissionSel } }),
    prisma.refund.findMany({ where, orderBy: { createdAt: "asc" } }),
    prisma.expense.findMany({ where: { agencyId, spentOn: { gte: start, lt: end } }, orderBy: { spentOn: "asc" } }),
  ]);

  type Row = {
    createdAt: Date; userId: string; bookingRef: string; status: string; totalAmount: unknown; netFare: unknown;
    user: { name: string }; commission: { commissionAmount: unknown; agencyShare: unknown; markupAmount: unknown } | null;
  };
  const toRow = (b: Row, type: string, qty: number): LedgerBooking => ({
    date: day(b.createdAt),
    ref: b.bookingRef,
    type,
    agent: b.user.name,
    agentId: b.userId,
    status: b.status,
    selling: Number(b.totalAmount),
    netCost: Number(b.netFare) * qty,
    markup: b.commission ? Number(b.commission.markupAmount) : 0,
    commission: b.commission ? Number(b.commission.commissionAmount) : 0,
    agencyShare: b.commission ? Number(b.commission.agencyShare) : 0,
  });

  const bookings: LedgerBooking[] = [
    ...flights.map((b) => toRow(b as unknown as Row, "Flight", b._count.passengers)),
    ...hotels.map((b) => toRow(b as unknown as Row, "Hotel", b.nights * b.rooms)),
    ...packages.map((b) => toRow(b as unknown as Row, "Package", b.travelers)),
    ...visas.map((b) => toRow(b as unknown as Row, "Visa", b.applicants)),
  ].sort((a, b) => a.date.localeCompare(b.date));

  // Wallet rows: every transaction by the agency's users in the month.
  const users = agencyId
    ? await prisma.user.findMany({ where: { agencyId }, select: { id: true, name: true } })
    : [];
  const names = new Map<string, string>(users.map((u: { id: string; name: string }) => [u.id, u.name] as [string, string]));
  const txs = users.length
    ? await prisma.walletTransaction.findMany({
        where: { userId: { in: users.map((u: { id: string }) => u.id) }, createdAt: { gte: start, lt: end } },
        orderBy: { createdAt: "asc" },
      })
    : [];
  const wallet: LedgerWalletRow[] = txs.map((t) => ({
    date: day(t.createdAt),
    agent: names.get(t.userId) ?? "",
    direction: t.type,
    reason: t.reason,
    amount: Number(t.amount),
    balanceAfter: Number(t.balanceAfter),
    description: t.description ?? "",
  }));

  const refundRows: LedgerRefundRow[] = refunds.map((r) => ({
    date: day(r.createdAt),
    ref: r.bookingRef,
    type: r.productType,
    netCost: Number(r.netCost),
    refunded: Number(r.refundAmount),
    penaltyKept: Number(r.retainedAmount),
    commissionReversed: Number(r.commissionReversed),
    reason: r.reason ?? "",
  }));

  const expenseRows: LedgerExpenseRow[] = expenseRecords.map((e) => ({
    date: day(e.spentOn),
    category: e.category,
    note: e.note ?? "",
    amount: Number(e.amount),
  }));

  const live = bookings.filter((b) => b.status !== "CANCELLED");
  const sum = (arr: number[]) => arr.reduce((a, b) => a + b, 0);

  return {
    label,
    bookings,
    wallet,
    refunds: refundRows,
    expenses: expenseRows,
    totals: {
      bookings: live.length,
      revenue: sum(live.map((b) => b.selling)),
      netCost: sum(live.map((b) => b.netCost)),
      markup: sum(live.map((b) => b.markup)),
      commission: sum(live.map((b) => b.commission)),
      agencyShare: sum(live.map((b) => b.agencyShare)),
      topups: sum(wallet.filter((w) => w.reason === "TOPUP").map((w) => w.amount)),
      refunded: sum(refundRows.map((r) => r.refunded)),
      expenses: sum(expenseRows.map((e) => e.amount)),
      netProfit: sum(live.map((b) => b.agencyShare)) - sum(expenseRows.map((e) => e.amount)),
    },
  };
}

export type LeaderboardRow = {
  userId: string;
  name: string;
  bookings: number;
  revenue: number;
  commission: number;
};

export async function getLeaderboard(agencyId: string | null, month: string): Promise<{ label: string; rows: LeaderboardRow[] }> {
  const ledger = await getMonthlyLedger(agencyId, month);
  // Rebuild per-agent totals from the same booking rows (cancelled ones excluded).
  const users = agencyId
    ? await prisma.user.findMany({ where: { agencyId }, select: { id: true, name: true, role: true } })
    : [];
  const byId = new Map<string, LeaderboardRow>();
  for (const u of users as { id: string; name: string; role: string }[]) {
    if (u.role === "SUB_AGENT") byId.set(u.id, { userId: u.id, name: u.name, bookings: 0, revenue: 0, commission: 0 });
  }
  for (const b of ledger.bookings) {
    if (b.status === "CANCELLED") continue;
    const row = byId.get(b.agentId);
    if (!row) continue;
    row.bookings += 1;
    row.revenue += b.selling;
    row.commission += b.commission;
  }
  const rows = [...byId.values()].sort((a, b) => b.revenue - a.revenue || b.bookings - a.bookings);
  return { label: ledger.label, rows };
}