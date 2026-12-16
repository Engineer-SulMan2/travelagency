// WhatsApp Business Cloud API (Meta). Business-initiated messages must use
// pre-approved TEMPLATES, so this file only ever sends templates.
//
// Env vars (all on Vercel):
//   WHATSAPP_TOKEN            permanent access token (System User)
//   WHATSAPP_PHONE_NUMBER_ID  the sending number's ID from Meta dashboard
//   WHATSAPP_TEMPLATE_CONFIRM template name for booking links   (default booking_confirmation)
//   WHATSAPP_TEMPLATE_REMINDER template name for reminders      (default travel_reminder)
//   WHATSAPP_TEMPLATE_LANG    template language code            (default en)
// If token or phone number ID is missing, nothing is sent and callers get a
// clear "not configured" result — the app keeps working without WhatsApp.

export function isWhatsAppConfigured(): boolean {
  return Boolean(process.env.WHATSAPP_TOKEN && process.env.WHATSAPP_PHONE_NUMBER_ID);
}

// "0300-1234567" -> "923001234567", "+92 300 1234567" -> "923001234567".
// Returns null if it doesn't look like a real international number.
export function normalizePhone(input: string): string | null {
  let d = input.replace(/[^\d+]/g, "");
  if (d.startsWith("+")) d = d.slice(1);
  else if (d.startsWith("00")) d = d.slice(2);
  else if (d.startsWith("0")) d = "92" + d.slice(1);
  d = d.replace(/\D/g, "");
  return d.length >= 10 && d.length <= 15 ? d : null;
}

export const TEMPLATES = {
  confirm: () => process.env.WHATSAPP_TEMPLATE_CONFIRM || "booking_confirmation",
  reminder: () => process.env.WHATSAPP_TEMPLATE_REMINDER || "travel_reminder",
};

export async function sendWhatsAppTemplate(
  to: string,
  templateName: string,
  bodyParams: string[]
): Promise<{ ok: true } | { ok: false; error: string }> {
  if (!isWhatsAppConfigured()) return { ok: false, error: "WhatsApp is not configured yet" };

  try {
    const res = await fetch(
      `https://graph.facebook.com/v21.0/${process.env.WHATSAPP_PHONE_NUMBER_ID}/messages`,
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${process.env.WHATSAPP_TOKEN}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          messaging_product: "whatsapp",
          to,
          type: "template",
          template: {
            name: templateName,
            language: { code: process.env.WHATSAPP_TEMPLATE_LANG || "en" },
            components: [
              {
                type: "body",
                parameters: bodyParams.map((text) => ({ type: "text", text })),
              },
            ],
          },
        }),
      }
    );
    if (!res.ok) {
      const body = await res.json().catch(() => null);
      return { ok: false, error: body?.error?.message ?? `WhatsApp API error ${res.status}` };
    }
    return { ok: true };
  } catch {
    return { ok: false, error: "Could not reach WhatsApp" };
  }
}