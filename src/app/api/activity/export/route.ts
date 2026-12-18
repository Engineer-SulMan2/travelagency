import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { Role } from "@prisma/client";
import { buildActivityWhere } from "@/lib/activity-query";
import { hasAdminPermission } from "@/lib/permission-check";

export const dynamic = "force-dynamic";

const csvCell = (v: string) => `"${v.replace(/"/g, '""')}"`;
// Spreadsheet apps run cells starting with = + - @ as formulas — neutralise.
const safe = (v: string) => (/^[=+\-@]/.test(v) ? `'${v}` : v);

export async function GET(req: Request) {
  const session = await auth();
  if (!session || !([Role.SUPER_ADMIN, Role.AGENCY_ADMIN] as Role[]).includes(session.user.role as Role)) {
    return NextResponse.json({ error: "Not authorized" }, { status: 403 });
  }
  const admin = await prisma.user.findUnique({ where: { id: session.user.id } });
  if (!admin || !(await hasAdminPermission(admin.id, "ACTIVITY"))) {
    return NextResponse.json({ error: "Not authorized" }, { status: 403 });
  }

  const url = new URL(req.url);
  const where = buildActivityWhere(admin.agencyId, Object.fromEntries(url.searchParams));

  const logs = await prisma.activityLog.findMany({
    where,
    orderBy: { createdAt: "desc" },
    take: 5000,
    include: { actor: { select: { name: true } } },
  });

  const lines = [
    ["Date (PKT)", "Action", "By", "Description", "IP", "Details"].join(","),
    ...logs.map((l) =>
      [
        l.createdAt.toLocaleString("en-GB", { timeZone: "Asia/Karachi" }),
        l.action,
        l.actor.name,
        l.description,
        l.ip ?? "",
        l.details ? JSON.stringify(l.details) : "",
      ]
        .map((c) => csvCell(safe(String(c))))
        .join(",")
    ),
  ];

  return new NextResponse("\uFEFF" + lines.join("\n"), {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="activity-log-${new Date().toISOString().slice(0, 10)}.csv"`,
      "Cache-Control": "no-store",
    },
  });
}
