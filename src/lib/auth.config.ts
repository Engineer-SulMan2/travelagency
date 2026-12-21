import type { NextAuthConfig } from "next-auth";

export const authConfig: NextAuthConfig = {
  // 7 days (default was 30). Sessions can also be revoked server-side.
  session: { strategy: "jwt", maxAge: 60 * 60 * 24 * 7, updateAge: 60 * 60 * 24 },
  pages: {
    signIn: "/login",
  },
  providers: [],
  callbacks: {
    async jwt({ token, user }) {
      if (user) {
        token.id = user.id;
        token.role = (user as any).role;
        token.agencyId = (user as any).agencyId;
        token.parentId = (user as any).parentId;
        // null/undefined = full access; an array = restricted admin ("staff").
        token.perms = (user as any).perms ?? null;
      }
      return token;
    },
    async session({ session, token }) {
      if (session?.user && token) {
        session.user.id = (token.id as string) || token.sub || "";
        (session.user as any).role = token.role;
        (session.user as any).agencyId = token.agencyId;
        (session.user as any).parentId = token.parentId;
        (session.user as any).perms = token.perms ?? null;
      }
      return session;
    },
  },
};