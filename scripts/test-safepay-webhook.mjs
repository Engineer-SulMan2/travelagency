// Sends a fake (but correctly signed) Safepay "payment.succeeded" event to
// check the webhook. USE A TEST SUB-AGENT ACCOUNT: a valid event really
// credits that wallet.
//
//   SAFEPAY_WEBHOOK_SECRET=xxxx node scripts/test-safepay-webhook.mjs https://thegmtportal.com <userId> [amountPaisa]
//
// Expected:
//   1) wrong signature      -> 401
//   2) valid event          -> 200  (wallet +amount)
//   3) same event again     -> 200  (wallet must NOT increase again)
import crypto from "node:crypto";

const [, , baseUrl, userId, amountArg] = process.argv;
const secret = process.env.SAFEPAY_WEBHOOK_SECRET;
if (!baseUrl || !userId || !secret) {
  console.error("Usage: SAFEPAY_WEBHOOK_SECRET=... node scripts/test-safepay-webhook.mjs <baseUrl> <userId> [amountPaisa]");
  process.exit(1);
}

const url = `${baseUrl.replace(/\/$/, "")}/api/webhooks/safepay`;
const body = JSON.stringify({
  type: "payment.succeeded",
  data: {
    tracker: `test_${Date.now()}`,
    amount: Number(amountArg ?? 50000), // paisa: 50000 = PKR 500
    currency: "PKR",
    metadata: { userId, purpose: "WALLET_TOPUP" },
  },
});
const sign = (s) => crypto.createHmac("sha512", s).update(Buffer.from(body)).digest("hex");

async function send(label, signature) {
  const res = await fetch(url, { method: "POST", headers: { "X-SFPY-SIGNATURE": signature, "Content-Type": "application/json" }, body });
  console.log(`${label}: HTTP ${res.status} ${await res.text()}`);
}

await send("1) wrong signature", sign("not-the-secret"));
await send("2) valid event    ", sign(secret));
await send("3) same event again", sign(secret));
console.log("Now check the wallet: it must have increased only once.");
