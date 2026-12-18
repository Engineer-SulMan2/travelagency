"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Keyboard, X } from "lucide-react";

// Press "g" then a letter to jump somewhere, "/" to search, "?" for help.
export function KeyboardShortcuts({ base, isAdmin }: { base: string; isAdmin: boolean }) {
  const router = useRouter();
  const [help, setHelp] = useState(false);
  const waitingForSecond = useRef<number | null>(null);

  const targets: Record<string, { label: string; path: string }> = {
    d: { label: "Dashboard", path: base },
    b: { label: "Bookings", path: `${base}/bookings` },
    f: { label: "Flights", path: `${base}/flights` },
    h: { label: "Hotels", path: `${base}/hotels` },
    w: { label: "Wallet", path: `${base}/wallet` },
    c: { label: "Customers", path: `${base}/customers` },
    r: isAdmin ? { label: "Reports", path: "/admin/reports" } : { label: "My summary", path: "/agent/summary" },
    a: { label: "Price alerts", path: `${base}/alerts` },
  };

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.ctrlKey || e.metaKey || e.altKey) return;

      const el = e.target as HTMLElement | null;
      const typing =
        !!el && (el.tagName === "INPUT" || el.tagName === "TEXTAREA" || el.tagName === "SELECT" || el.isContentEditable);
      if (typing) return;

      if (e.key === "Escape") return setHelp(false);

      if (e.key === "?") {
        e.preventDefault();
        return setHelp((h) => !h);
      }

      if (e.key === "/") {
        const box = document.querySelector<HTMLInputElement>("[data-global-search]");
        if (box) {
          e.preventDefault();
          box.focus();
        }
        return;
      }

      if (waitingForSecond.current !== null) {
        window.clearTimeout(waitingForSecond.current);
        waitingForSecond.current = null;
        const t = targets[e.key.toLowerCase()];
        if (t) {
          e.preventDefault();
          router.push(t.path);
        }
        return;
      }

      if (e.key.toLowerCase() === "g") {
        waitingForSecond.current = window.setTimeout(() => {
          waitingForSecond.current = null;
        }, 1200);
      }
    }

    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [base, isAdmin]);

  if (!help) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4" onClick={() => setHelp(false)}>
      <div className="w-full max-w-sm rounded-2xl bg-white p-6 shadow-xl" onClick={(e) => e.stopPropagation()}>
        <div className="mb-4 flex items-center justify-between">
          <h3 className="flex items-center gap-2 text-lg font-semibold text-slate-900">
            <Keyboard className="h-5 w-5 text-indigo-600" /> Keyboard shortcuts
          </h3>
          <button onClick={() => setHelp(false)} className="rounded-lg p-1 text-slate-400 hover:bg-slate-100">
            <X className="h-5 w-5" />
          </button>
        </div>
        <ul className="space-y-2 text-sm">
          <li className="flex justify-between"><span className="text-slate-600">Search</span><kbd className="rounded bg-slate-100 px-2 py-0.5 text-xs">/</kbd></li>
          {Object.entries(targets).map(([k, t]) => (
            <li key={k} className="flex justify-between">
              <span className="text-slate-600">Go to {t.label}</span>
              <span><kbd className="rounded bg-slate-100 px-2 py-0.5 text-xs">g</kbd> then <kbd className="rounded bg-slate-100 px-2 py-0.5 text-xs">{k}</kbd></span>
            </li>
          ))}
          <li className="flex justify-between"><span className="text-slate-600">This help</span><kbd className="rounded bg-slate-100 px-2 py-0.5 text-xs">?</kbd></li>
        </ul>
      </div>
    </div>
  );
}