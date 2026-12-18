"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { UserPlus, X, Ban, CheckCircle2, ShieldCheck, Pencil } from "lucide-react";
import { PERMISSIONS } from "@/lib/permissions";
import { usePasswordConfirm } from "@/components/security/password-confirm-modal";
import { createStaff, updateStaffAccess, setStaffStatus, type StaffRow } from "@/lib/actions/staff";
import { cn } from "@/lib/utils";

const fieldClass =
  "w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 outline-none transition focus:border-indigo-400 focus:bg-white focus:ring-2 focus:ring-indigo-100";
const labelClass = "mb-1.5 block text-xs font-medium text-slate-500";

function PermissionPicker({ value, onChange }: { value: string[]; onChange: (v: string[]) => void }) {
  function toggle(key: string) {
    onChange(value.includes(key) ? value.filter((k) => k !== key) : [...value, key]);
  }
  return (
    <div>
      <div className="mb-2 flex items-center justify-between">
        <p className={labelClass + " mb-0"}>Can use</p>
        <div className="flex gap-3 text-xs font-medium">
          <button type="button" onClick={() => onChange(PERMISSIONS.map((p) => p.key))} className="text-indigo-600 hover:text-indigo-700">
            Select all
          </button>
          <button type="button" onClick={() => onChange([])} className="text-slate-500 hover:text-slate-700">
            Clear
          </button>
        </div>
      </div>
      <div className="grid gap-2 sm:grid-cols-2">
        {PERMISSIONS.map((p) => (
          <label
            key={p.key}
            className={cn(
              "flex cursor-pointer items-start gap-2.5 rounded-xl border px-3 py-2.5 transition",
              value.includes(p.key) ? "border-indigo-200 bg-indigo-50/60" : "border-slate-100 hover:bg-slate-50"
            )}
          >
            <input
              type="checkbox"
              checked={value.includes(p.key)}
              onChange={() => toggle(p.key)}
              className="mt-0.5 h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-400"
            />
            <span>
              <span className="block text-sm font-medium text-slate-800">{p.label}</span>
              <span className="block text-xs text-slate-400">{p.description}</span>
            </span>
          </label>
        ))}
      </div>
      <p className="mt-2 text-xs text-slate-400">
        Everyone can always open their own Security page (needed to set up two-factor sign-in).
      </p>
    </div>
  );
}

function AddStaffForm({ onDone }: { onDone: () => void }) {
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [perms, setPerms] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [askPassword, passwordModal] = usePasswordConfirm();

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    const pw = await askPassword("Add this staff member");
    if (!pw) return;
    setPending(true);
    const res = await createStaff({ name, email, password, permissions: perms }, pw);
    setPending(false);
    if (res.error) {
      setError(res.error);
      return;
    }
    setOpen(false);
    setName("");
    setEmail("");
    setPassword("");
    setPerms([]);
    onDone();
  }

  if (!open) {
    return (
      <button
        onClick={() => setOpen(true)}
        className="flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-medium text-white shadow-sm shadow-indigo-200 transition hover:bg-indigo-700"
      >
        <UserPlus className="h-4 w-4" />
        Add staff member
      </button>
    );
  }

  return (
    <form onSubmit={submit} className="rounded-2xl border border-slate-100 bg-white p-6 shadow-sm">
      <div className="mb-4 flex items-center justify-between">
        <p className="text-sm font-semibold text-slate-900">New staff member</p>
        <button type="button" onClick={() => setOpen(false)} className="rounded-lg p-1 text-slate-400 hover:bg-slate-100">
          <X className="h-4 w-4" />
        </button>
      </div>
      <div className="mb-4 grid gap-3 sm:grid-cols-3">
        <div>
          <label className={labelClass}>Full name</label>
          <input required value={name} onChange={(e) => setName(e.target.value)} className={fieldClass} placeholder="Ayesha Khan" />
        </div>
        <div>
          <label className={labelClass}>Email</label>
          <input required type="email" value={email} onChange={(e) => setEmail(e.target.value)} className={fieldClass} placeholder="ayesha@agency.com" />
        </div>
        <div>
          <label className={labelClass}>Temporary password</label>
          <input required type="text" minLength={8} value={password} onChange={(e) => setPassword(e.target.value)} className={fieldClass} placeholder="Min 8 characters" />
        </div>
      </div>
      <PermissionPicker value={perms} onChange={setPerms} />
      <p className="mt-3 text-xs text-slate-400">
        Tell them the temporary password in person. At first sign-in they will be asked to set up an authenticator app.
      </p>
      {error && <p className="mt-3 text-sm text-red-600">{error}</p>}
      <button
        type="submit"
        disabled={pending}
        className="mt-4 rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-medium text-white transition hover:bg-indigo-700 disabled:opacity-50"
      >
        {pending ? "Creating..." : "Create staff account"}
      </button>
      {passwordModal}
    </form>
  );
}

