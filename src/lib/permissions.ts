// Access areas an Agency Admin can grant to "staff" (restricted admins).
// Pure data + helpers, no database access, so it is safe in middleware and
// in client components.

export const PERMISSIONS = [
  { key: "DASHBOARD", label: "Dashboard", description: "The admin home page with totals" },
  { key: "BOOKINGS", label: "Bookings", description: "Flights, hotels, packages, tours, Umrah, group, visa, all bookings, price alerts" },
  { key: "APPROVALS", label: "Approvals & change requests", description: "Approve/reject bookings and amendment or cancellation requests" },
  { key: "CUSTOMERS", label: "Customers & inquiries", description: "Customers, inquiries, reminders, upcoming travel" },
  { key: "SUB_AGENTS", label: "Sub-agents", description: "View and manage sub-agents, their documents and security" },
  { key: "WALLET", label: "Wallet & payouts", description: "Adjust wallets, create payout batches" },
  { key: "ACCOUNTS", label: "Accounts & expenses", description: "Accounts export and expenses" },
  { key: "REPORTS", label: "Reports & leaderboard", description: "Sales reports and the leaderboard" },
  { key: "MARKUP", label: "Markup & commission", description: "Markup rules and commission tiers" },
  { key: "BRANCHES", label: "Branches", description: "Office branches" },
  { key: "SETTINGS", label: "Settings & package catalog", description: "Agency settings and managing the package catalog" },
  { key: "ACTIVITY", label: "Activity log", description: "The audit trail of who did what" },
] as const;

export type PermissionKey = (typeof PERMISSIONS)[number]["key"];
export const PERMISSION_KEYS: string[] = PERMISSIONS.map((p) => p.key);

export function sanitizePermissions(input: unknown): PermissionKey[] {
  if (!Array.isArray(input)) return [];
  return [...new Set(input.filter((k): k is PermissionKey => typeof k === "string" && PERMISSION_KEYS.includes(k)))];
}

// Longest matching prefix wins. "ALWAYS" = every admin account (needed for
// their own security/2FA). Anything under /admin that is NOT listed here is
// FULL-ACCESS ONLY - new pages are denied to staff until someone adds them.
const PATH_RULES: [string, PermissionKey | "ALWAYS"][] = [
  ["/admin/security", "ALWAYS"],
  ["/admin/bookings", "BOOKINGS"],
  ["/admin/flights", "BOOKINGS"],
  ["/admin/hotels", "BOOKINGS"],
  ["/admin/packages/manage", "SETTINGS"],
  ["/admin/packages", "BOOKINGS"],
  ["/admin/tours", "BOOKINGS"],
  ["/admin/umrah", "BOOKINGS"],
  ["/admin/group", "BOOKINGS"],
  ["/admin/visa", "BOOKINGS"],
  ["/admin/alerts", "BOOKINGS"],
  ["/admin/approvals", "APPROVALS"],
  ["/admin/requests", "APPROVALS"],
  ["/admin/customers", "CUSTOMERS"],
  ["/admin/inquiries", "CUSTOMERS"],
  ["/admin/reminders", "CUSTOMERS"],
  ["/admin/upcoming", "CUSTOMERS"],
  ["/admin/sub-agents", "SUB_AGENTS"],
  ["/admin/wallet", "WALLET"],
  ["/admin/payouts", "WALLET"],
  ["/admin/accounts", "ACCOUNTS"],
  ["/admin/expenses", "ACCOUNTS"],
  ["/admin/reports", "REPORTS"],
  ["/admin/leaderboard", "REPORTS"],
  ["/admin/markup", "MARKUP"],
  ["/admin/branches", "BRANCHES"],
  ["/admin/settings", "SETTINGS"],
  ["/admin/activity", "ACTIVITY"],
];

function matches(pathname: string, prefix: string) {
  return pathname === prefix || pathname.startsWith(prefix + "/");
}

export function permissionForPath(pathname: string): PermissionKey | "ALWAYS" | null {
  if (pathname === "/admin") return "DASHBOARD";
  let best: [string, PermissionKey | "ALWAYS"] | null = null;
  for (const rule of PATH_RULES) {
    if (matches(pathname, rule[0]) && (!best || rule[0].length > best[0].length)) best = rule;
  }
  return best ? best[1] : null; // null = full access only
}

/**
 * perms === null/undefined  -> not restricted (full access)
 * perms is an array          -> restricted: only what the list allows
 */
export function canAccessPath(perms: readonly string[] | null | undefined, pathname: string): boolean {
  if (!perms) return true;
  const need = permissionForPath(pathname);
  if (need === "ALWAYS") return true;
  if (need === null) return false;
  return perms.includes(need);
}
