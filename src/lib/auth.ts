import NextAuth from "next-auth";
import Credentials from "next-auth/providers/credentials";
import { PrismaAdapter } from "@auth/prisma-adapter";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { headers } from "next/headers";
import { prisma } from "@/lib/prisma";
import { authConfig } from "@/lib/auth.config";
import { hasValidLoginTicket, clearLoginTicket } from "@/lib/login-ticket";

const credentialsSchema = z.object({
  email: z.string().email(),
  password: z.string().min(6),
});

export const { handlers, signIn, signOut, auth } = NextAuth({
  ...authConfig,
  trustHost: true,
  secret: process.env.AUTH_SECRET || process.env.NEXTAUTH_SECRET,
  adapter: PrismaAdapter(prisma) as any,
  callbacks: {
    ...authConfig.callbacks,
    async jwt(params) {
      const token: any = await authConfig.callbacks!.jwt!(params as any);

      // Fresh sign-in: register this session so it can be listed / revoked.
      if (params.user) {
        try {
          const h = await headers();
          const fwd = h.get("x-forwarded-for");
          const row = await prisma.activeSession.create({
            data: {
              userId: params.user.id as string,
              userAgent: h.get("user-agent")?.slice(0, 300) ?? null,
              ip: (fwd ? fwd.split(",")[0].trim() : h.get("x-real-ip")) ?? null,
            },
          });
          token.sid = row.id;
        } catch (err) {
          console.error("[auth] could not record session:", err);
        }
        return token;
      }

      // Sessions created before this feature have no sid — leave them alone.
      if (!token.sid) return token;

      // Returning null ends the session (revoked, or user deleted).
      const row = await prisma.activeSession.findUnique({ where: { id: token.sid as string } });
      if (!row || row.revokedAt) return null;
      if (Date.now() - row.lastSeenAt.getTime() > 5 * 60 * 1000) {
        prisma.activeSession.update({ where: { id: row.id }, data: { lastSeenAt: new Date() } }).catch(() => {});
      }
      return token;
    },
    async session(params) {
      const session: any = await authConfig.callbacks!.session!(params as any);
      if (session?.user && (params as any).token?.sid) session.user.sid = (params as any).token.sid;
      return session;
    },
  },
  providers: [
    Credentials({
      name: "credentials",
      credentials: {
        email: { label: "Email", type: "email" },
        password: { label: "Password", type: "password" },
      },
      async authorize(rawCredentials) {
        const parsed = credentialsSchema.safeParse(rawCredentials);
        if (!parsed.success) return null;

        const { email, password } = parsed.data;

        const user = await prisma.user.findUnique({ where: { email } });
        if (!user || !user.password) return null;

        if (user.status !== "ACTIVE") {
          throw new Error(
            user.status === "PENDING"
              ? "Your account is awaiting admin approval."
              : "Account is not active. Contact your agency admin."
          );
        }

        if (user.agencyId) {
          const agency = await prisma.agency.findUnique({ where: { id: user.agencyId } });
          if (agency && !agency.isActive) {
            throw new Error("Your agency has been suspended. Contact platform support.");
          }
        }

        const isValid = await bcrypt.compare(password, user.password);
        if (!isValid) return null;

        // Second factor must have been passed first (see requestLoginOtp /
        // verifyLoginOtp). Without this, calling signIn() directly would
        // skip OTP/2FA completely.
        if (!(await hasValidLoginTicket(user.id))) return null;
        await clearLoginTicket();

        return {
          id: user.id,
          name: user.name,
          email: user.email,
          role: user.role,
          agencyId: user.agencyId,
          parentId: user.parentId,
          perms: user.role === "AGENCY_ADMIN" && user.restrictedAdmin ? user.permissions : null,
        };
      },
    }),
  ],
});