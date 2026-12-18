"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Plus, X, Moon } from "lucide-react";
import { createUmrahPackages } from "@/lib/actions/umrah-builder";
import { SHARING, pricePerPerson, type SharingKey } from "@/lib/umrah-pricing";
import { DatePicker } from "@/components/ui/date-picker";

const field =
  "w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-sm outline-none focus:border-indigo-400 focus:bg-white focus:ring-2 focus:ring-indigo-100";
const label = "mb-1.5 block text-xs font-medium text-slate-500";

const n = (v: string) => (v === "" ? 0 : Number(v));

export function UmrahBuilder() {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState<number | null>(null);

  const [name, setName] = useState("");
  const [makkahHotel, setMakkahHotel] = useState("");
  const [madinahHotel, setMadinahHotel] = useState("");
  const [makkahNights, setMakkahNights] = useState("7");
  const [madinahNights, setMadinahNights] = useState("5");
  const [flight, setFlight] = useState("");
  const [visa, setVisa] = useState("");
  const [transport, setTransport] = useState("");
  const [extras, setExtras] = useState("");
  const [mk, setMk] = useState({ quad: "", triple: "", double: "" });
  const [md, setMd] = useState({ quad: "", triple: "", double: "" });
  const [shares, setShares] = useState<SharingKey[]>(["quad", "triple", "double"]);
  const [maxSeats, setMaxSeats] = useState("");
  const [validUntil, setValidUntil] = useState("");

  const costs = {
    flight: n(flight),
    visa: n(visa),
    transport: n(transport),
    extras: n(extras),
    makkahNights: n(makkahNights),
    madinahNights: n(madinahNights),
    makkahRoom: { quad: n(mk.quad), triple: n(mk.triple), double: n(mk.double) },
    madinahRoom: { quad: n(md.quad), triple: n(md.triple), double: n(md.double) },
  };

  function toggle(s: SharingKey) {
    setShares((prev) => (prev.includes(s) ? prev.filter((x) => x !== s) : [...prev, s]));
  }

  async function create() {
    setBusy(true);
    setError("");
    const res = await createUmrahPackages(
      JSON.stringify({
        name, makkahHotel, madinahHotel, ...costs, shares,
        maxSeats: maxSeats || undefined,
        validUntil: validUntil || undefined,
      })
    );
    setBusy(false);
    if (res.error) return setError(res.error);
    setDone(res.created ?? shares.length);
    router.refresh();
  }

  if (!open) {
    return (
      <button
        onClick={() => { setOpen(true); setDone(null); }}
        className="flex items-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-medium text-white shadow-sm transition hover:bg-emerald-700"
      >
        <Moon className="h-4 w-4" /> Umrah package builder
      </button>
    );
  }

  return (
    <div className="w-full rounded-2xl border border-slate-100 bg-white p-6 shadow-sm">
      <div className="mb-5 flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-50">
            <Moon className="h-4 w-4 text-emerald-600" />
          </span>
          <p className="text-sm font-semibold text-slate-900">Umrah package builder</p>
        </div>
        <button onClick={() => setOpen(false)} className="rounded-lg p-1 text-slate-400 hover:bg-slate-100">
          <X className="h-4 w-4" />
        </button>
      </div>

      {done !== null ? (
        <div className="space-y-3">
          <p className="text-sm text-emerald-700">{done} package(s) created. Find them under Manage packages below.</p>
          <button onClick={() => setOpen(false)} className="rounded-xl bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700">Close</button>
        </div>
      ) : (
        <div className="space-y-5">
          <div className="grid gap-4 sm:grid-cols-3">
            <div><label className={label}>Package name</label><input value={name} onChange={(e) => setName(e.target.value)} placeholder="Ramadan Umrah 12 Nights" className={field} /></div>
            <div><label className={label}>Makkah hotel</label><input value={makkahHotel} onChange={(e) => setMakkahHotel(e.target.value)} placeholder="Hotel name" className={field} /></div>
            <div><label className={label}>Madinah hotel</label><input value={madinahHotel} onChange={(e) => setMadinahHotel(e.target.value)} placeholder="Hotel name" className={field} /></div>
            <div><label className={label}>Makkah nights</label><input type="number" min={0} value={makkahNights} onChange={(e) => setMakkahNights(e.target.value)} className={field} /></div>
            <div><label className={label}>Madinah nights</label><input type="number" min={0} value={madinahNights} onChange={(e) => setMadinahNights(e.target.value)} className={field} /></div>
            <div />
          </div>

          <div>
            <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-400">Per person costs (PKR)</p>
            <div className="grid gap-4 sm:grid-cols-4">
              <div><label className={label}>Flight</label><input type="number" min={0} value={flight} onChange={(e) => setFlight(e.target.value)} className={field} /></div>
              <div><label className={label}>Visa</label><input type="number" min={0} value={visa} onChange={(e) => setVisa(e.target.value)} className={field} /></div>
              <div><label className={label}>Transport</label><input type="number" min={0} value={transport} onChange={(e) => setTransport(e.target.value)} className={field} /></div>
              <div><label className={label}>Ziyarat / extras</label><input type="number" min={0} value={extras} onChange={(e) => setExtras(e.target.value)} className={field} /></div>
            </div>
          </div>

          <div>
            <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-400">Hotel room rate per night (PKR, whole room)</p>
            <div className="grid gap-4 sm:grid-cols-3">
              {(["quad", "triple", "double"] as SharingKey[]).map((s) => (
                <div key={s} className="rounded-xl bg-slate-50 p-3">
                  <p className="mb-2 text-xs font-medium text-slate-600">{SHARING[s].short}</p>
                  <input type="number" min={0} placeholder="Makkah" value={mk[s]} onChange={(e) => setMk({ ...mk, [s]: e.target.value })} className={`${field} mb-2`} />
                  <input type="number" min={0} placeholder="Madinah" value={md[s]} onChange={(e) => setMd({ ...md, [s]: e.target.value })} className={field} />
                </div>
              ))}
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div><label className={label}>Max seats (optional)</label><input type="number" min={1} value={maxSeats} onChange={(e) => setMaxSeats(e.target.value)} className={field} /></div>
            <div><label className={label}>Valid until (optional)</label><DatePicker value={validUntil} onChange={setValidUntil} min={new Date().toISOString().slice(0, 10)} placeholder="No expiry" /></div>
          </div>

          <div>
            <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-400">Create packages for</p>
            <div className="grid gap-3 sm:grid-cols-3">
              {(["quad", "triple", "double"] as SharingKey[]).map((s) => (
                <label key={s} className={`flex cursor-pointer items-center justify-between rounded-xl border px-4 py-3 text-sm ${shares.includes(s) ? "border-emerald-400 bg-emerald-50" : "border-slate-200"}`}>
                  <span className="flex items-center gap-2">
                    <input type="checkbox" checked={shares.includes(s)} onChange={() => toggle(s)} />
                    {SHARING[s].short}
                  </span>
                  <b className="text-slate-900">PKR {pricePerPerson(costs, s).toLocaleString("en-PK")}</b>
                </label>
              ))}
            </div>
            <p className="mt-2 text-xs text-slate-400">Net price per person. Your markup is added when sub-agents book, as with any package.</p>
          </div>

          {error && <p className="text-sm text-red-600">{error}</p>}

          <button
            onClick={create}
            disabled={busy}
            className="flex items-center gap-2 rounded-xl bg-emerald-600 px-5 py-2.5 text-sm font-medium text-white hover:bg-emerald-700 disabled:opacity-50"
          >
            <Plus className="h-4 w-4" /> {busy ? "Creating..." : "Create packages"}
          </button>
        </div>
      )}
    </div>
  );
}