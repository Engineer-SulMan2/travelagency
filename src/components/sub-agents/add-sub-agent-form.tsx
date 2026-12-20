"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { UserPlus, X, Wand2, Eye, EyeOff, Copy, Check, KeyRound, IdCard, Camera } from "lucide-react";
import { createSubAgent, type SubAgentFormState } from "@/lib/actions/sub-agents";
import { compressImageToDataUrl } from "@/lib/image-compress";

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

function CnicPhoto({
  name,
  label,
  value,
  onChange,
}: {
  name: string;
  label: string;
  value: string;
  onChange: (v: string) => void;
}) {
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  async function pick(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setErr(null);
    setBusy(true);
    try {
      onChange(await compressImageToDataUrl(file));
    } catch (error) {
      setErr(error instanceof Error ? error.message : "Could not read that photo.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div>
      <label className="mb-1.5 block text-xs font-medium text-slate-500">{label}</label>
      <input type="hidden" name={name} value={value} />
      <label className="flex h-32 cursor-pointer items-center justify-center overflow-hidden rounded-xl border border-dashed border-slate-300 bg-slate-50 transition hover:border-indigo-400 hover:bg-indigo-50/40">
        {value ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={value} alt={label} className="h-full w-full object-contain" />
        ) : (
          <span className="flex flex-col items-center gap-1.5 text-xs text-slate-500">
            <Camera className="h-5 w-5" />
            {busy ? "Preparing photo..." : "Tap to take or choose a photo"}
          </span>
        )}
        <input type="file" accept="image/*" className="sr-only" onChange={pick} />
      </label>
      {value && (
        <button type="button" onClick={() => onChange("")} className="mt-1 text-xs font-medium text-slate-500 hover:text-red-600">
          Remove and choose again
        </button>
      )}
      {err && <p className="mt-1 text-xs text-red-600">{err}</p>}
    </div>
  );
}

type Created = { name: string; email: string; password: string };

export function AddSubAgentForm({ defaultMarkupPct }: { defaultMarkupPct: number }) {
  const [open, setOpen] = useState(false);
  const [password, setPassword] = useState("");
  const [showPw, setShowPw] = useState(true);
  const [localError, setLocalError] = useState<string | null>(null);
  const [created, setCreated] = useState<Created | null>(null);
  const [cnicFront, setCnicFront] = useState("");
  const [cnicBack, setCnicBack] = useState("");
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
      setCnicFront("");
      setCnicBack("");
      router.refresh();
    }
  }, [state, router]);

  const fieldClass =
    "w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 outline-none transition focus:border-indigo-400 focus:bg-white focus:ring-2 focus:ring-indigo-100";
  const labelClass = "mb-1.5 block text-xs font-medium text-slate-500";

  function submit(fd: FormData) {
    if (!cnicFront || !cnicBack) {
      setLocalError("Please add both the front and back photo of the CNIC.");
      return;
    }
    setLocalError(null);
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

            <div className="sm:col-span-2">
              <div className="mb-3 mt-1 flex items-center gap-2 border-t border-slate-100 pt-4">
                <IdCard className="h-4 w-4 text-indigo-600" />
                <p className="text-sm font-semibold text-slate-900">Identity and location</p>
              </div>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className={labelClass}>CNIC number</label>
                  <input
                    name="cnicNumber"
                    required
                    inputMode="numeric"
                    pattern="[0-9\-]{13,15}"
                    maxLength={15}
                    className={fieldClass}
                    placeholder="42101-1234567-1"
                  />
                </div>
                <div>
                  <label className={labelClass}>Phone (optional)</label>
                  <input name="phone" type="tel" className={fieldClass} placeholder="03xx xxxxxxx" />
                </div>
                <CnicPhoto name="cnicFront" label="CNIC photo, front" value={cnicFront} onChange={setCnicFront} />
                <CnicPhoto name="cnicBack" label="CNIC photo, back" value={cnicBack} onChange={setCnicBack} />
                <div>
                  <label className={labelClass}>City</label>
                  <input name="city" required className={fieldClass} placeholder="Karachi" />
                </div>
                <div>
                  <label className={labelClass}>Address / location</label>
                  <input name="address" required className={fieldClass} placeholder="Shop 12, Saddar, near Empress Market" />
                </div>
              </div>
              <p className="mt-2 text-xs text-slate-500">
                The CNIC number and photos are stored encrypted and only your agency admins can see them.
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

            {(localError || state.error) && <p className="text-sm text-red-600 sm:col-span-2">{localError ?? state.error}</p>}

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
