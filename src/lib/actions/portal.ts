"use server";

import { randomBytes } from "crypto";
import { revalidatePath } from "next/cache";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { Role, type ProductType } from "@prisma/client";
import { headers } from "next/headers";
import { isWhatsAppConfigured, normalizePhone, sendWhatsAppTemplate, TEMPLATES } from "@/lib/whatsapp";

const ADMIN_ROLES = [Role.SUPER_ADMIN, Role.AGENCY_ADMIN];

export type PortalState = { error?: string; success?: boolean };

const MAX_FILE_DATA_LENGTH = 3_500_000; // ~2.5MB file as base64
const MAX_DOCS_PER_LINK = 6;
const ALLOWED_PREFIXES = [
  "data:image/jpeg;base64,",
  "data:image/png;base64,",
  "data:image/webp;base64,",
  "data:application/pdf;base64,",
];

async function currentMember() {
  const session = await auth();
  if (!session) return null;
  return prisma.user.findUnique({ where: { id: session.user.id } });
}

// Finds a booking and checks the signed-in user may manage it (owner, or an
// admin of the same agency).
async function loadOwnedBooking(type: ProductType, id: string) {
  const user = await currentMember();
  if (!user) return null;

  let rec: { userId: string; agencyId: string | null } | null = null;
  if (type === "FLIGHT") rec = await prisma.booking.findUnique({ where: { id }, select: { userId: true, agencyId: true } });
  else if (type === "HOTEL") rec = await prisma.hotelBooking.findUnique({ where: { id }, select: { userId: true, agencyId: true } });
  else if (type === "PACKAGE") rec = await prisma.packageBooking.findUnique({ where: { id }, select: { userId: true, agencyId: true } });
  else rec = await prisma.visaBooking.findUnique({ where: { id }, select: { userId: true, agencyId: true } });

  if (!rec) return null;
  const isAdmin = (ADMIN_ROLES as Role[]).includes(user.role);
  const ok = rec.userId === user.id || (isAdmin && rec.agencyId === user.agencyId);
  return ok ? { user, rec } : null;
}

function newToken() {
  return randomBytes(18).toString("base64url");
}

export async function getOrCreatePortalLink(
  type: ProductType,
  bookingId: string
): Promise<{ token?: string; error?: string }> {
  const found = await loadOwnedBooking(type, bookingId);
  if (!found) return { error: "Booking not found" };

  const existing = await prisma.portalLink.findUnique({
    where: { productType_bookingId: { productType: type, bookingId } },
  });

  if (existing && !existing.revokedAt) return { token: existing.token };

  if (existing) {
    const renewed = await prisma.portalLink.update({
      where: { id: existing.id },
      data: { token: newToken(), revokedAt: null },
    });
    return { token: renewed.token };
  }

  const created = await prisma.portalLink.create({
    data: {
      token: newToken(),
      productType: type,
      bookingId,
      bookingOwnerId: found.rec.userId,
      agencyId: found.rec.agencyId,
      createdById: found.user.id,
    },
  });
  return { token: created.token };
}

export async function revokePortalLink(type: ProductType, bookingId: string): Promise<PortalState> {
  const found = await loadOwnedBooking(type, bookingId);
  if (!found) return { error: "Booking not found" };

  await prisma.portalLink.updateMany({
    where: { productType: type, bookingId },
    data: { revokedAt: new Date() },
  });
  return { success: true };
}

export type PortalDocumentRow = {
  id: string;
  name: string;
  fileType: string;
  fileData: string;
  createdAt: string;
};

export async function getPortalDocuments(type: ProductType, bookingId: string): Promise<PortalDocumentRow[]> {
  const found = await loadOwnedBooking(type, bookingId);
  if (!found) return [];

  const link = await prisma.portalLink.findUnique({
    where: { productType_bookingId: { productType: type, bookingId } },
    include: { documents: { orderBy: { createdAt: "desc" } } },
  });
  if (!link) return [];

  return link.documents.map((d) => ({
    id: d.id,
    name: d.name,
    fileType: d.fileType,
    fileData: d.fileData,
    createdAt: d.createdAt.toISOString(),
  }));
}

export async function deletePortalDocument(documentId: string): Promise<PortalState> {
  const doc = await prisma.portalDocument.findUnique({ where: { id: documentId }, include: { link: true } });
  if (!doc) return { error: "Document not found" };
  const found = await loadOwnedBooking(doc.link.productType, doc.link.bookingId);
  if (!found) return { error: "Not authorized" };

  await prisma.portalDocument.delete({ where: { id: documentId } });
  return { success: true };
}

