import { NextResponse } from "next/server";
import { isCronAuthorized } from "@/lib/cron-auth";
import { runBirthdayReminders } from "@/lib/birthdays";

export const dynamic = "force-dynamic";

// Birthday reminders also run automatically inside the daily price-alerts
// cron (Vercel's free plan allows only 2 crons). This route lets you trigger
// them by hand or from an external scheduler:
//   curl -H "Authorization: Bearer $CRON_SECRET" https://thegmtportal.com/api/cron/birthdays
export async function GET(req: Request) {
  if (!isCronAuthorized(req)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  return NextResponse.json(await runBirthdayReminders());
}
