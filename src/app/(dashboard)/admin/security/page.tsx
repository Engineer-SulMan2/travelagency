import { auth } from "@/lib/auth";
import { ChangePasswordForm } from "@/components/security/change-password-form";
import { AuthenticatorSetup } from "@/components/security/authenticator-setup";
import { SecurityPanel } from "@/components/security/security-panel";
import { TeamSecurityPanel } from "@/components/security/team-security-panel";
import { ActiveSessions } from "@/components/security/active-sessions";
import { IpAllowlist } from "@/components/security/ip-allowlist";
import { getAdminPermissions } from "@/lib/permission-check";

export default async function AdminSecurityPage({
  searchParams,
}: {
  searchParams: Promise<{ setup2fa?: string }>;
}) {
  const { setup2fa } = await searchParams;
  const session = await auth();
  const isSuperAdmin = session?.user.role === "SUPER_ADMIN";
  // Staff (restricted admins) only manage their own account here.
  const perms = session ? await getAdminPermissions(session.user.id) : [];
  const isFull = perms === null;
  const canSeeTeam = isFull || (perms?.includes("SUB_AGENTS") ?? false);

  return (
    <div>
      <h1 className="mb-1 text-2xl font-semibold tracking-tight text-slate-900">Security</h1>
      <p className="mb-6 text-sm text-slate-500">
        Change your password, manage trusted devices, and review sign-in activity across your agency.
      </p>
      {setup2fa && (
        <div className="mb-4 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
          For your agency&apos;s safety, admin accounts must use an authenticator app. Set it up below to continue.
        </div>
      )}
      <div className="mb-4">
        <ChangePasswordForm />
      </div>
      <div className="mb-4">
        <AuthenticatorSetup />
      </div>
      <div className="mb-4">
        <ActiveSessions />
      </div>
      <div className="mb-4">
        <SecurityPanel />
      </div>
      {session?.user.role === "AGENCY_ADMIN" && isFull && (
        <div className="mb-4">
          <IpAllowlist />
        </div>
      )}
      {!isSuperAdmin && canSeeTeam && <TeamSecurityPanel />}
    </div>
  );
}