import { NextRequest, NextResponse } from "next/server";
import { reportError } from "@/lib/monitoring";

// Sends one harmless test error to Sentry so you can confirm the setup works.
//   curl -H "Authorization: Bearer $CRON_SECRET" https://thegmtportal.com/api/admin/sentry-test
export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const secret = process.env.CRON_SECRET;
  if (!secret || req.headers.get("authorization") !== `Bearer ${secret}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  await reportError(new Error("Sentry test error (safe to ignore)"), { source: "sentry-test" });

  return NextResponse.json({
    sent: true,
    dsnConfigured: Boolean(process.env.SENTRY_DSN ?? process.env.NEXT_PUBLIC_SENTRY_DSN),
  });
}
