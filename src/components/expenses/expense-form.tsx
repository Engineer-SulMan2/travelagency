"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { addExpense, type ExpenseState } from "@/lib/actions/expenses";
import { EXPENSE_CATEGORIES } from "@/lib/expense-categories";
import { DatePicker } from "@/components/ui/date-picker";

const input =
  "w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-sm outline-none focus:border-indigo-400 focus:bg-white focus:ring-2 focus:ring-indigo-100";

export function ExpenseForm() {
  const router = useRouter();
  const formRef = useRef<HTMLFormElement>(null);
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const [state, action, pending] = useActionState<ExpenseState, FormData>(addExpense, {});

  useEffect(() => {
    if (state.success) {
      formRef.current?.reset();
      router.refresh();
    }
  }, [state, router]);

  return (
    <form ref={formRef} action={action} className="rounded-2xl border border-slate-100 bg-white p-5 shadow-sm">
      <p className="mb-3 text-sm font-semibold text-slate-900">Add expense</p>
      <div className="grid gap-3 md:grid-cols-5">
        <select name="category" className={input} defaultValue="Rent">
          {EXPENSE_CATEGORIES.map((c) => (
            <option key={c}>{c}</option>
          ))}
        </select>
        <input name="amount" type="number" min={1} placeholder="Amount (PKR)" className={input} />
        <div>
          <DatePicker value={date} onChange={setDate} />
          <input type="hidden" name="spentOn" value={date} />
        </div>
        <input name="note" placeholder="Note (optional)" maxLength={200} className={input} />
        <button
          disabled={pending}
          className="rounded-xl bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700 disabled:opacity-50"
        >
          {pending ? "Saving..." : "Add"}
        </button>
      </div>
      {state.error && <p className="mt-2 text-sm text-red-600">{state.error}</p>}
    </form>
  );
}