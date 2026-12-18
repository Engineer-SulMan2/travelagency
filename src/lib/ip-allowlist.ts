// Pure helpers (client-safe): exact IPs and IPv4 CIDR ranges (e.g. 203.0.113.0/24).

function ipv4ToInt(ip: string): number | null {
  const p = ip.split(".");
  if (p.length !== 4) return null;
  let n = 0;
  for (const part of p) {
    if (!/^\d{1,3}$/.test(part)) return null;
    const v = Number(part);
    if (v > 255) return null;
    n = n * 256 + v;
  }
  return n;
}

export function isValidAllowEntry(entry: string): boolean {
  const e = entry.trim();
  if (!e) return false;
  if (e.includes("/")) {
    const [ip, bits] = e.split("/");
    const b = Number(bits);
    return ipv4ToInt(ip) !== null && Number.isInteger(b) && b >= 8 && b <= 32;
  }
  return ipv4ToInt(e) !== null || /^[0-9a-fA-F:]+$/.test(e) && e.includes(":");
}

export function ipMatches(ip: string, list: string[]): boolean {
  const target = ip.trim().toLowerCase();
  for (const raw of list) {
    const entry = raw.trim().toLowerCase();
    if (!entry) continue;
    if (!entry.includes("/")) {
      if (entry === target) return true;
      continue;
    }
    const [base, bitsStr] = entry.split("/");
    const baseInt = ipv4ToInt(base);
    const ipInt = ipv4ToInt(target);
    const bits = Number(bitsStr);
    if (baseInt === null || ipInt === null || !Number.isInteger(bits)) continue;
    const mask = bits === 0 ? 0 : (0xffffffff << (32 - bits)) >>> 0;
    if (((baseInt & mask) >>> 0) === ((ipInt & mask) >>> 0)) return true;
  }
  return false;
}