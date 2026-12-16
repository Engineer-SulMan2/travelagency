"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { X, Copy, Check, MessageCircle, Trash2, Download } from "lucide-react";
import {
  getOrCreatePortalLink,
  revokePortalLink,
  getPortalDocuments,
  deletePortalDocument,
  sendPortalOnWhatsApp,
  type PortalDocumentRow,
} from "@/lib/actions/portal";
import type { BookingSummary } from "@/types/booking-summary";

export function SharePortalModal({ booking, onClose }: { booking: BookingSummary; onClose: () => void }) {
  const [url, setUrl] = useState("");
  const [docs, setDocs] = useState<PortalDocumentRow[]>([]);
  const [error, setError] = useState("");
  const [copied, setCopied] = useState(false);
  const [revoked, setRevoked] = useState(false);
  const [phone, setPhone] = useState("");
  const [waBusy, setWaBusy] = useState(false);
  const [waMsg, setWaMsg] = useState<{ ok: boolean; text: string } | null>(null);

  async function load() {
    const [link, list] = await Promise.all([
      getOrCreatePortalLink(booking.type, booking.id),
      getPortalDocuments(booking.type, booking.id),
    ]);
    if (link.error || !link.token) return setError(link.error ?? "Could not create link");
    setUrl(`${window.location.origin}/portal/${link.token}`);
    setDocs(list);
  }

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function copy() {
    await navigator.clipboard.writeText(url);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  }

  async function revoke() {
    if (!confirm("Stop sharing? The current link will stop working.")) return;
    await revokePortalLink(booking.type, booking.id);
    setRevoked(true);
    setUrl("");
  }

  async function sendWa() {
    setWaBusy(true);
    setWaMsg(null);
    const res = await sendPortalOnWhatsApp(booking.type, booking.id, phone);
    setWaBusy(false);
    setWaMsg(res.error ? { ok: false, text: res.error } : { ok: true, text: "Sent! A reminder will also go out 3 days before travel." });
  }

  async function removeDoc(id: string) {
    if (!confirm("Delete this document?")) return;
    await deletePortalDocument(id);
    setDocs((d) => d.filter((x) => x.id !== id));
  }

  return createPortal(
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
      <div className="max-h-[90vh] w-full max-w-md overflow-y-auto rounded-2xl bg-white p-6 shadow-xl">
        <div className="flex items-start justify-between">
          <div>
            <h3 className="text-lg font-semibold text-slate-900">Customer portal link</h3>
            <p className="text-sm text-slate-500">{booking.bookingRef}</p>
          </div>
          <button onClick={onClose} className="rounded-lg p-1 text-slate-400 hover:bg-slate-100">
            <X className="h-5 w-5" />
          </button>
        </div>

        {error && <p className="mt-4 text-sm text-red-600">{error}</p>}

        {revoked ? (
          <div className="mt-4 space-y-3">
            <p className="text-sm text-slate-600">Link disabled. Share again to create a new one.</p>
            <button
              onClick={() => { setRevoked(false); load(); }}
              className="rounded-xl bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700"
            >
              Create new link
            </button>
          </div>
        ) : (
          url && (
            <div className="mt-4 space-y-3">
              <p className="text-xs text-slate-500">
                The customer can see the trip summary (no prices) and upload passport/ID copies. No login needed.
              </p>
              <input readOnly value={url} className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-600" />
              <div className="flex flex-wrap gap-2">
                <button onClick={copy} className="flex items-center gap-1.5 rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-700 hover:bg-slate-50">
                  {copied ? <Check className="h-4 w-4 text-emerald-600" /> : <Copy className="h-4 w-4" />} {copied ? "Copied" : "Copy"}
                </button>
                <a
                  href={`https://wa.me/?text=${encodeURIComponent(`Assalam o Alaikum! Apni booking ${booking.bookingRef} yahan dekhein aur documents upload karein:\n\n${url}`)}`}
                  target="_blank"
                  rel="noreferrer"
                  className="flex items-center gap-1.5 rounded-xl border border-emerald-200 px-3 py-2 text-sm text-emerald-700 hover:bg-emerald-50"
                >
                  <MessageCircle className="h-4 w-4" /> WhatsApp
                </a>
                <button onClick={revoke} className="ml-auto flex items-center gap-1.5 rounded-xl border border-red-200 px-3 py-2 text-sm text-red-600 hover:bg-red-50">
                  <Trash2 className="h-4 w-4" /> Stop sharing
                </button>
              </div>
            </div>
          )
        )}

        {url && (
          <div className="mt-5 rounded-xl border border-emerald-100 bg-emerald-50/50 p-3">
            <p className="text-sm font-semibold text-slate-900">Send automatically on WhatsApp</p>
            <p className="mt-0.5 text-xs text-slate-500">
              Sends the link from your business number and reminds the customer 3 days before travel.
            </p>
            <div className="mt-2 flex gap-2">
              <input
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="0300 1234567"
                className="min-w-0 flex-1 rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm outline-none focus:border-emerald-400"
              />
              <button
                onClick={sendWa}
                disabled={waBusy || !phone.trim()}
                className="rounded-xl bg-emerald-600 px-3 py-2 text-sm font-medium text-white hover:bg-emerald-700 disabled:opacity-40"
              >
                {waBusy ? "Sending..." : "Send"}
              </button>
            </div>
            {waMsg && (
              <p className={`mt-2 text-xs ${waMsg.ok ? "text-emerald-700" : "text-red-600"}`}>{waMsg.text}</p>
            )}
          </div>
        )}

        <div className="mt-6">
          <h4 className="text-sm font-semibold text-slate-900">Documents from customer</h4>
          {docs.length === 0 ? (
            <p className="mt-2 text-sm text-slate-400">Nothing uploaded yet.</p>
          ) : (
            <ul className="mt-2 space-y-2">
              {docs.map((d) => (
                <li key={d.id} className="flex items-center justify-between rounded-xl bg-slate-50 px-3 py-2 text-sm">
                  <span className="truncate text-slate-700">{d.name}</span>
                  <span className="flex shrink-0 items-center gap-2">
                    <a href={d.fileData} download={`${d.name}.${d.fileType.split("/")[1]}`} className="text-indigo-600 hover:text-indigo-800">
                      <Download className="h-4 w-4" />
                    </a>
                    <button onClick={() => removeDoc(d.id)} className="text-red-500 hover:text-red-700">
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>,
    document.body
  );
}