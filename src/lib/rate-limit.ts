import { headers } from "next/headers";
import { prisma } from "@/lib/prisma";

export type RateLimitResult = { ok: boolean; retryAfterSec: number };

// Best-effort client IP (Vercel sets x-forwarded-for / x-real-ip).
export async function getClientIp(): Promise<string> {
  const h = await headers();
  const fwd = h.get("x-forwarded-for");
  return (fwd ? fwd.split(",")[0].trim() : h.get("x-real-ip")) || "unknown";
}

/**
 * Fixed-window rate limiter stored in Postgres (no extra service needed).
 * Returns ok=false once `limit` hits have been made inside `windowSec`.
 * If the database call itself fails we fail OPEN (log + allow) so a hiccup
 * never locks every user out.
 */
export async function rateLimit(key: string, limit: number, windowSec: number): Promise<RateLimitResult> {
  try {
    const rows = await prisma.$queryRaw<{ count: number; resetAt: Date }[]>`
      INSERT INTO "rate_limits" ("key", "count", "resetAt")
      VALUES (${key}, 1, NOW() + (${windowSec}::int * INTERVAL '1 second'))
      ON CONFLICT ("key") DO UPDATE SET
        "count" = CASE WHEN "rate_limits"."resetAt" < NOW() THEN 1 ELSE "rate_limits"."count" + 1 END,
        "resetAt" = CASE WHEN "rate_limits"."resetAt" < NOW()
                         THEN NOW() + (${windowSec}::int * INTERVAL '1 second')
                         ELSE "rate_limits"."resetAt" END
      RETURNING "count", "resetAt"
    `;
    const row = rows[0];
    if (!row) return { ok: true, retryAfterSec: 0 };

    // Occasionally sweep expired rows so the table stays tiny.
    if (Math.random() < 0.01) {
      prisma.rateLimit.deleteMany({ where: { resetAt: { lt: new Date() } } }).catch(() => {});
    }

    if (Number(row.count) > limit) {
      const retryAfterSec = Math.max(1, Math.ceil((new Date(row.resetAt).getTime() - Date.now()) / 1000));
      return { ok: false, retryAfterSec };
    }
    return { ok: true, retryAfterSec: 0 };
  } catch (err) {
    console.error("[rate-limit] failing open:", err instanceof Error ? err.message : err);
    return { ok: true, retryAfterSec: 0 };
  }
}

export function tooManyMessage(r: RateLimitResult) {
  const mins = Math.ceil(r.retryAfterSec / 60);
  return mins <= 1 ? "Too many attempts. Please wait a minute and try again." : `Too many attempts. Try again in ${mins} minutes.`;
}