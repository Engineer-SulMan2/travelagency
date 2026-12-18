"use server";

import { z } from "zod";
import { revalidatePath } from "next/cache";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export type PriceAlertState = { error?: string; success?: boolean };

export type PriceAlertRow = {
  id: string;
  origin: string;
  destination: string;
  departDate: string;
  targetPrice: number;
  lastPrice: number | null;
  lastCheckedAt: string | null;
  active: boolean;
};

const MAX_ALERTS = 10;

const schema = z.object({
  origin: z.string().trim().length(3, "Use a 3-letter airport code").transform((v) => v.toUpperCase()),
  destination: z.string().trim().length(3, "Use a 3-letter airport code").transform((v) => v.toUpperCase()),
  departDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Choose a date"),
  targetPrice: z.coerce.number().positive("Enter a target price"),
});

export async function getMyPriceAlerts(): Promise<PriceAlertRow[]> {
  const session = await auth();
  if (!session) return [];
  const rows = await prisma.priceAlert.findMany({
    where: { userId: session.user.id },
    orderBy: { createdAt: "desc" },
  });
  return rows.map((r) => ({
    id: r.id,
    origin: r.origin,
    destination: r.destination,
    departDate: r.departDate,
    targetPrice: Number(r.targetPrice),
    lastPrice: r.lastPrice == null ? null : Number(r.lastPrice),
    lastCheckedAt: r.lastCheckedAt ? r.lastCheckedAt.toISOString() : null,
    active: r.active,
  }));
}

export async function addPriceAlert(
  _prev: PriceAlertState,
  formData: FormData
): Promise<PriceAlertState> {
  const session = await auth();
  if (!session) return { error: "Not authenticated" };

  const parsed = schema.safeParse({
    origin: formData.get("origin"),
    destination: formData.get("destination"),
    departDate: formData.get("departDate"),
    targetPrice: formData.get("targetPrice"),
  });
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Invalid input" };
  const d = parsed.data;

  if (d.origin === d.destination) return { error: "Origin and destination must be different" };
  if (d.departDate < new Date().toISOString().slice(0, 10)) return { error: "Choose a future date" };

  const count = await prisma.priceAlert.count({ where: { userId: session.user.id, active: true } });
  if (count >= MAX_ALERTS) return { error: `You can watch up to ${MAX_ALERTS} routes at a time` };

  const user = await prisma.user.findUnique({ where: { id: session.user.id }, select: { agencyId: true } });

  await prisma.priceAlert.create({
    data: {
      userId: session.user.id,
      agencyId: user?.agencyId ?? null,
      origin: d.origin,
      destination: d.destination,
      departDate: d.departDate,
      targetPrice: d.targetPrice,
    },
  });

  revalidatePath("/agent/alerts");
  revalidatePath("/admin/alerts");
  return { success: true };
}

export async function deletePriceAlert(id: string): Promise<PriceAlertState> {
  const session = await auth();
  if (!session) return { error: "Not authenticated" };
  await prisma.priceAlert.deleteMany({ where: { id, userId: session.user.id } });
  revalidatePath("/agent/alerts");
  revalidatePath("/admin/alerts");
  return { success: true };
}