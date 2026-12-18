import { headers } from "next/headers";
import { prisma } from "@/lib/prisma";
import type { Prisma } from "@prisma/client";

type LogClient = typeof prisma | Prisma.TransactionClient;

async function requestIp(): Promise<string | null> {
  try {
    const h = await headers();
    const fwd = h.get("x-forwarded-for");
    return (fwd ? fwd.split(",")[0].trim() : h.get("x-real-ip")) || null;
  } catch {
    return null; // not inside a request (cron, script)
  }
}

export async function logActivity(
  client: LogClient,
  params: {
    actorId: string;
    agencyId?: string | null;
    action: string;
    description: string;
    // Optional structured data, e.g. { before: {...}, after: {...} }
    details?: Prisma.InputJsonValue;
  }
) {
  await client.activityLog.create({
    data: {
      actorId: params.actorId,
      agencyId: params.agencyId ?? null,
      action: params.action,
      description: params.description,
      ip: await requestIp(),
      ...(params.details !== undefined ? { details: params.details } : {}),
    },
  });
}
