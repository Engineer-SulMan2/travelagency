import crypto from "crypto";

// App-level encryption for sensitive fields (passport numbers).
// Format: enc:v1:<iv>:<tag>:<ciphertext>  (AES-256-GCM, all base64url).
//
// DATA_ENCRYPTION_KEY = 32 random bytes as hex (64 chars) or base64.
// Generate one:  node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
// KEEP A BACKUP OF THE KEY — without it encrypted values cannot be recovered.
//
// Safe rollout: with no key set, values are stored as plain text (as before)
// and already-encrypted values show as "[encrypted]". Plain-text values are
// always readable, so existing data keeps working until it is migrated.

const PREFIX = "enc:v1:";

function getKey(): Buffer | null {
  const raw = process.env.DATA_ENCRYPTION_KEY;
  if (!raw) return null;
  const key = /^[0-9a-fA-F]{64}$/.test(raw) ? Buffer.from(raw, "hex") : Buffer.from(raw, "base64");
  if (key.length !== 32) {
    console.error("[field-crypto] DATA_ENCRYPTION_KEY must be 32 bytes (64 hex chars)");
    return null;
  }
  return key;
}

export function isEncrypted(v: string | null | undefined): boolean {
  return !!v && v.startsWith(PREFIX);
}

export function encryptField<T extends string | null | undefined>(value: T): T | string {
  if (value == null || value === "") return value;
  if (isEncrypted(value)) return value;
  const key = getKey();
  if (!key) return value; // not configured yet — keep working
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv("aes-256-gcm", key, iv);
  const ct = Buffer.concat([cipher.update(value as string, "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `${PREFIX}${iv.toString("base64url")}:${tag.toString("base64url")}:${ct.toString("base64url")}`;
}

export function decryptField<T extends string | null | undefined>(value: T): T | string {
  if (value == null || !isEncrypted(value)) return value;
  const key = getKey();
  if (!key) return "[encrypted]";
  try {
    const [iv, tag, ct] = (value as string).slice(PREFIX.length).split(":");
    const decipher = crypto.createDecipheriv("aes-256-gcm", key, Buffer.from(iv, "base64url"));
    decipher.setAuthTag(Buffer.from(tag, "base64url"));
    return Buffer.concat([decipher.update(Buffer.from(ct, "base64url")), decipher.final()]).toString("utf8");
  } catch {
    return "[unreadable]";
  }
}

// Searchable fingerprint: lets us find a customer by exact passport number
// without keeping the number readable. Normalised (trim + upper-case).
export function blindIndex(value: string | null | undefined): string | null {
  if (!value) return null;
  const secret = process.env.DATA_ENCRYPTION_KEY || process.env.AUTH_SECRET || process.env.NEXTAUTH_SECRET;
  if (!secret) return null;
  return crypto.createHmac("sha256", `idx:${secret}`).update(value.trim().toUpperCase()).digest("hex");
}
