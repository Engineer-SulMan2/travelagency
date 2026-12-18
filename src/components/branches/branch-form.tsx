"use client";

import { useActionState, useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import { createBranch, type BranchState } from "@/lib/actions/branches";

const input =
  "w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-sm outline-none focus:border-indigo-400 focus:bg-white focus:ring-2 focus:ring-indigo-100";

export function BranchForm() {
  const router = useRouter();
  const ref = useRef<HTMLFormElement>(null);
  const [state, action, pending] = useActionState<BranchState, FormData>(createBranch, {});

  useEffect(() => {
    if (state.success) {
      ref.current?.reset();
      router.refresh();
    }
  }, [state, router]);

  return (
    <form ref={ref} action={action} className="rounded-2xl border border-slate-100 bg-white p-5 shadow-sm">
      <p className="mb-3 text-sm font-semibold text-slate-900">Add branch</p>
      <div className="grid gap-3 md:grid-cols-4">
        <input name="name" placeholder="Branch name (e.g. Lahore Office)" className={input} />
        <input name="city" placeholder="City" className={input} />
        <input name="phone" placeholder="Phone" className={input} />
        <button disabled={pending} className="rounded-xl bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700 disabled:opacity-50">
          {pending ? "Saving..." : "Add branch"}
        </button>
      </div>
      {state.error && <p className="mt-2 text-sm text-red-600">{state.error}</p>}
    </form>
  );
}