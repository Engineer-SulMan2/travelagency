"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Smartphone, CheckCircle2, X, KeyRound, Copy, Download, TriangleAlert } from "lucide-react";
import {
  startTotpSetup,
  confirmTotpSetup,
  disableTotp,
  getTotpStatus,
  getBackupCodeStatus,
  regenerateBackupCodes,
  type TotpSetupData,
} from "@/lib/actions/totp-setup";

export function AuthenticatorSetup() {
  const router = useRouter();
  const [enabled, setEnabled] = useState<boolean | null>(null);
  const [setupData, setSetupData] = useState<TotpSetupData | null>(null);
  const [disabling, setDisabling] = useState(false);
  const [code, setCode] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // Plain backup codes — only ever held in memory, right after they're generated.
  const [newCodes, setNewCodes] = useState<string[] | null>(null);
  const [savedConfirmed, setSavedConfirmed] = useState(false);
  const [copied, setCopied] = useState(false);
  const [backupRemaining, setBackupRemaining] = useState<number | null>(null);
  const [regenerating, setRegenerating] = useState(false);

  useEffect(() => {
    getTotpStatus().then((s) => setEnabled(s.enabled));
    getBackupCodeStatus().then((s) => setBackupRemaining(s.remaining));
  }, []);

  async function handleStartSetup() {
    setPending(true);
    setError(null);
    const res = await startTotpSetup();
    setPending(false);
    if ("error" in res) {
      setError(res.error);
      return;
    }
    setSetupData(res);
  }

  async function handleConfirm() {
    setPending(true);
    setError(null);
    const res = await confirmTotpSetup(code);
    setPending(false);
    if (res.error) {
      setError(res.error);
      return;
    }
    setSetupData(null);
    setCode("");
    setEnabled(true);
    // Show the backup codes first; the page refresh happens when they click "Done".
    setNewCodes(res.backupCodes ?? null);
    setSavedConfirmed(false);
    setBackupRemaining(res.backupCodes?.length ?? 0);
    if (!res.backupCodes) router.refresh();
  }

  async function handleRegenerate() {
    setPending(true);
    setError(null);
    const res = await regenerateBackupCodes(code);
    setPending(false);
    if (res.error) {
      setError(res.error);
      return;
    }
    setRegenerating(false);
    setCode("");
    setNewCodes(res.backupCodes ?? null);
    setSavedConfirmed(false);
    setBackupRemaining(res.backupCodes?.length ?? 0);
  }

  async function copyCodes() {
    if (!newCodes) return;
    try {
      await navigator.clipboard.writeText(newCodes.join("\n"));
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      /* clipboard blocked — the codes are still on screen */
    }
  }

  function downloadCodes() {
    if (!newCodes) return;
    const text =
      "Travel Agency - 2FA backup codes\n" +
      "Each code works once. Keep this file somewhere safe and private.\n\n" +
      newCodes.join("\n") +
      "\n";
    const url = URL.createObjectURL(new Blob([text], { type: "text/plain" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = "backup-codes.txt";
    a.click();
    URL.revokeObjectURL(url);
  }

  function finishBackupCodes() {
    setNewCodes(null);
    setSavedConfirmed(false);
    router.refresh();
  }

  async function handleDisable() {
    setPending(true);
    setError(null);
    const res = await disableTotp(code);
    setPending(false);
    if (res.error) {
      setError(res.error);
      return;
    }
    setDisabling(false);
    setCode("");
    setEnabled(false);
    setBackupRemaining(0);
    router.refresh();
  }

  function cancelSetup() {
    setSetupData(null);
    setCode("");
    setError(null);
  }

  const codeFieldClass =
    "w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-center text-lg font-mono tracking-[0.4em] outline-none transition focus:border-indigo-400 focus:bg-white focus:ring-2 focus:ring-indigo-100";

  return (
    <div className="rounded-2xl border border-slate-100 bg-white p-6 shadow-sm">
      <div className="mb-4 flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-50">
            <Smartphone className="h-4 w-4 text-indigo-600" />
          </span>
          <p className="text-sm font-semibold text-slate-900">Authenticator app</p>
        </div>
        {enabled && (
          <span className="flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-medium text-emerald-700">
            <CheckCircle2 className="h-3 w-3" /> Enabled
          </span>
        )}
      </div>

      <p className="mb-4 text-xs text-slate-500">
        Use Google Authenticator, Authy, or a similar app to sign in with a rotating 6-digit code instead of an
        emailed one.
      </p>

      {enabled === null && <p className="text-sm text-slate-400">Loading...</p>}

      {enabled === false && !setupData && (
        <button
          onClick={handleStartSetup}
          disabled={pending}
          className="rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-medium text-white shadow-sm shadow-indigo-200 transition hover:bg-indigo-700 disabled:opacity-50"
        >
          {pending ? "Setting up..." : "Set up authenticator app"}
        </button>
      )}

      {setupData && (
        <div className="space-y-4">
          <div className="flex flex-col items-center gap-3 rounded-xl bg-slate-50 p-4">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={setupData.qrCodeDataUrl} alt="Scan with your authenticator app" className="h-44 w-44" />
            <p className="text-center text-xs text-slate-500">
              Scan this with your authenticator app, or enter the key manually:
            </p>
            <p className="break-all rounded-lg bg-white px-3 py-1.5 text-center font-mono text-xs text-slate-700">
              {setupData.secret}
            </p>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-500">
              Enter the 6-digit code from your app
            </label>
            <input
              value={code}
              onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
              inputMode="numeric"
              maxLength={6}
              className={codeFieldClass}
              placeholder="••••••"
            />
          </div>

          {error && <p className="text-sm text-red-600">{error}</p>}

          <div className="flex items-center gap-2">
            <button
              onClick={handleConfirm}
              disabled={pending || code.length !== 6}
              className="rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-medium text-white shadow-sm shadow-indigo-200 transition hover:bg-indigo-700 disabled:opacity-50"
            >
              {pending ? "Verifying..." : "Confirm & enable"}
            </button>
            <button
              onClick={cancelSetup}
              className="rounded-xl border border-slate-200 px-5 py-2.5 text-sm font-medium text-slate-600 transition hover:bg-slate-50"
            >
              Cancel
            </button>
          </div>
        </div>
      )}

      {newCodes && (
        <div className="mb-4 space-y-3 rounded-xl border border-amber-200 bg-amber-50 p-4">
          <div className="flex items-start gap-2 text-amber-800">
            <TriangleAlert className="mt-0.5 h-4 w-4 shrink-0" />
            <p className="text-xs">
              <span className="font-semibold">Save these backup codes now.</span> They are shown only once. If you
              lose your phone, each code lets you sign in one time. Anyone with a code can sign in as you, so keep
              them private.
            </p>
          </div>
          <div className="grid grid-cols-2 gap-2">
            {newCodes.map((c) => (
              <p key={c} className="rounded-lg bg-white px-3 py-1.5 text-center font-mono text-sm text-slate-800">
                {c}
              </p>
            ))}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={copyCodes}
              className="flex items-center gap-1.5 rounded-xl border border-amber-300 bg-white px-3.5 py-2 text-xs font-medium text-amber-800 transition hover:bg-amber-100"
            >
              <Copy className="h-3.5 w-3.5" /> {copied ? "Copied" : "Copy"}
            </button>
            <button
              onClick={downloadCodes}
              className="flex items-center gap-1.5 rounded-xl border border-amber-300 bg-white px-3.5 py-2 text-xs font-medium text-amber-800 transition hover:bg-amber-100"
            >
              <Download className="h-3.5 w-3.5" /> Download .txt
            </button>
          </div>
          <label className="flex items-center gap-2.5 text-xs text-amber-900">
            <input
              type="checkbox"
              checked={savedConfirmed}
              onChange={(e) => setSavedConfirmed(e.target.checked)}
              className="h-4 w-4 rounded border-amber-300 text-indigo-600"
            />
            I have saved these codes somewhere safe
          </label>
          <button
            onClick={finishBackupCodes}
            disabled={!savedConfirmed}
            className="rounded-xl bg-indigo-600 px-5 py-2 text-sm font-medium text-white transition hover:bg-indigo-700 disabled:opacity-50"
          >
            Done
          </button>
        </div>
      )}

      {enabled === true && !newCodes && (
        <div className="mb-4 rounded-xl bg-slate-50 p-4">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <KeyRound className="h-4 w-4 text-slate-500" />
              <p className="text-xs text-slate-600">
                Backup codes:{" "}
                {backupRemaining === null ? (
                  "..."
                ) : backupRemaining === 0 ? (
                  <span className="font-semibold text-red-600">none — generate some</span>
                ) : (
                  <span className={backupRemaining <= 2 ? "font-semibold text-amber-600" : "font-semibold text-slate-800"}>
                    {backupRemaining} left
                  </span>
                )}
              </p>
            </div>
            {!regenerating && (
              <button
                onClick={() => {
                  setRegenerating(true);
                  setDisabling(false);
                  setCode("");
                  setError(null);
                }}
                className="text-xs font-medium text-indigo-600 hover:text-indigo-700"
              >
                {backupRemaining === 0 ? "Generate codes" : "Generate new codes"}
              </button>
            )}
          </div>
          {regenerating && (
            <div className="mt-3 space-y-3">
              <label className="block text-xs font-medium text-slate-500">
                Enter your current 6-digit code. Your old backup codes will stop working.
              </label>
              <input
                value={code}
                onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
                inputMode="numeric"
                maxLength={6}
                className={codeFieldClass}
                placeholder="••••••"
              />
              {error && <p className="text-sm text-red-600">{error}</p>}
              <div className="flex items-center gap-2">
                <button
                  onClick={handleRegenerate}
                  disabled={pending || code.length !== 6}
                  className="rounded-xl bg-indigo-600 px-5 py-2 text-sm font-medium text-white transition hover:bg-indigo-700 disabled:opacity-50"
                >
                  {pending ? "Generating..." : "Generate"}
                </button>
                <button
                  onClick={() => {
                    setRegenerating(false);
                    setCode("");
                    setError(null);
                  }}
                  className="rounded-xl border border-slate-200 px-5 py-2 text-sm font-medium text-slate-600 transition hover:bg-white"
                >
                  Cancel
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {enabled === true && !disabling && !newCodes && !regenerating && (
        <button
          onClick={() => setDisabling(true)}
          className="flex items-center gap-1.5 rounded-xl border border-red-200 px-4 py-2 text-sm font-medium text-red-600 transition hover:bg-red-50"
        >
          <X className="h-3.5 w-3.5" /> Disable authenticator app
        </button>
      )}

      {disabling && (
        <div className="space-y-3">
          <label className="mb-1.5 block text-xs font-medium text-slate-500">
            Enter your current 6-digit code to confirm
          </label>
          <input
            value={code}
            onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
            inputMode="numeric"
            maxLength={6}
            className={codeFieldClass}
            placeholder="••••••"
          />
          {error && <p className="text-sm text-red-600">{error}</p>}
          <div className="flex items-center gap-2">
            <button
              onClick={handleDisable}
              disabled={pending || code.length !== 6}
              className="rounded-xl bg-red-600 px-5 py-2.5 text-sm font-medium text-white transition hover:bg-red-700 disabled:opacity-50"
            >
              {pending ? "Disabling..." : "Confirm disable"}
            </button>
            <button
              onClick={() => {
                setDisabling(false);
                setCode("");
                setError(null);
              }}
              className="rounded-xl border border-slate-200 px-5 py-2.5 text-sm font-medium text-slate-600 transition hover:bg-slate-50"
            >
              Cancel
            </button>
          </div>
        </div>
      )}
    </div>
  );
}