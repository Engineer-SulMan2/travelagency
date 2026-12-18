import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { getMyPriceAlerts } from "@/lib/actions/price-alerts";
import { PriceAlertsManager } from "@/components/alerts/price-alerts-manager";

export default async function PriceAlertsPage() {
  const session = await auth();
  if (!session) redirect("/login");
  const alerts = await getMyPriceAlerts();

  return (
    <div>
      <h1 className="mb-1 text-2xl font-semibold tracking-tight text-slate-900">Price alerts</h1>
      <p className="mb-6 text-sm text-slate-500">
        Watch a flight route and get notified when the fare drops to your target.
      </p>
      <PriceAlertsManager alerts={alerts} />
    </div>
  );
}