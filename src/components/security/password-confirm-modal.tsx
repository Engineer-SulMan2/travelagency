"use client";

import { useState } from "react";
import { createPortal } from "react-dom";
import { ShieldCheck } from "lucide-react";

// Asks for the admin's password before a sensitive action.
// Usage: const [ask, modal] = usePasswordConfirm();
//        const pw = await ask("Delete this sub-agent");  // null if cancelled
export function usePasswordConfirm() {
  const [state, setState] = useState<{ title: string; resolve: (v: string | null) => void } | null>(null);
  const [value, setValue] = useState("");

  function ask(title: string) {
    setValue("");
    return new Promise<string | null>((resolve) => setState({ title, resolve }));
  }

  function close(result: string | null) {
    state?.resolve(result);
    setState(null);
    setValue("");
  }

  const modal =
    state && typeof document !== "undefined"
      ? createPortal(
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4" onClick={() => close(null)}>
            <form
              onClick={(e) => e.stopPropagation()}
              onSubmit={(e) => {
                e.preventDefault();
                if (value) close(value);
              }}
              className="w-full max-w-sm rounded-2xl bg-white p-6 shadow-xl"
            >
              <div className="mb-3 flex items-center gap-2.5">
                <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-50">
                  <ShieldCheck className="h-4 w-4 text-indigo-600" />
                </span>
                <p className="text-sm font-semibold text-slate-900">Confirm it&apos;s you</p>
              </div>
              <p className="mb-3 text-sm text-slate-500">{state.title}. Enter your password to continue.</p>
              <input
                type="password"
                autoFocus
                value={value}
                onChange={(e) => setValue(e.target.value)}
                className="mb-4 w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm outline-none focus:border-indigo-400 focus:bg-white focus:ring-2 focus:ring-indigo-100"
                placeholder="Your password"
              />
              <div className="flex justify-end gap-2">
                <button type="button" onClick={() => close(null)} className="rounded-xl border border-slate-200 px-4 py-2 text-sm text-slate-600 hover:bg-slate-50">
                  Cancel
                </button>
                <button type="submit" className="rounded-xl bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700">
                  Confirm
                </button>
              </div>
            </form>
          </div>,
          document.body
        )
      : null;

  return [ask, modal] as const;
}