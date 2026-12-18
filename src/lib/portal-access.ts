import crypto from "crypto";
import { cookies } from "next/headers";

// Customer portal PIN: a hash is stored on the link; once the customer types
// the right PIN, a signed cookie (12h) lets them in on that browser.

const TTL_SEC = 12 * 60 * 60;

function secret() {
  const s = process.env.AUTH_SECRET || process.env.NEXTAUTH_SECRET;
  if (!s) throw new Error("AUTH_SECRET is not set");
  return s;
}

const hmac = (v: string) => crypto.createHmac("sha256", secret()).update(v).digest("hex");

export const hashPin = (token: string, pin: string) => hmac(`pin:${token}:${pin}`);

export function pinMatches(token: string, pin: string, storedHash: string) {
  const a = Buffer.from(hashPin(token, pin), "hex");
  const b = Buffer.from(storedHash, "hex");
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

const cookieName = (token: string) => `pa_${crypto.createHash("sha1").update(token).digest("hex").slice(0, 12)}`;

export async function grantPortalAccess(token: string) {
  const exp = Date.now() + TTL_SEC * 1000;
  (await cookies()).set(cookieName(token), `${exp}.${hmac(`access:${token}:${exp}`)}`, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: TTL_SEC,
  });
}

export async function hasPortalAccess(token: string): Promise<boolean> {
  try {
    const raw = (await cookies()).get(cookieName(token))?.value;
    if (!raw) return false;
    const [exp, sig] = raw.split(".");
    if (!exp || !sig || Number(exp) < Date.now()) return false;
    const a = Buffer.from(sig, "hex");
    const b = Buffer.from(hmac(`access:${token}:${exp}`), "hex");
    return a.length === b.length && crypto.timingSafeEqual(a, b);
  } catch {
    return false;
  }
}