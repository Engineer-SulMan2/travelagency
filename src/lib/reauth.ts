import bcrypt from "bcryptjs";
import { prisma } from "@/lib/prisma";
import { rateLimit, tooManyMessage } from "@/lib/rate-limit";

// Sensitive actions (wallet adjustments, payouts, deleting users) ask the
// signed-in admin for their password again, so a stolen/unattended session
// can't move money on its own. Returns an error string, or null when OK.
export async function checkPassword(userId: string, password: unknown): Promise<string | null> {
  if (typeof password !== "string" || !password) return "Enter your password to confirm this action";

  const limited = await rateLimit(`reauth:${userId}`, 5, 600);
  if (!limited.ok) return tooManyMessage(limited);

  const user = await prisma.user.findUnique({ where: { id: userId }, select: { password: true } });
  if (!user?.password) return "Password confirmation is not available for this account";

  const ok = await bcrypt.compare(password, user.password);
  return ok ? null : "Incorrect password";
}