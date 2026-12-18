"use client";

import * as XLSX from "xlsx";
import { FileSpreadsheet, Printer } from "lucide-react";
import type { Ledger } from "@/lib/ledger-query";

function sheet(headers: string[], rows: (string | number)[][]) {
  const ws = XLSX.utils.aoa_to_sheet([headers, ...rows]);
  ws["!cols"] = headers.map((h, i) => ({
    wch: Math.min(Math.max(rows.reduce((m, r) => Math.max(m, String(r[i] ?? "").length), h.length) + 2, 10), 45),
  }));
  return ws;
}

const esc = (v: string | number) =>
  String(v).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const money = (n: number) => n.toLocaleString("en-PK", { maximumFractionDigits: 0 });

export function LedgerExport({ ledger, month, agencyName }: { ledger: Ledger; month: string; agencyName: string }) {
  function downloadExcel() {
    const wb = XLSX.utils.book_new();

    const t = ledger.totals;
    XLSX.utils.book_append_sheet(
      wb,
      sheet(
        ["Item", "Amount (PKR)"],
        [
          ["Bookings (active)", t.bookings],
          ["Revenue (selling)", t.revenue],
          ["Net cost", t.netCost],
          ["Markup", t.markup],
          ["Agent commission", t.commission],
          ["Agency share", t.agencyShare],
          ["Wallet top-ups", t.topups],
          ["Refunds paid to wallets", t.refunded],
          ["Expenses", t.expenses],
          ["Net profit (agency share - expenses)", t.netProfit],
        ]
      ),
      "Summary"
    );
    XLSX.utils.book_append_sheet(
      wb,
      sheet(
        ["Date", "Ref", "Type", "Agent", "Status", "Selling", "Net cost", "Markup", "Commission", "Agency share"],
        ledger.bookings.map((b) => [b.date, b.ref, b.type, b.agent, b.status, b.selling, b.netCost, b.markup, b.commission, b.agencyShare])
      ),
      "Bookings"
    );
    XLSX.utils.book_append_sheet(
      wb,
      sheet(
        ["Date", "Agent", "Direction", "Reason", "Amount", "Balance after", "Description"],
        ledger.wallet.map((w) => [w.date, w.agent, w.direction, w.reason, w.amount, w.balanceAfter, w.description])
      ),
      "Wallet"
    );
    XLSX.utils.book_append_sheet(
      wb,
      sheet(
        ["Date", "Ref", "Type", "Net cost", "Refunded", "Penalty kept", "Commission reversed", "Reason"],
        ledger.refunds.map((r) => [r.date, r.ref, r.type, r.netCost, r.refunded, r.penaltyKept, r.commissionReversed, r.reason])
      ),
      "Refunds"
    );
    XLSX.utils.book_append_sheet(
      wb,
      sheet(
        ["Date", "Category", "Note", "Amount"],
        ledger.expenses.map((e) => [e.date, e.category, e.note, e.amount])
      ),
      "Expenses"
    );
    XLSX.writeFile(wb, `accounts-${month}.xlsx`);
  }

  // A clean printable page in its own window, so the dashboard sidebar
  // never ends up in the PDF. Use "Save as PDF" in the print dialog.
  function printPdf() {
    const t = ledger.totals;
    const rows = ledger.bookings
      .map(
        (b) =>
          `<tr><td>${esc(b.date)}</td><td>${esc(b.ref)}</td><td>${esc(b.type)}</td><td>${esc(b.agent)}</td><td>${esc(b.status)}</td><td class="n">${money(b.selling)}</td><td class="n">${money(b.netCost)}</td><td class="n">${money(b.commission)}</td><td class="n">${money(b.agencyShare)}</td></tr>`
      )
      .join("");
    const html = `<!doctype html><html><head><title>Accounts ${esc(ledger.label)}</title>
<style>
body{font-family:Arial,sans-serif;color:#0f172a;margin:32px}
h1{font-size:20px;margin:0}h2{font-size:14px;margin:24px 0 8px}
p{color:#64748b;font-size:12px;margin:2px 0 16px}
table{border-collapse:collapse;width:100%;font-size:11px}
th,td{border-bottom:1px solid #e2e8f0;padding:5px 6px;text-align:left}
th{background:#f1f5f9}.n{text-align:right}
.sum td{font-size:13px;padding:6px}
</style></head><body>
<h1>${esc(agencyName)} — Accounts, ${esc(ledger.label)}</h1>
<p>Generated ${new Date().toLocaleString("en-GB")}</p>
<table class="sum">
<tr><td>Active bookings</td><td class="n">${t.bookings}</td></tr>
<tr><td>Revenue</td><td class="n">PKR ${money(t.revenue)}</td></tr>
<tr><td>Net cost</td><td class="n">PKR ${money(t.netCost)}</td></tr>
<tr><td>Markup</td><td class="n">PKR ${money(t.markup)}</td></tr>
<tr><td>Agent commission</td><td class="n">PKR ${money(t.commission)}</td></tr>
<tr><td>Agency share</td><td class="n">PKR ${money(t.agencyShare)}</td></tr>
<tr><td>Wallet top-ups</td><td class="n">PKR ${money(t.topups)}</td></tr>
<tr><td>Refunds paid</td><td class="n">PKR ${money(t.refunded)}</td></tr>
<tr><td>Expenses</td><td class="n">PKR ${money(t.expenses)}</td></tr>
<tr><td><b>Net profit</b></td><td class="n"><b>PKR ${money(t.netProfit)}</b></td></tr>
</table>
<h2>Bookings</h2>
<table><tr><th>Date</th><th>Ref</th><th>Type</th><th>Agent</th><th>Status</th><th class="n">Selling</th><th class="n">Net</th><th class="n">Commission</th><th class="n">Agency</th></tr>${rows}</table>
</body></html>`;
    const w = window.open("", "_blank");
    if (!w) return;
    w.document.write(html);
    w.document.close();
    w.focus();
    setTimeout(() => w.print(), 300);
  }

  return (
    <div className="flex flex-wrap gap-2">
      <button
        onClick={downloadExcel}
        className="flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-700"
      >
        <FileSpreadsheet className="h-4 w-4" /> Download Excel
      </button>
      <button
        onClick={printPdf}
        className="flex items-center gap-1.5 rounded-xl border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
      >
        <Printer className="h-4 w-4" /> Print / Save as PDF
      </button>
    </div>
  );
}