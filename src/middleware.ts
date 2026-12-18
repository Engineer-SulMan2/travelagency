import NextAuth from "next-auth";
import { NextResponse } from "next/server";
import { authConfig } from "@/lib/auth.config";
import { canAccessPath } from "@/lib/permissions";

// A separate, Prisma-free NextAuth instance just for middleware — it only
// reads/verifies the JWT session cookie (no database access needed for
// that), so it's safe to run in the Edge Runtime.
const { auth } = NextAuth(authConfig);

const ADMIN_ROLES = ["SUPER_ADMIN", "AGENCY_ADMIN"];

export default auth((req) => {
  const { nextUrl } = req;
  const isLoggedIn = !!req.auth;
  const role = req.auth?.user?.role;

  const isAuthPage = nextUrl.pathname.startsWith("/login") || nextUrl.pathname.startsWith("/register");
  const isAdminArea = nextUrl.pathname.startsWith("/admin");
  const isAgentArea = nextUrl.pathname.startsWith("/agent");

  // Not logged in -> block dashboard areas
  if (!isLoggedIn && (isAdminArea || isAgentArea)) {
    const loginUrl = new URL("/login", nextUrl);
    loginUrl.searchParams.set("callbackUrl", nextUrl.pathname);
    return NextResponse.redirect(loginUrl);
  }

  // (Logged-in users hitting /login or /register are redirected by the
  // login/register layouts instead — they can check the session against the
  // database, which middleware can't. Doing it here caused a redirect loop
  // once a session could be revoked server-side.)
  void isAuthPage;

  // Sub-agent trying to reach admin-only area
  if (isAdminArea && !(ADMIN_ROLES as string[]).includes(role ?? "")) {
    return NextResponse.redirect(new URL("/agent", nextUrl));
  }

  // Restricted admins ("staff"): refuse writes (server actions are POSTs to the
  // page URL) into sections they were not given. Plain page views are NOT
  // redirected here - the admin layout shows a "no access" page instead, which
  // avoids redirect loops. Fresh permissions are re-checked in the layout and
  // in the sensitive actions themselves.
  const perms = (req.auth?.user as { perms?: string[] | null } | undefined)?.perms;
  if (isAdminArea && Array.isArray(perms) && req.method !== "GET" && !canAccessPath(perms, nextUrl.pathname)) {
    return new NextResponse("You don't have access to this section.", { status: 403 });
  }

  // Let server layouts know the path (used to enforce 2FA for admins).
  const requestHeaders = new Headers(req.headers);
  requestHeaders.set("x-pathname", nextUrl.pathname);
  return NextResponse.next({ request: { headers: requestHeaders } });
});

export const config = {
  matcher: ["/admin/:path*", "/agent/:path*", "/login", "/register"],
};