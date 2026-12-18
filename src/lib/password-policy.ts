import crypto from "crypto";

// Rules for choosing a NEW password (sign-up, change, reset, admin-created accounts).
// Existing passwords keep working; this only applies when one is being set.

export const MIN_PASSWORD_LENGTH = 8;

const COMMON = new Set([
  "password", "password1", "password12", "password123", "passw0rd", "p@ssw0rd", "p@ssword",
  "12345678", "123456789", "1234567890", "87654321", "11111111", "00000000", "12341234",
  "qwerty123", "qwertyui", "qwertyuiop", "1q2w3e4r", "iloveyou", "admin123", "administrator",
  "welcome1", "welcome123", "letmein1", "abc12345", "abcd1234", "changeme", "test1234",
  "pakistan1", "pakistan123", "karachi123", "lahore123", "islamabad123", "travel123", "agency123",
  "travelagency", "umrah123", "bismillah", "allah123", "muhammad123",
]);

function isTrivial(pw: string): boolean {
  if (/^(.)\1+$/.test(pw)) return true; // aaaaaaaa
  const digitsOnly = /^\d+$/.test(pw);
  if (digitsOnly) {
    const asc = "01234567890123456789";
    const desc = "98765432109876543210";
    if (asc.includes(pw) || desc.includes(pw)) return true;
  }
  return false;
}

/**
 * Pwned Passwords (haveibeenpwned.com): we send only the first 5 characters
 * of the password's SHA-1, never the password. Returns true when it appears
 * in known breaches. If the service is unreachable it returns false (never
 * blocks a sign-up because of someone else's outage).
 */
export async function isPasswordPwned(password: string): Promise<boolean> {
  try {
    const sha1 = crypto.createHash("sha1").update(password).digest("hex").toUpperCase();
    const prefix = sha1.slice(0, 5);
    const suffix = sha1.slice(5);
    const res = await fetch(`https://api.pwnedpasswords.com/range/${prefix}`, {
      headers: { "Add-Padding": "true" },
      signal: AbortSignal.timeout(2500),
    });
    if (!res.ok) return false;
    const text = await res.text();
    for (const line of text.split("\n")) {
      const [hash, count] = line.trim().split(":");
      if (hash === suffix && Number(count) > 0) return true;
    }
    return false;
  } catch {
    return false;
  }
}

/** Returns an error message, or null if the password is acceptable. */
export async function validateNewPassword(
  password: string,
  context?: { email?: string | null; name?: string | null }
): Promise<string | null> {
  if (password.length < MIN_PASSWORD_LENGTH) return `Password must be at least ${MIN_PASSWORD_LENGTH} characters`;
  if (password.length > 128) return "Password is too long (max 128 characters)";

  const lower = password.toLowerCase();
  if (COMMON.has(lower) || isTrivial(password)) return "That password is too easy to guess. Choose a less common one.";

  const local = context?.email?.split("@")[0]?.toLowerCase();
  if (local && local.length >= 4 && lower.includes(local)) return "Your password shouldn't contain your email address.";
  for (const part of (context?.name ?? "").toLowerCase().split(/\s+/)) {
    if (part.length >= 4 && lower.includes(part)) return "Your password shouldn't contain your name.";
  }

  if (await isPasswordPwned(password)) {
    return "That password has appeared in a public data breach. Please choose a different one.";
  }
  return null;
}
