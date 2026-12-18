import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { recordWalletTransaction } from "@/lib/wallet";
import { verifySafepayWebhook } from "@/lib/safepay";
import { reportError, reportMessage } from "@/lib/monitoring";

export const dynamic = "force-dynamic";

// Sanity limits: a real top-up is never anywhere near these.
const MAX_BODY_CHARS = 100_000;
const MAX_TOPUP_PKR = 5_000_000;

// Safepay's source of truth for whether a top-up actually happened. The
// wallet is ONLY ever credited from here, never from the redirect back to
// our site — a closed tab, browser crash, or a shopper never returning at
// all still results in a correctly credited wallet as long as they paid.
//
// Response codes matter: 2xx tells Safepay "done, don't retry", so we only
// send it when the event was handled or can never succeed. A temporary
// failure (database down) returns 500 so Safepay retries later.
export async function POST(req: NextRequest) {
  const rawBody = await req.text();
  if (rawBody.length > MAX_BODY_CHARS) {
    return NextResponse.json({ error: "Payload too large" }, { status: 413 });
  }

  const signature = req.headers.get("X-SFPY-SIGNATURE");
  if (!verifySafepayWebhook(rawBody, signature)) {
    console.warn("[safepay-webhook] rejected: invalid or missing signature");
    return NextResponse.json({ error: "Invalid signature" }, { status: 401 });
  }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  let event: any;
  try {
    event = JSON.parse(rawBody);
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  // payment.failed and other event types are acknowledged but need no
  // action — nothing was ever credited for them in the first place.
  if (event?.type !== "payment.succeeded") {
    return NextResponse.json({ received: true });
  }

  const data = event.data ?? {};
  const tracker: unknown = data.tracker;
  const userId: unknown = data.metadata?.userId;
  const purpose: unknown = data.metadata?.purpose;

  if (typeof tracker !== "string" || !tracker || typeof userId !== "string" || !userId || purpose !== "WALLET_TOPUP") {
    // Not a wallet top-up we created (or malformed) — nothing to credit.
    return NextResponse.json({ received: true, ignored: true });
  }

  const lowestDenomination = Number(data.amount); // Safepay sends paisa
  const currency: unknown = data.currency;
  if (!Number.isFinite(lowestDenomination) || lowestDenomination <= 0 || (currency && currency !== "PKR")) {
    await reportMessage("Safepay webhook with unusable amount/currency", { tracker, amount: data.amount, currency }, "error");
    return NextResponse.json({ received: true, ignored: true });
  }

  const amountPkr = lowestDenomination / 100;
  if (amountPkr > MAX_TOPUP_PKR) {
    await reportMessage("Safepay top-up above sanity limit, NOT credited", { tracker, amountPkr }, "error");
    return NextResponse.json({ received: true, ignored: true });
  }

  try {
    const credited = await prisma.$transaction(async (tx) => {
      // Serialise concurrent deliveries of the SAME tracker. Without this,
      // two retries arriving together could both pass the "already
      // credited?" check below and credit the wallet twice.
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${tracker}))`;

      const existing = await tx.walletTransaction.findFirst({ where: { paymentReference: tracker } });
      if (existing) return "duplicate" as const;

      const user = await tx.user.findUnique({ where: { id: userId }, select: { id: true } });
      if (!user) return "no-user" as const;

      await recordWalletTransaction(tx, {
        userId,
        type: "CREDIT",
        reason: "TOPUP",
        amount: amountPkr,
        paymentMethod: "CARD",
        paymentReference: tracker,
        description: "Wallet top-up via Safepay",
      });
      return "credited" as const;
    });

    if (credited === "no-user") {
      // The customer paid but we have no account to credit. Retrying will
      // never fix that, so acknowledge — and make sure a human hears about it.
      await reportMessage("Safepay payment received for unknown user — needs manual refund/credit", { tracker, userId, amountPkr }, "error");
    }
  } catch (err) {
    await reportError(err, { where: "safepay-webhook", tracker, amountPkr });
    return NextResponse.json({ error: "Temporary failure, please retry" }, { status: 500 });
  }

  return NextResponse.json({ received: true });
}
