import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { getMyChangeRequests } from "@/lib/actions/change-requests";
import { RequestsTable } from "@/components/requests/requests-table";

export default async function AgentRequestsPage() {
  const session = await auth();
  if (!session) redirect("/login");
  const rows = await getMyChangeRequests();

  return (
    <div>
      <h1 className="mb-1 text-2xl font-semibold tracking-tight text-slate-900">My requests</h1>
      <p className="mb-6 text-sm text-slate-500">
        Amendment and cancellation requests you sent to your admin, and what they decided.
      </p>
      <RequestsTable rows={rows} isAdmin={false} />
    </div>
  );
}