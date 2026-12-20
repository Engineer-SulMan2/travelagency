import { decryptField } from "@/lib/field-crypto";
import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { updateProfilePicture } from "@/lib/actions/profile";
import { AvatarUpload } from "@/components/settings/avatar-upload";
import { EditProfileForm } from "@/components/settings/edit-profile-form";
import { MyDocumentsSection } from "@/components/settings/my-documents-section";
import { DeleteAccountSection } from "@/components/settings/delete-account-section";
import { SettingsShell, SettingsCard } from "@/components/settings/settings-shell";
import { NotificationPreferences } from "@/components/settings/notification-preferences";

export default async function AgentSettingsPage() {
  const session = await auth();
  if (!session) redirect("/login");

  const [user, documents] = await Promise.all([
    prisma.user.findUnique({ where: { id: session.user.id } }),
    prisma.subAgentDocument.findMany({ where: { userId: session.user.id }, orderBy: { createdAt: "desc" } }),
  ]);
  if (!user) redirect("/login");

  const sections = [
    { id: "profile", label: "Profile", group: "Your account" },
    { id: "documents", label: "My documents", group: "Your account" },
    { id: "notifications", label: "Notifications", group: "Your account" },
    { id: "danger", label: "Delete account", group: "Your account" },
  ];

  const panels: Record<string, React.ReactNode> = {
    profile: (
      <div className="space-y-5">
        <EditProfileForm name={user.name} email={user.email} />
        <SettingsCard title="Profile picture" description="Shown next to your name on bookings.">
          <AvatarUpload
            currentUrl={user.image}
            action={updateProfilePicture}
            fallbackLabel={user.name.charAt(0).toUpperCase()}
          />
        </SettingsCard>
      </div>
    ),
    documents: (
      <MyDocumentsSection
        documents={documents.map((d) => ({
          id: d.id,
          name: d.name,
          fileType: d.fileType,
          fileData: decryptField(d.fileData),
          createdAt: d.createdAt.toISOString(),
        }))}
      />
    ),
    notifications: <NotificationPreferences />,
    danger: <DeleteAccountSection />,
  };

  return (
    <SettingsShell
      subtitle="Manage your profile."
      userName={user.name}
      roleLabel="Sub-agent"
      sections={sections}
      panels={panels}
    />
  );
}