function StaffRowCard({ member, onChanged }: { member: StaffRow; onChanged: () => void }) {
  const [editing, setEditing] = useState(false);
  const [full, setFull] = useState(!member.restricted);
  const [perms, setPerms] = useState<string[]>(member.permissions);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [askPassword, passwordModal] = usePasswordConfirm();

  async function saveAccess() {
    setError(null);
    const pw = await askPassword(`Change ${member.name}'s access`);
    if (!pw) return;
    setBusy(true);
    const res = await updateStaffAccess(member.id, !full, perms, pw);
    setBusy(false);
    if (res.error) {
      setError(res.error);
      return;
    }
    setEditing(false);
    onChanged();
  }

  async function toggleStatus() {
    setError(null);
    const suspending = member.status === "ACTIVE";
    if (suspending && !confirm(`Suspend ${member.name}? They will be signed out immediately.`)) return;
    const pw = await askPassword(suspending ? `Suspend ${member.name}` : `Re-activate ${member.name}`);
    if (!pw) return;
    setBusy(true);
    const res = await setStaffStatus(member.id, !suspending, pw);
    setBusy(false);
    if (res.error) {
      setError(res.error);
      return;
    }
    onChanged();
  }

  const labels = PERMISSIONS.filter((p) => member.permissions.includes(p.key)).map((p) => p.label);

  return (
    <div className="rounded-2xl border border-slate-100 bg-white p-5 shadow-sm">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="flex items-center gap-2 text-sm font-semibold text-slate-900">
            {member.name}
            {member.isSelf && <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-500">You</span>}
            {member.status !== "ACTIVE" && (
              <span className="rounded-full bg-rose-50 px-2 py-0.5 text-xs font-medium text-rose-700">
                {member.status === "SUSPENDED" ? "Suspended" : "Pending"}
              </span>
            )}
          </p>
          <p className="text-xs text-slate-400">{member.email}</p>
          <p className="mt-1.5 flex flex-wrap items-center gap-1.5 text-xs">
            <span
              className={cn(
                "rounded-full px-2 py-0.5 font-medium",
                member.restricted ? "bg-amber-50 text-amber-700" : "bg-emerald-50 text-emerald-700"
              )}
            >
              {member.restricted ? "Limited access" : "Full access"}
            </span>
            <span className={cn("flex items-center gap-1 rounded-full px-2 py-0.5 font-medium", member.totpEnabled ? "bg-indigo-50 text-indigo-700" : "bg-slate-100 text-slate-500")}>
              <ShieldCheck className="h-3 w-3" /> {member.totpEnabled ? "2FA on" : "2FA not set up yet"}
            </span>
          </p>
          {member.restricted && (
            <p className="mt-2 text-xs text-slate-500">{labels.length ? labels.join(" · ") : "No areas selected"}</p>
          )}
        </div>
        {!member.isSelf && (
          <div className="flex gap-2">
            <button
              onClick={() => setEditing((v) => !v)}
              className="flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-600 transition hover:bg-slate-50"
            >
              <Pencil className="h-3.5 w-3.5" /> Edit access
            </button>
            <button
              onClick={toggleStatus}
              disabled={busy}
              className={cn(
                "flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition disabled:opacity-40",
                member.status === "ACTIVE" ? "border-red-200 text-red-600 hover:bg-red-50" : "border-emerald-200 text-emerald-700 hover:bg-emerald-50"
              )}
            >
              {member.status === "ACTIVE" ? <Ban className="h-3.5 w-3.5" /> : <CheckCircle2 className="h-3.5 w-3.5" />}
              {member.status === "ACTIVE" ? "Suspend" : "Re-activate"}
            </button>
          </div>
        )}
      </div>

      {editing && (
        <div className="mt-4 space-y-4 border-t border-slate-100 pt-4">
          <div className="flex gap-4 text-sm">
            <label className="flex items-center gap-2">
              <input type="radio" checked={!full} onChange={() => setFull(false)} /> Limited access
            </label>
            <label className="flex items-center gap-2">
              <input type="radio" checked={full} onChange={() => setFull(true)} /> Full admin (everything)
            </label>
          </div>
          {!full && <PermissionPicker value={perms} onChange={setPerms} />}
          <p className="text-xs text-slate-400">Saving signs them out so the new access applies on their next sign-in.</p>
          <div className="flex gap-2">
            <button
              onClick={saveAccess}
              disabled={busy}
              className="rounded-xl bg-indigo-600 px-5 py-2 text-sm font-medium text-white transition hover:bg-indigo-700 disabled:opacity-50"
            >
              {busy ? "Saving..." : "Save access"}
            </button>
            <button onClick={() => setEditing(false)} className="rounded-xl border border-slate-200 px-5 py-2 text-sm font-medium text-slate-600 hover:bg-slate-50">
              Cancel
            </button>
          </div>
        </div>
      )}
      {error && <p className="mt-3 text-sm text-red-600">{error}</p>}
      {passwordModal}
    </div>
  );
}

export function StaffManager({ staff }: { staff: StaffRow[] }) {
  const router = useRouter();
  const refresh = () => router.refresh();

  return (
    <div className="space-y-4">
      <AddStaffForm onDone={refresh} />
      <div className="space-y-3">
        {staff.map((m) => (
          <StaffRowCard key={m.id} member={m} onChanged={refresh} />
        ))}
      </div>
    </div>
  );
}