// PUBLIC — called from the customer portal with no login. The secret token
// is the only credential, so everything is validated tightly here.
export async function uploadPortalDocument(
  token: string,
  name: string,
  fileData: string
): Promise<PortalState> {
  if (!token || token.length > 64) return { error: "Invalid link" };

  const link = await prisma.portalLink.findUnique({
    where: { token },
    include: { _count: { select: { documents: true } } },
  });
  if (!link || link.revokedAt) return { error: "This link is no longer active" };

  const cleanName = name.trim().slice(0, 80);
  if (!cleanName) return { error: "Please name the document (e.g. Passport)" };

  const prefix = ALLOWED_PREFIXES.find((p) => fileData.startsWith(p));
  if (!prefix) return { error: "Only JPG, PNG, WEBP or PDF files are allowed" };
  if (fileData.length > MAX_FILE_DATA_LENGTH) return { error: "File is too large — keep it under 2.5MB" };
  if (link._count.documents >= MAX_DOCS_PER_LINK) {
    return { error: "Upload limit reached. Please contact your travel agent." };
  }

  const owner = await prisma.user.findUnique({
    where: { id: link.bookingOwnerId },
    select: { id: true, role: true },
  });

  await prisma.$transaction(async (tx) => {
    await tx.portalDocument.create({
      data: {
        linkId: link.id,
        name: cleanName,
        fileType: prefix.slice(5, prefix.indexOf(";")),
        fileData,
      },
    });
    if (owner) {
      const isAdmin = (ADMIN_ROLES as Role[]).includes(owner.role);
      await tx.notification.create({
        data: {
          userId: owner.id,
          type: "CUSTOMER_UPLOAD",
          title: "Customer uploaded a document",
          message: `A customer uploaded "${cleanName}" for a booking via the portal link.`,
          link: isAdmin ? "/admin/bookings" : "/agent/bookings",
        },
      });
    }
  });

  revalidatePath(`/portal/${token}`);
  return { success: true };
}


// Sends the portal link to the customer through the WhatsApp Business API
// and remembers their number, so the automatic travel reminder can reach
// them later.
export async function sendPortalOnWhatsApp(
  type: ProductType,
  bookingId: string,
  phone: string
): Promise<PortalState> {
  if (!isWhatsAppConfigured()) {
    return { error: "WhatsApp automation is not set up yet (missing WHATSAPP_TOKEN / WHATSAPP_PHONE_NUMBER_ID)." };
  }
  const found = await loadOwnedBooking(type, bookingId);
  if (!found) return { error: "Booking not found" };

  const to = normalizePhone(phone);
  if (!to) return { error: "Enter a valid number, e.g. 0300 1234567 or +92 300 1234567" };

  const linkRes = await getOrCreatePortalLink(type, bookingId);
  if (!linkRes.token) return { error: linkRes.error ?? "Could not create link" };

  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host");
  const proto = h.get("x-forwarded-proto") ?? "https";
  const url = `${proto}://${host}/portal/${linkRes.token}`;

  const [agency, ref] = await Promise.all([
    found.rec.agencyId ? prisma.agency.findUnique({ where: { id: found.rec.agencyId } }) : null,
    bookingRefOf(type, bookingId),
  ]);

  const sent = await sendWhatsAppTemplate(to, TEMPLATES.confirm(), [
    ref ?? "your booking",
    agency?.name ?? "Travel Agency",
    url,
  ]);
  if (!sent.ok) return { error: sent.error };

  await prisma.portalLink.update({
    where: { productType_bookingId: { productType: type, bookingId } },
    data: { customerPhone: to, reminderSentAt: null },
  });
  return { success: true };
}

async function bookingRefOf(type: ProductType, id: string): Promise<string | null> {
  const sel = { select: { bookingRef: true } };
  const r =
    type === "FLIGHT"
      ? await prisma.booking.findUnique({ where: { id }, ...sel })
      : type === "HOTEL"
        ? await prisma.hotelBooking.findUnique({ where: { id }, ...sel })
        : type === "PACKAGE"
          ? await prisma.packageBooking.findUnique({ where: { id }, ...sel })
          : await prisma.visaBooking.findUnique({ where: { id }, ...sel });
  return r?.bookingRef ?? null;
}