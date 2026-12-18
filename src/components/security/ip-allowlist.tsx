"use client";

import { useEffect, useState } from "react";
import { Globe } from "lucide-react";
import { getIpAllowlist, saveIpAllowlist } from "@/lib/actions/ip-allowlist";

export function IpAllowlist() {
  const [text, setText] = useState("");
  const [yourIp, setYourIp] = useState("");
  const [loaded, setLoaded] = useState(false);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  useEffect(() => {
    getIpAllowlist().then((r) => {
      if (r) {
        setText(r.entries.join("\n"));
        setYourIp(r.yourIp);
      }
      setLoaded(true);
    });
  }, []);

  async function save() {
    setBusy(true);
    setMsg(null);
    const res = await saveIpAllowlist(text);
    setBusy(false);
    setMsg(res.error ? { ok: false, text: res.error } : { ok: true, text: text.trim() ? "Saved — admin access is now restricted." : "Restriction turned off." });
  }

  if (!loaded) return null;

  return (
    <div className="rounded-2xl border border-slate-100 bg-white p-6 shadow-sm">
      <div className="mb-3 flex items-center gap-2.5">
        <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-50">
          <Globe className="h-4 w-4 text-indigo-600" />
        </span>
        <p className="text-sm font-semibold text-slate-900">Restrict admin access by IP</p>
      </div>
      <p className="mb-3 text-xs text-slate-500">
        Optional. When set, Agency Admins can only sign in and use the admin area from these networks (your office
        internet). Sub-agents are not affected. Leave empty to allow any IP. One entry per line, e.g.{" "}
        <code>203.0.113.5</code> or <code>203.0.113.0/24</code>. Note: home/mobile internet often changes IP — use this only
        if your office has a fixed IP.
      </p>
      <textarea
        value={text}
        onChange={(e) => setText(e.target.value)}
        rows={3}
        placeholder="Leave empty to allow any IP"
        className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 font-mono text-sm outline-none focus:border-indigo-400 focus:bg-white focus:ring-2 focus:ring-indigo-100"
      />
      <div className="mt-2 flex flex-wrap items-center gap-2">
        {yourIp && (
          <button
            type="button"
            onClick={() => setText((t) => (t.split(/\s+/).includes(yourIp) ? t : (t.trim() ? t.trim() + "\n" : "") + yourIp))}
            className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs text-slate-600 hover:bg-slate-50"
          >
            Add my current IP ({yourIp})
          </button>
        )}
        <button
          onClick={save}
          disabled={busy}
          className="rounded-xl bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700 disabled:opacity-50"
        >
          {busy ? "Saving..." : "Save"}
        </button>
      </div>
      {msg && <p className={`mt-2 text-sm ${msg.ok ? "text-emerald-600" : "text-red-600"}`}>{msg.text}</p>}
    </div>
  );
}