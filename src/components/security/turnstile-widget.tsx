"use client";

import { useEffect, useRef, useState } from "react";

type TurnstileApi = {
  render: (el: HTMLElement, opts: Record<string, unknown>) => string;
  reset: (id?: string) => void;
  remove: (id?: string) => void;
};
declare global {
  interface Window {
    turnstile?: TurnstileApi;
  }
}

const SITE_KEY = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY;
export const turnstileEnabled = Boolean(SITE_KEY);

const SCRIPT_SRC = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";

function loadScript(): Promise<void> {
  return new Promise((resolve, reject) => {
    if (window.turnstile) return resolve();
    const existing = document.querySelector<HTMLScriptElement>(`script[src="${SCRIPT_SRC}"]`);
    const script = existing ?? document.createElement("script");
    script.addEventListener("load", () => resolve());
    script.addEventListener("error", () => reject(new Error("Turnstile failed to load")));
    if (!existing) {
      script.src = SCRIPT_SRC;
      script.async = true;
      document.head.appendChild(script);
    }
  });
}

/**
 * Renders the CAPTCHA and, for normal <form action={...}> forms, a hidden
 * "cf-turnstile-response" field the server reads. For forms that call a
 * function directly (login), use onToken instead.
 *
 * A token works only once, so the widget resets itself whenever
 * `resetOn` changes (pass the form's action state / a counter).
 * Renders nothing when no site key is configured.
 */
export function TurnstileWidget({
  onToken,
  resetOn,
}: {
  onToken?: (token: string | null) => void;
  resetOn?: unknown;
}) {
  const boxRef = useRef<HTMLDivElement>(null);
  const idRef = useRef<string | null>(null);
  const onTokenRef = useRef(onToken);
  onTokenRef.current = onToken;
  const [token, setToken] = useState("");
  const first = useRef(true);

  useEffect(() => {
    if (!SITE_KEY) return;
    let cancelled = false;
    loadScript()
      .then(() => {
        if (cancelled || !boxRef.current || !window.turnstile || idRef.current) return;
        idRef.current = window.turnstile.render(boxRef.current, {
          sitekey: SITE_KEY,
          callback: (t: string) => {
            setToken(t);
            onTokenRef.current?.(t);
          },
          "expired-callback": () => {
            setToken("");
            onTokenRef.current?.(null);
          },
          "error-callback": () => {
            setToken("");
            onTokenRef.current?.(null);
          },
        });
      })
      .catch(() => {
        /* script blocked: the server decides whether to let the request through */
      });
    return () => {
      cancelled = true;
      if (idRef.current && window.turnstile) window.turnstile.remove(idRef.current);
      idRef.current = null;
    };
  }, []);

  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    if (idRef.current && window.turnstile) window.turnstile.reset(idRef.current);
    setToken("");
    onTokenRef.current?.(null);
  }, [resetOn]);

  if (!SITE_KEY) return null;
  return (
    <div>
      <div ref={boxRef} />
      <input type="hidden" name="cf-turnstile-response" value={token} readOnly />
    </div>
  );
}
