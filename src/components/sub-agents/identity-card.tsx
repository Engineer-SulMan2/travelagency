"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { IdCard, Pencil, MapPin } from "lucide-react";
import { updateSubAgentIdentity } from "@/lib/actions/sub-agents";

type Props = { userId: string; cnicNumber: string; phone: string; city: string; address: string };

export function IdentityCard({ userId, cnicNumber, phone, city, address }: Props) {
  const router = useRouter();
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [form, setForm] = useState({ cnicNumber, phone, city, address });

  const fieldClass =
    "w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 outline-none transition focus:border-indigo-400 focus:bg-white focus:ring-2 focus:ring-indigo-100";
  const labelClass = "mb-1.5 block text-xs font-medium text-slate-500";
  const missing = !cnicNumber && !city && !address;

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError(null);
    const res = await updateSubAgentIdentity({ userId, ...form });
    setSaving(false);
    if (res.error) {
      setError(res.error);
      return;
    }
    setEditing(false);
    router.refresh();
  }

  return (
    <div className="rounded-2xl border border-slate-100 bg-white p-6 shadow-sm">
      <div className="mb-4 flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-50">
            <IdCard className="h-4 w-4 text-indigo-600" />
          </span>
          <p className="text-sm font-semibold text-slate-900">Identity and location</p>
        </div>
        {!editing && (
          <button
            onClick={() => setEditing(true)}
            className="flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
          >
            <Pencil className="h-3.5 w-3.5" />
            {missing ? "Add details" : "Edit"}
          </button>
        )}
      </div>

      {!editing ? (
        missing ? (
          <p className="text-sm text-slate-500">
            No CNIC number or location saved yet. Add them here, and upload the CNIC photos under Documents below.
          </p>
        ) : (
          <dl className="grid gap-3 text-sm sm:grid-cols-2">
            <div>
              <dt className="text-xs text-slate-500">CNIC number</dt>
              <dd className="font-medium text-slate-900">{cnicNumber || "Not added"}</dd>
            </div>
            <div>
              <dt className="text-xs text-slate-500">Phone</dt>
              <dd className="font-medium text-slate-900">{phone || "Not added"}</dd>
            </div>
            <div>
              <dt className="text-xs text-slate-500">City</dt>
              <dd className="font-medium text-slate-900">{city || "Not added"}</dd>
            </div>
            <div>
              <dt className="text-xs text-slate-500">Address / location</dt>
              <dd className="flex items-start gap-1.5 font-medium text-slate-900">
                <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-400" />
                {address || "Not added"}
              </dd>
            </div>
          </dl>
        )
      ) : (
        <form onSubmit={save} className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label className={labelClass}>CNIC number</label>
            <input
              className={fieldClass}
              required
              inputMode="numeric"
              maxLength={15}
              value={form.cnicNumber}
              onChange={(e) => setForm({ ...form, cnicNumber: e.target.value })}
              placeholder="42101-1234567-1"
            />
          </div>
          <div>
            <label className={labelClass}>Phone (optional)</label>
            <input className={fieldClass} value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
          </div>
          <div>
            <label className={labelClass}>City</label>
            <input className={fieldClass} required value={form.city} onChange={(e) => setForm({ ...form, city: e.target.value })} />
          </div>
          <div>
            <label className={labelClass}>Address / location</label>
            <input className={fieldClass} required value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} />
          </div>
          {error && <p className="text-sm text-red-600 sm:col-span-2">{error}</p>}
          <div className="flex gap-2 sm:col-span-2">
            <button
              type="submit"
              disabled={saving}
              className="rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-medium text-white hover:bg-indigo-700 disabled:opacity-50"
            >
              {saving ? "Saving..." : "Save"}
            </button>
            <button
              type="button"
              onClick={() => {
                setEditing(false);
                setForm({ cnicNumber, phone, city, address });
                setError(null);
              }}
              className="rounded-xl border border-slate-200 px-5 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              Cancel
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
