import crypto from "crypto";
import { cookies } from "next/headers";

// A short-lived, signed "this user just passed the 2nd factor" cookie.
// authorize() in auth.ts refuses to create a session without it, so calling
// signIn() directly (skipping the OTP page) no longer works.

export const LOGIN_TICKET_COOKIE = "login_ticket";
const TTL_SEC = 120;

function secret() {
  const s = process.env.AUTH_SECRET || process.env.NEXTAUTH_SECRET;
  if (!s) throw new Error("AUTH_SECRET is not set");
  return s;
}

function sign(payload: string) {
  return crypto.createHmac("sha256", secret()).update(payload).digest("hex");
}

export async function issueLoginTicket(userId: string) {
  const exp = Date.now() + TTL_SEC * 1000;
  const payload = `${userId}.${exp}`;
  const store = await cookies();
  store.set(LOGIN_TICKET_COOKIE, `${payload}.${sign(payload)}`, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: TTL_SEC,
  });
}

export async function hasValidLoginTicket(userId: string): Promise<boolean> {
  try {
    const store = await cookies();
    const raw = store.get(LOGIN_TICKET_COOKIE)?.value;
    if (!raw) return false;
    const parts = raw.split(".");
    if (parts.length !== 3) return false;
    const [uid, exp, sig] = parts;
    if (uid !== userId || Number(exp) < Date.now()) return false;
    const expected = sign(`${uid}.${exp}`);
    const a = Buffer.from(sig, "hex");
    const b = Buffer.from(expected, "hex");
    return a.length === b.length && crypto.timingSafeEqual(a, b);
  } catch {
    return false;
  }
}

export async function clearLoginTicket() {
  try {
    (await cookies()).delete(LOGIN_TICKET_COOKIE);
  } catch {
    // not allowed in this context — the ticket expires in 2 minutes anyway
  }
}