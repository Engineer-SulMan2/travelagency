import { prisma } from "@/lib/prisma";

// Today's month/day in Pakistan time.
function todayKarachi() {
  const k = new Date(Date.now() + 5 * 60 * 60 * 1000);
  return { month: k.getUTCMonth() + 1, day: k.getUTCDate() };
}

// Notifies the user who created each customer whose birthday is today.
// Safe to run more than once a day: a customer is only announced once per ~20h.
export async function runBirthdayReminders() {
  const { month, day } = todayKarachi();

  const customers = await prisma.customer.findMany({
    where: { dateOfBirth: { not: null } },
    select: { id: true, fullName: true, createdById: true, dateOfBirth: true, createdBy: { select: { role: true } } },
  });

  const today = customers.filter((c) => {
    const d = c.dateOfBirth!;
    return d.getUTCMonth() + 1 === month && d.getUTCDate() === day;
  });

  const since = new Date(Date.now() - 20 * 60 * 60 * 1000);
  let notified = 0;

  for (const c of today) {
    const title = `Birthday today: ${c.fullName}`;
    const already = await prisma.notification.findFirst({
      where: { userId: c.createdById, type: "CUSTOMER_BIRTHDAY", title, createdAt: { gte: since } },
      select: { id: true },
    });
    if (already) continue;

    const isAdmin = c.createdBy.role === "SUPER_ADMIN" || c.createdBy.role === "AGENCY_ADMIN";
    await prisma.notification.create({
      data: {
        userId: c.createdById,
        type: "CUSTOMER_BIRTHDAY",
        title,
        message: `${c.fullName} has a birthday today. A quick greeting is a good chance to win repeat business.`,
        link: isAdmin ? "/admin/customers" : "/agent/customers",
      },
    });
    notified++;
  }

  return { withBirthday: today.length, notified };
}