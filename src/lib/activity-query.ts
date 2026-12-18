import type { Prisma } from "@prisma/client";

// Shared by the Activity Log page and its CSV export.
export type ActivityFilters = { q?: string; action?: string; from?: string; to?: string };

const DATE = /^\d{4}-\d{2}-\d{2}$/;

export function buildActivityWhere(agencyId: string | null, f: Record<string, string | undefined>): Prisma.ActivityLogWhereInput {
  const where: Prisma.ActivityLogWhereInput = { agencyId };
  if (f.action) where.action = f.action;
  if (f.q) {
    where.OR = [
      { description: { contains: f.q, mode: "insensitive" } },
      { actor: { name: { contains: f.q, mode: "insensitive" } } },
      { ip: { contains: f.q } },
    ];
  }
  const createdAt: Prisma.DateTimeFilter = {};
  // Pakistan time day boundaries (UTC+5)
  if (f.from && DATE.test(f.from)) createdAt.gte = new Date(`${f.from}T00:00:00+05:00`);
  if (f.to && DATE.test(f.to)) createdAt.lte = new Date(`${f.to}T23:59:59.999+05:00`);
  if (createdAt.gte || createdAt.lte) where.createdAt = createdAt;
  return where;
}
