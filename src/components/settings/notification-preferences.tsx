"use client";

import { useEffect, useState } from "react";
import {
  getNotificationPreferences,
  saveNotificationPreferences,
} from "@/lib/actions/notification-preferences";
import { MUTABLE_TYPES } from "@/lib/notification-types";

export function NotificationPreferences() {
  const [muted, setMuted] = useState<Set<string> | null>(null);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    getNotificationPreferences().then((m) => setMuted(new Set(m)));
  }, []);

  function toggle(type: string) {
    setSaved(false);
    setMuted((prev) => {
      const next = new Set(prev);
      if (next.has(type)) next.delete(type);
      else next.add(type);
      return next;
    });
  }

  async function save() {
    if (!muted) return;
    setSaving(true);
    await saveNotificationPreferences([...muted]);
    setSaving(false);
    setSaved(true);
  }

  return (
    <div className="rounded-2xl border border-slate-100 bg-white p-6 shadow-sm">
      <p className="text-sm font-semibold text-slate-900">Notifications</p>
      <p className="mb-4 text-xs text-slate-500">
        Choose which alerts appear in your bell. Security alerts are always on.
      </p>

      {muted === null ? (
        <p className="text-sm text-slate-400">Loading...</p>
      ) : (
        <>
          <ul className="divide-y divide-slate-100">
            {MUTABLE_TYPES.map((t) => {
              const on = !muted.has(t.type);
              return (
                <li key={t.type} className="flex items-center justify-between gap-4 py-3">
                  <div>
                    <p className="text-sm font-medium text-slate-800">{t.label}</p>
                    <p className="text-xs text-slate-500">{t.hint}</p>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={on}
                    onClick={() => toggle(t.type)}
                    className={`relative h-6 w-11 shrink-0 rounded-full transition ${on ? "bg-indigo-600" : "bg-slate-300"}`}
                  >
                    <span
                      className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-all ${on ? "left-[22px]" : "left-0.5"}`}
                    />
                  </button>
                </li>
              );
            })}
          </ul>
          <div className="mt-4 flex items-center gap-3">
            <button
              onClick={save}
              disabled={saving}
              className="rounded-xl bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700 disabled:opacity-50"
            >
              {saving ? "Saving..." : "Save preferences"}
            </button>
            {saved && <span className="text-sm text-emerald-600">Saved</span>}
          </div>
        </>
      )}
    </div>
  );
}