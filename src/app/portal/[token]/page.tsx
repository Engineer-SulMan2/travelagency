import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { getTripSummaryData } from "@/lib/trip-summary-data";
import { TripSummary } from "@/components/invoice/trip-summary";
import { PortalUpload } from "@/components/portal/portal-upload";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "My booking", robots: { index: false, follow: false } };

export default async function PortalPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  if (!token || token.length > 64) notFound();

  const link = await prisma.portalLink.findUnique({
    where: { token },
    include: { documents: { select: { id: true, name: true, createdAt: true }, orderBy: { createdAt: "desc" } } },
  });
  if (!link || link.revokedAt) notFound();

  // The link stands in for the booking owner's login, so the same
  // authorization check used on the dashboard still applies.
  const data = await getTripSummaryData(link.productType.toLowerCase(), link.bookingId, {
    id: link.bookingOwnerId,
    role: "SUB_AGENT",
    agencyId: link.agencyId,
  });
  if (!data) notFound();

  return (
    <div className="min-h-screen bg-slate-50 px-4 py-10">
      <TripSummary data={data} />
      <PortalUpload token={token} uploaded={link.documents.map((d) => d.name)} />
    </div>
  );
}