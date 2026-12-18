"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { assignUserBranch, deleteBranch, toggleBranch } from "@/lib/actions/branches";

export function BranchActions({ id, isActive }: { id: string; isActive: boolean }) {
  const router = useRouter();
  async function toggle() {
    await toggleBranch(id);
    router.refresh();
  }
  async function remove() {
    if (!confirm("Delete this branch? Its users stay, just without a branch.")) return;
    await deleteBranch(id);
    router.refresh();
  }
  return (
    <div className="flex gap-3 text-xs">
      <button onClick={toggle} className="text-slate-600 hover:text-slate-900">{isActive ? "Deactivate" : "Activate"}</button>
      <button onClick={remove} className="text-red-500 hover:text-red-700">Delete</button>
    </div>
  );
}

export function UserBranchSelect({
  userId,
  branchId,
  branches,
}: {
  userId: string;
  branchId: string;
  branches: { id: string; name: string }[];
}) {
  const router = useRouter();
  const [value, setValue] = useState(branchId);
  const [err, setErr] = useState("");

  async function change(v: string) {
    setValue(v);
    const res = await assignUserBranch(userId, v);
    if (res.error) setErr(res.error);
    else {
      setErr("");
      router.refresh();
    }
  }

  return (
    <div>
      <select
        value={value}
        onChange={(e) => change(e.target.value)}
        className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-sm outline-none focus:border-indigo-400"
      >
        <option value="">No branch</option>
        {branches.map((b) => (
          <option key={b.id} value={b.id}>{b.name}</option>
        ))}
      </select>
      {err && <p className="text-xs text-red-600">{err}</p>}
    </div>
  );
}