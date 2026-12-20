"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { UserPlus, X, Wand2, Eye, EyeOff, Copy, Check, KeyRound } from "lucide-react";
import { createSubAgent, type SubAgentFormState } from "@/lib/actions/sub-agents";

const initialState: SubAgentFormState = {};

// Random password from the browser's secure generator. Skips look-alike
// characters (0/O, 1/l/I) so it is easy to read out or type from a message.
function generatePassword(length = 12): string {
  const sets = ["ABCDEFGHJKLMNPQRSTUVWXYZ", "abcdefghijkmnpqrstuvwxyz", "23456789", "@#$%&*!?"];
  const all = sets.join("");
  const rand = (max: number) => {
    const buf = new Uint32Array(1);
    const limit = Math.floor(0xffffffff / max) * max;
    do crypto.getRandomValues(buf);
    while (buf[0] >= limit);
    return buf[0] % max;
  };
  const chars = sets.map((set) => set[rand(set.length)]);
  while (chars.length < length) chars.push(all[rand(all.length)]);
  for (let i = chars.length - 1; i > 0; i--) {
    const j = rand(i + 1);
    [chars[i], chars[j]] = [chars[j], chars[i]];
  }
  return chars.join("");
}

type Created = { name: string; email: string; password: string };

export function AddSubAgentForm({ defaultMarkupPct }: { defaultMarkupPct: number }) {
  const [open, setOpen] = useState(false);
  const [password, setPassword] = useState("");
  const [showPw, setShowPw] = useState(true);
  const [created, setCreated] = useState<Created | null>(null);
  const pendingRef = useRef<Created | null>(null);
  const [copied, setCopied] = useState(false);
  const [state, formAction, isPending] = useActionState(createSubAgent, initialState);
  const router = useRouter();

  useEffect(() => {
    // Runs once per finished submit (state is a new object each time).
    if (state.success && pendingRef.current) {
      setCreated(pendingRef.current);
      pendingRef.current = null;
      setOpen(false);
      setPassword("");
      router.refresh();
    }
  }, [state, router]);

  const fieldClass =
    "w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 outline-none transition focus:border-indigo-400 focus:bg-white focus:ring-2 focus:ring-indigo-100";
  const labelClass = "mb-1.5 block text-xs font-medium text-slate-500";

  function submit(fd: FormData) {
    pendingRef.current = {
      name: String(fd.get("name") ?? ""),
      email: String(fd.get("email") ?? ""),
      password: String(fd.get("password") ?? ""),
    };
    formAction(fd);
  }

  async function copyDetails() {
    if (!created) return;
    const text =
      `GMT Portal login\n` +
      `Website: ${window.location.origin}/login\n` +
      `Email: ${created.email}\n` +
      `Password: ${created.password}\n\n` +
      `Please sign in and change your password from Settings.`;
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      /* clipboard blocked: the details are still visible on screen */
    }
  }

  return (
    <div className="space-y-4">
      {created && (
        <div className="rounded-2xl border border-emerald-200 bg-emerald-50/60 p-5">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-100">
                <KeyRound className="h-4 w-4 text-emerald-700" />
              </span>
              <div>
                <p className="text-sm font-semibold text-slate-900">Account created for {created.name}</p>
                <p className="text-xs text-slate-600">
                  Share these login details now. The password is not shown again after you close this.
                </p>
              </div>
            </div>
            <button
              onClick={() => setCreated(null)}
              aria-label="Close"
              className="rounded-lg p-1 text-slate-400 hover:bg-white hover:text-slate-700"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
          <dl className="mt-4 grid gap-3 text-sm sm:grid-cols-2">
            <div className="rounded-xl bg-white px-3.5 py-2.5">
              <dt className="text-[11px] text-slate-500">Email</dt>
              <dd className="font-medium text-slate-900 break-all">{created.email}</dd>
            </div>
            <div className="rounded-xl bg-white px-3.5 py-2.5">
              <dt className="text-[11px] text-slate-500">Password</dt>
              <dd className="font-mono font-medium text-slate-900 break-all">{created.password}</dd>
            </div>
          </dl>
          <button
            onClick={copyDetails}
            className="mt-4 flex items-center gap-2 rounded-xl bg-slate-900 px-4 py-2.5 text-sm font-medium text-white transition hover:bg-slate-700"
          >
            {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
            {copied ? "Copied" : "Copy login details"}
          </button>
        </div>
      )}

      {!open ? (
        <button
          onClick={() => {
            setCreated(null);
            setPassword(generatePassword());
            setOpen(true);
          }}
          className="flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-medium text-white shadow-sm shadow-indigo-200 transition hover:bg-indigo-700"
        >
          <UserPlus className="h-4 w-4" />
          Add sub-agent
        </button>
      ) : (
        <div className="rounded-2xl border border-slate-100 bg-white p-6 shadow-sm">
          <div className="mb-4 flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-50">
                <UserPlus className="h-4 w-4 text-indigo-600" />
              </span>
              <p className="text-sm font-semibold text-slate-900">New sub-agent</p>
            </div>
            <button
              onClick={() => setOpen(false)}
              aria-label="Close"
              className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <form action={submit} className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className={labelClass}>Name</label>
              <input name="name" required className={fieldClass} placeholder="Ali Khan" />
            </div>

            <div>
              <label className={labelClass}>Email (their login)</label>
              <input name="email" type="email" required className={fieldClass} placeholder="ali@agency.com" />
            </div>

            <div className="sm:col-span-2">
              <label className={labelClass}>Password for this account</label>
              <div className="flex gap-2">
                <div className="relative flex-1">
                  <input
                    name="password"
                    type={showPw ? "text" : "password"}
                    required
                    minLength={8}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className={`${fieldClass} pr-10 font-mono`}
                    placeholder="Min 8 characters"
                    autoComplete="new-password"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPw((v) => !v)}
                    aria-label={showPw ? "Hide password" : "Show password"}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700"
                  >
                    {showPw ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setPassword(generatePassword());
                    setShowPw(true);
                  }}
                  className="flex shrink-0 items-center gap-1.5 rounded-xl border border-slate-200 px-3.5 text-sm font-medium text-slate-700 transition hover:bg-slate-50"
                >
                  <Wand2 className="h-4 w-4" />
                  Generate
                </button>
              </div>
              <p className="mt-1.5 text-xs text-slate-500">
                You will see the login details once after creating the account, so you can send them to the sub-agent.
              </p>
            </div>

            <div className="grid grid-cols-3 gap-3 sm:col-span-2">
              <div>
                <label className={labelClass}>Markup %</label>
                <input
                  name="markupPct"
                  type="number"
                  step="0.1"
                  min={0}
                  max={100}
                  defaultValue={defaultMarkupPct}
                  required
                  className={fieldClass}
                />
              </div>
              <div>
                <label className={labelClass}>Commission %</label>
                <input
                  name="commissionPct"
                  type="number"
                  step="0.1"
                  min={0}
                  max={100}
                  defaultValue={70}
                  required
                  className={fieldClass}
                />
              </div>
              <div>
                <label className={labelClass}>Credit limit</label>
                <input name="creditLimit" type="number" step="1000" min={0} defaultValue={0} className={fieldClass} />
              </div>
            </div>

            {state.error && <p className="text-sm text-red-600 sm:col-span-2">{state.error}</p>}

            <div className="sm:col-span-2">
              <button
                type="submit"
                disabled={isPending}
                className="rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-medium text-white shadow-sm shadow-indigo-200 transition hover:bg-indigo-700 disabled:opacity-50"
              >
                {isPending ? "Creating..." : "Create sub-agent"}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
