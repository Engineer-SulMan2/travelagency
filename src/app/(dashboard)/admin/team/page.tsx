export const dynamic = "force-dynamic";

import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { getStaff } from "@/lib/actions/staff";
import { StaffManager } from "@/components/team/staff-manager";

export default async function TeamPage() {
  const session = await auth();
  if (!session) redirect("/login");

  // Only a full Agency Admin can manage staff; everyone else goes home.
  const staff = await getStaff();
  if (!staff) redirect("/admin");

  return (
    <div>
      <h1 className="mb-1 text-2xl font-semibold tracking-tight text-slate-900">Team</h1>
      <p className="mb-6 text-sm text-slate-500">
        Add staff who can use only the parts of the admin area you choose, and change what they can do at any time.
      </p>
      <StaffManager staff={staff} />
    </div>
  );
}
