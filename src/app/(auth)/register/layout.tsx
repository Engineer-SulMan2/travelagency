import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";

// Already signed in (and the session is still valid in the database)?
// Send them to their dashboard instead of showing the form again.
export default async function AuthPageLayout({ children }: { children: React.ReactNode }) {
  const session = await auth();
  if (session?.user) {
    const role = (session.user as { role?: string }).role ?? "";
    redirect(["SUPER_ADMIN", "AGENCY_ADMIN"].includes(role) ? "/admin" : "/agent");
  }
  return <>{children}</>;
}