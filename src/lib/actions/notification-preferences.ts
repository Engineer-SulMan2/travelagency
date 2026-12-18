"use server";

import { revalidatePath } from "next/cache";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import type { NotificationType } from "@prisma/client";
import { MUTABLE_TYPES } from "@/lib/notification-types";

const ALLOWED = new Set<string>(MUTABLE_TYPES.map((t) => t.type));

export async function getNotificationPreferences(): Promise<string[]> {
  const session = await auth();
  if (!session) return [];
  const u = await prisma.user.findUnique({
    where: { id: session.user.id },
    select: { mutedNotificationTypes: true },
  });
  return u?.mutedNotificationTypes ?? [];
}

export async function saveNotificationPreferences(muted: string[]) {
  const session = await auth();
  if (!session) return { error: "Not authenticated" };

  const clean = [...new Set(muted)].filter((t) => ALLOWED.has(t)) as NotificationType[];
  await prisma.user.update({
    where: { id: session.user.id },
    data: { mutedNotificationTypes: clean },
  });

  revalidatePath("/agent/settings");
  revalidatePath("/admin/settings");
  return { success: true };
}