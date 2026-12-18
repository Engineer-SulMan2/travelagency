"use server";

import { randomBytes } from "crypto";
import { revalidatePath } from "next/cache";
import { auth } from "@/lib/auth";
import { encryptField, decryptField } from "@/lib/field-crypto";
import { prisma } from "@/lib/prisma";
import { Role, type ProductType } from "@prisma/client";
import { headers } from "next/headers";
import { rateLimit, getClientIp, tooManyMessage } from "@/lib/rate-limit";
import { validateDataUrl } from "@/lib/upload-validation";
import { hashPin, pinMatches, grantPortalAccess, hasPortalAccess } from "@/lib/portal-access";
import { isWhatsAppConfigured, normalizePhone, sendWhatsAppTemplate, TEMPLATES } from "@/lib/whatsapp";

const ADMIN_ROLES = [Role.SUPER_ADMIN, Role.AGENCY_ADMIN];

export type PortalState = { error?: string; success?: boolean };

const MAX_FILE_DATA_LENGTH = 3_500_000; // ~2.5MB file as base64
const MAX_DOCS_PER_LINK = 6;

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

const DEFAULT_EXPIRY_DAYS = 90;
function defaultExpiry() {
  return new Date(Date.now() + DEFAULT_EXPIRY_DAYS * 24 * 60 * 60 * 1000);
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
      data: { token: newToken(), revokedAt: null, pinHash: null, expiresAt: defaultExpiry() },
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
      expiresAt: defaultExpiry(),
    },
  });
  return { token: created.token };
}

export type PortalSecurity = { hasPin: boolean; expiresAt: string | null };

export async function getPortalSecurity(type: ProductType, bookingId: string): Promise<PortalSecurity | null> {
  const found = await loadOwnedBooking(type, bookingId);
  if (!found) return null;
  const link = await prisma.portalLink.findUnique({
    where: { productType_bookingId: { productType: type, bookingId } },
    select: { pinHash: true, expiresAt: true },
  });
  if (!link) return null;
  return { hasPin: !!link.pinHash, expiresAt: link.expiresAt ? link.expiresAt.toISOString() : null };
}

// pin: "" removes the PIN, undefined leaves it. expiryDays: 0 = never, undefined leaves it.
export async function setPortalSecurity(
  type: ProductType,
  bookingId: string,
  opts: { pin?: string; expiryDays?: number }
): Promise<PortalState> {
  const found = await loadOwnedBooking(type, bookingId);
  if (!found) return { error: "Booking not found" };

  const link = await prisma.portalLink.findUnique({
    where: { productType_bookingId: { productType: type, bookingId } },
  });
  if (!link) return { error: "Create the link first" };

  const data: { pinHash?: string | null; expiresAt?: Date | null } = {};

  if (opts.pin !== undefined) {
    if (opts.pin === "") data.pinHash = null;
    else if (!/^\d{4,8}$/.test(opts.pin)) return { error: "PIN must be 4 to 8 digits" };
    else data.pinHash = hashPin(link.token, opts.pin);
  }
  if (opts.expiryDays !== undefined) {
    if (!Number.isInteger(opts.expiryDays) || opts.expiryDays < 0 || opts.expiryDays > 365) {
      return { error: "Invalid expiry" };
    }
    data.expiresAt = opts.expiryDays === 0 ? null : new Date(Date.now() + opts.expiryDays * 24 * 60 * 60 * 1000);
  }

  await prisma.portalLink.update({ where: { id: link.id }, data });
  return { success: true };
}

// PUBLIC — the customer types the PIN on the portal.
export async function unlockPortal(token: string, pin: string): Promise<PortalState> {
  if (!token || token.length > 64 || !/^\d{4,8}$/.test(pin)) return { error: "Enter your PIN" };

  const ip = await getClientIp();
  const perIp = await rateLimit(`portal-pin:${token}:${ip}`, 5, 600);
  if (!perIp.ok) return { error: tooManyMessage(perIp) };
  const perLink = await rateLimit(`portal-pin-link:${token}`, 20, 3600);
  if (!perLink.ok) return { error: tooManyMessage(perLink) };

  const link = await prisma.portalLink.findUnique({ where: { token } });
  if (!link || link.revokedAt || (link.expiresAt && link.expiresAt < new Date())) {
    return { error: "This link is no longer active" };
  }
  if (!link.pinHash) return { success: true };
  if (!pinMatches(token, pin, link.pinHash)) return { error: "Incorrect PIN" };

  await grantPortalAccess(token);
  return { success: true };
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
    fileData: decryptField(d.fileData),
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

  const limited = await rateLimit(`portal-upload:${token}:${await getClientIp()}`, 20, 600);
  if (!limited.ok) return { error: tooManyMessage(limited) };

  const link = await prisma.portalLink.findUnique({
    where: { token },
    include: { _count: { select: { documents: true } } },
  });
  if (!link || link.revokedAt || (link.expiresAt && link.expiresAt < new Date())) {
    return { error: "This link is no longer active" };
  }
  if (link.pinHash && !(await hasPortalAccess(token))) return { error: "Please enter your PIN first" };

  const cleanName = name.trim().slice(0, 80);
  if (!cleanName) return { error: "Please name the document (e.g. Passport)" };

  if (typeof fileData !== "string" || fileData.length > MAX_FILE_DATA_LENGTH) {
    return { error: "File is too large — keep it under 2.5MB" };
  }
  const check = validateDataUrl(fileData);
  if (!check.ok) return { error: check.error };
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
        fileType: check.mime,
        fileData: encryptField(fileData),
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
