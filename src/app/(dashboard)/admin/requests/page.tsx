import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { getAgencyChangeRequests } from "@/lib/actions/change-requests";
import { RequestsTable } from "@/components/requests/requests-table";

export default async function AdminRequestsPage() {
  const session = await auth();
  if (!session) redirect("/login");
  const rows = await getAgencyChangeRequests();

  return (
    <div>
      <h1 className="mb-1 text-2xl font-semibold tracking-tight text-slate-900">Change requests</h1>
      <p className="mb-6 text-sm text-slate-500">
        Amendment and cancellation requests from your sub-agents. Approving applies the penalty or refund to their wallet automatically.
      </p>
      <RequestsTable rows={rows} isAdmin />
    </div>
  );
}