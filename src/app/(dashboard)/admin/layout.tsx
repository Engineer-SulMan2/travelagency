import { redirect } from "next/navigation";
import { headers } from "next/headers";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { DashboardShell } from "@/components/dashboard-shell";
import { ipMatches } from "@/lib/ip-allowlist";
import { getClientIp } from "@/lib/rate-limit";
import { canAccessPath } from "@/lib/permissions";

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const session = await auth();
  if (!session) redirect("/login");

  const user = await prisma.user.findUnique({ where: { id: session.user.id } });

  // Optional IP restriction for Agency Admins — also applies to sessions
  // that were already signed in when the restriction was turned on.
  if (user?.role === "AGENCY_ADMIN" && user.agencyId && process.env.DISABLE_IP_ALLOWLIST !== "true") {
    const ag = await prisma.agency.findUnique({ where: { id: user.agencyId }, select: { adminIpAllowlist: true } });
    const list = ag?.adminIpAllowlist ?? [];
    if (list.length > 0 && !ipMatches(await getClientIp(), list)) {
      return (
        <div className="flex min-h-screen items-center justify-center bg-slate-50 px-4 text-center">
          <div>
            <h1 className="mb-1 text-lg font-semibold text-slate-900">Access restricted</h1>
            <p className="text-sm text-slate-500">
              The admin area can only be used from your agency&apos;s approved network. Connect to the office network and refresh.
            </p>
          </div>
        </div>
      );
    }
  }

  // Admins control money and customer data, so an authenticator app (TOTP)
  // is mandatory. Until it's set up they can only reach the Security page.
  if (user && !user.totpEnabled) {
    const path = (await headers()).get("x-pathname") ?? "";
    if (!path.startsWith("/admin/security")) redirect("/admin/security?setup2fa=1");
  }

  const agency = user?.agencyId
    ? await prisma.agency.findUnique({ where: { id: user.agencyId }, select: { logoUrl: true } })
    : null;

  // Staff (restricted admins) only get the sections they were given. Read
  // fresh from the database so a change of access applies immediately.
  const perms: string[] | null = user?.role === "AGENCY_ADMIN" && user.restrictedAdmin ? user.permissions : null;
  const currentPath = (await headers()).get("x-pathname") ?? "";
  const allowed = canAccessPath(perms, currentPath);

  return (
    <DashboardShell
      role={session.user.role}
      userName={session.user.name ?? session.user.email ?? ""}
      avatarUrl={user?.image}
      logoUrl={agency?.logoUrl}
      permissions={perms}
    >
      {allowed ? (
        children
      ) : (
        <div className="mx-auto max-w-md py-16 text-center">
          <h1 className="mb-1 text-lg font-semibold text-slate-900">No access to this section</h1>
          <p className="text-sm text-slate-500">
            Your account doesn&apos;t include this part of the admin area. Ask your Agency Admin if you need it.
          </p>
        </div>
      )}
    </DashboardShell>
  );
}