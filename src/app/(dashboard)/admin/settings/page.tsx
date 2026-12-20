import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import {
  updateProfilePicture,
  removeProfilePicture,
  updateAgencyLogo,
  removeAgencyLogo,
  updateAgencyStamp,
  removeAgencyStamp,
} from "@/lib/actions/profile";
import { AvatarUpload } from "@/components/settings/avatar-upload";
import { EditProfileForm } from "@/components/settings/edit-profile-form";
import { AgencyInfoForm } from "@/components/settings/agency-info-form";
import { SettingsShell, SettingsCard } from "@/components/settings/settings-shell";
import { NotificationPreferences } from "@/components/settings/notification-preferences";

export default async function AdminSettingsPage() {
  const session = await auth();
  if (!session) redirect("/login");

  const user = await prisma.user.findUnique({ where: { id: session.user.id } });
  if (!user) redirect("/login");

  const agency = user.agencyId
    ? await prisma.agency.findUnique({ where: { id: user.agencyId } })
    : null;

  const sections = agency
    ? [
        { id: "profile", label: "Profile", group: "Account" },
        { id: "notifications", label: "Notifications", group: "Account" },
        { id: "branding", label: "Branding", group: "Agency" },
        { id: "business", label: "Business & policies", group: "Agency" },
      ]
    : [
        { id: "profile", label: "Profile", group: "Account" },
        { id: "notifications", label: "Notifications", group: "Account" },
      ];

  const panels: Record<string, React.ReactNode> = {
    profile: (
      <div className="space-y-5">
        <EditProfileForm name={user.name} email={user.email} />
        <SettingsCard title="Profile picture" description="Shown next to your name across the portal.">
          <AvatarUpload
            currentUrl={user.image}
            action={updateProfilePicture}
            onRemove={removeProfilePicture}
            fallbackLabel={user.name.charAt(0).toUpperCase()}
          />
        </SettingsCard>
      </div>
    ),
    notifications: <NotificationPreferences />,
  };

  if (agency) {
    panels.branding = (
      <div className="space-y-5">
        <SettingsCard title="Agency logo" description="Shown at the top of the sidebar for everyone in your agency.">
          <AvatarUpload
            currentUrl={agency.logoUrl}
            action={updateAgencyLogo}
            onRemove={removeAgencyLogo}
            shape="square"
            fallbackLabel={agency.name.charAt(0).toUpperCase()}
          />
        </SettingsCard>
        <SettingsCard title="Invoice stamp / signature" description="Shown on printed invoices, next to the total.">
          <AvatarUpload
            currentUrl={agency.stampUrl}
            action={updateAgencyStamp}
            onRemove={removeAgencyStamp}
            shape="square"
            fallbackLabel="—"
          />
        </SettingsCard>
      </div>
    );

    panels.business = (
      <AgencyInfoForm
        businessHours={agency.businessHours ?? ""}
        termsAndConditions={agency.termsAndConditions ?? ""}
        approvalThreshold={Number(agency.approvalThreshold)}
        currency={agency.currency}
        taxId={agency.taxId ?? ""}
        flightCancellationPolicy={agency.flightCancellationPolicy ?? ""}
        hotelCancellationPolicy={agency.hotelCancellationPolicy ?? ""}
        packageCancellationPolicy={agency.packageCancellationPolicy ?? ""}
        visaCancellationPolicy={agency.visaCancellationPolicy ?? ""}
      />
    );
  }

  return (
    <SettingsShell
      subtitle="Manage your profile, agency branding and business rules."
      userName={user.name}
      roleLabel={user.role === "SUPER_ADMIN" ? "Super Admin" : "Agency Admin"}
      sections={sections}
      panels={panels}
    />
  );
}
