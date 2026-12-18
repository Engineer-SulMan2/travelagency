"use client";

import { useEffect, useState } from "react";
import { Laptop, LogOut } from "lucide-react";
import { getMySessions, revokeMySession, revokeOtherSessions } from "@/lib/actions/security";

function describeDevice(ua: string | null) {
  if (!ua) return "Unknown device";
  const browser = ua.includes("Edg/") ? "Edge" : ua.includes("Chrome/") ? "Chrome" : ua.includes("Firefox/") ? "Firefox" : ua.includes("Safari/") ? "Safari" : "Browser";
  const os = ua.includes("Windows") ? "Windows" : ua.includes("Mac OS") ? "macOS" : ua.includes("Android") ? "Android" : ua.includes("iPhone") || ua.includes("iPad") ? "iOS" : "Unknown OS";
  return `${browser} on ${os}`;
}

function timeAgo(iso: string) {
  const mins = Math.floor((Date.now() - new Date(iso).getTime()) / 60000);
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins}m ago`;
  const h = Math.floor(mins / 60);
  return h < 24 ? `${h}h ago` : `${Math.floor(h / 24)}d ago`;
}

type Row = { id: string; userAgent: string | null; ip: string | null; createdAt: string; lastSeenAt: string };

export function ActiveSessions() {
  const [rows, setRows] = useState<Row[]>([]);
  const [current, setCurrent] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState<string | null>(null);

  async function load() {
    const res = await getMySessions();
    setRows(res.sessions);
    setCurrent(res.currentSid);
    setLoading(false);
  }
  useEffect(() => {
    load();
  }, []);

  async function revoke(id: string) {
    setBusy(id);
    await revokeMySession(id);
    await load();
    setBusy(null);
  }

  async function revokeOthers() {
    if (!confirm("Sign out of every other device? This device stays signed in.")) return;
    setBusy("all");
    await revokeOtherSessions();
    await load();
    setBusy(null);
  }

  const others = rows.filter((r) => r.id !== current).length;

  return (
    <div className="rounded-2xl border border-slate-100 bg-white p-6 shadow-sm">
      <div className="mb-4 flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-50">
            <Laptop className="h-4 w-4 text-indigo-600" />
          </span>
          <p className="text-sm font-semibold text-slate-900">Active sessions</p>
        </div>
        {others > 0 && (
          <button
            onClick={revokeOthers}
            disabled={busy === "all"}
            className="flex items-center gap-1 rounded-lg border border-red-200 px-3 py-1.5 text-xs font-medium text-red-600 hover:bg-red-50 disabled:opacity-40"
          >
            <LogOut className="h-3.5 w-3.5" /> Sign out all other devices
          </button>
        )}
      </div>
      <p className="mb-4 text-xs text-slate-500">
        Every browser currently signed in to your account. A revoked session is signed out within about a minute.
      </p>

      {loading ? (
        <p className="py-6 text-center text-sm text-slate-400">Loading...</p>
      ) : rows.length === 0 ? (
        <p className="py-6 text-center text-sm text-slate-400">
          No tracked sessions yet. Sessions started from now on appear here.
        </p>
      ) : (
        <div className="space-y-2">
          {rows.map((r) => (
            <div key={r.id} className="flex items-center justify-between rounded-xl border border-slate-100 px-4 py-3">
              <div>
                <p className="text-sm font-medium text-slate-900">
                  {describeDevice(r.userAgent)}
                  {r.id === current && (
                    <span className="ml-2 rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-medium text-emerald-600">This device</span>
                  )}
                </p>
                <p className="text-xs text-slate-400">
                  {r.ip ? `${r.ip} · ` : ""}Active {timeAgo(r.lastSeenAt)} · signed in {timeAgo(r.createdAt)}
                </p>
              </div>
              {r.id !== current && (
                <button
                  onClick={() => revoke(r.id)}
                  disabled={busy === r.id}
                  className="rounded-lg border border-red-200 px-3 py-1.5 text-xs font-medium text-red-600 hover:bg-red-50 disabled:opacity-40"
                >
                  {busy === r.id ? "Signing out..." : "Sign out"}
                </button>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}