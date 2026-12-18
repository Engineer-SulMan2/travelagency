// Cloudflare Turnstile (free CAPTCHA). Completely OFF until TURNSTILE_SECRET_KEY
// (server) and NEXT_PUBLIC_TURNSTILE_SITE_KEY (browser) are both set in Vercel.

export function captchaEnabled(): boolean {
  return Boolean(process.env.TURNSTILE_SECRET_KEY);
}

/**
 * Returns an error message when the check fails, or null when it passes (or
 * is switched off). If Cloudflare itself cannot be reached we let the request
 * through - an outage on their side must not lock every user out - and the
 * normal rate limits still apply.
 */
export async function verifyCaptcha(token: unknown, ip?: string): Promise<string | null> {
  const secret = process.env.TURNSTILE_SECRET_KEY;
  if (!secret) return null;

  if (typeof token !== "string" || !token) return "Please complete the security check and try again.";

  try {
    const body = new URLSearchParams({ secret, response: token });
    if (ip && ip !== "unknown") body.set("remoteip", ip);

    const res = await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", {
      method: "POST",
      body,
      signal: AbortSignal.timeout(5000),
    });
    if (!res.ok) {
      console.warn("[turnstile] siteverify HTTP", res.status, "- letting request through");
      return null;
    }
    const data = (await res.json()) as { success?: boolean };
    return data.success ? null : "Security check failed. Please try again.";
  } catch (err) {
    console.warn("[turnstile] could not reach Cloudflare - letting request through", err);
    return null;
  }
}
