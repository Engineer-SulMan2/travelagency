"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Upload, CheckCircle2 } from "lucide-react";
import { uploadPortalDocument } from "@/lib/actions/portal";

export function PortalUpload({ token, uploaded }: { token: string; uploaded: string[] }) {
  const router = useRouter();
  const fileRef = useRef<HTMLInputElement>(null);
  const [name, setName] = useState("Passport");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function handleFile(file: File) {
    setError("");
    if (file.size > 2.5 * 1024 * 1024) return setError("File is too large — keep it under 2.5MB");
    setBusy(true);
    const data = await new Promise<string>((resolve, reject) => {
      const r = new FileReader();
      r.onload = () => resolve(String(r.result));
      r.onerror = () => reject(new Error("read failed"));
      r.readAsDataURL(file);
    }).catch(() => "");
    if (!data) {
      setBusy(false);
      return setError("Could not read that file");
    }
    const res = await uploadPortalDocument(token, name, data);
    setBusy(false);
    if (fileRef.current) fileRef.current.value = "";
    if (res.error) return setError(res.error);
    router.refresh();
  }

  return (
    <div className="mx-auto mt-6 max-w-xl rounded-2xl border border-slate-100 bg-white p-6 shadow-sm">
      <h2 className="text-sm font-semibold text-slate-900">Send your documents</h2>
      <p className="mt-1 text-xs text-slate-500">
        Upload a clear photo or PDF of your passport or ID (JPG, PNG or PDF, up to 2.5MB).
      </p>

      <div className="mt-4 flex flex-col gap-2 sm:flex-row">
        <input
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="Document name"
          className="flex-1 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-sm outline-none focus:border-indigo-400 focus:bg-white focus:ring-2 focus:ring-indigo-100"
        />
        <button
          onClick={() => fileRef.current?.click()}
          disabled={busy}
          className="flex items-center justify-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700 disabled:opacity-50"
        >
          <Upload className="h-4 w-4" /> {busy ? "Uploading..." : "Choose file"}
        </button>
        <input
          ref={fileRef}
          type="file"
          accept="image/jpeg,image/png,image/webp,application/pdf"
          className="hidden"
          onChange={(e) => e.target.files?.[0] && handleFile(e.target.files[0])}
        />
      </div>

      {error && <p className="mt-2 text-sm text-red-600">{error}</p>}

      {uploaded.length > 0 && (
        <ul className="mt-4 space-y-1.5">
          {uploaded.map((n, i) => (
            <li key={i} className="flex items-center gap-2 text-sm text-slate-700">
              <CheckCircle2 className="h-4 w-4 text-emerald-600" /> {n} — received
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}