import { Resend } from "resend";

const resend = process.env.RESEND_API_KEY ? new Resend(process.env.RESEND_API_KEY) : null;

// Resend's shared onboarding@resend.dev sender only delivers to the Resend
// account owner's own address. For real users, verify your domain in the
// Resend dashboard and set RESEND_FROM_EMAIL (e.g. "GMT Portal <no-reply@thegmtportal.com>").
const FROM_EMAIL = process.env.RESEND_FROM_EMAIL || "Travel Agency <onboarding@resend.dev>";

async function send(to: string, subject: string, html: string): Promise<{ sent: boolean }> {
  if (!resend) {
    console.warn(`RESEND_API_KEY not set — email "${subject}" to ${to} not sent.`);
    return { sent: false };
  }
  try {
    // The Resend SDK returns { error } instead of throwing, so check it.
    const { error } = await resend.emails.send({ from: FROM_EMAIL, to, subject, html });
    if (error) {
      console.error("Resend rejected email:", error);
      return { sent: false };
    }
    return { sent: true };
  } catch (err) {
    console.error("Failed to send email:", err);
    return { sent: false };
  }
}

export async function sendLoginOtpEmail(to: string, code: string) {
  return send(
    to,
    `Your sign-in code: ${code}`,
    `<div style="font-family: -apple-system, sans-serif; max-width: 420px; margin: 0 auto; padding: 24px;">
      <p style="font-size: 14px; color: #475569; margin-bottom: 8px;">Your verification code is:</p>
      <p style="font-size: 32px; font-weight: 700; letter-spacing: 8px; color: #4338ca; margin: 0 0 16px;">${code}</p>
      <p style="font-size: 13px; color: #94a3b8;">This code expires in 5 minutes. If you didn't request this, you can safely ignore this email.</p>
    </div>`
  );
}

export async function sendPasswordResetEmail(to: string, link: string) {
  return send(
    to,
    "Reset your password",
    `<div style="font-family: -apple-system, sans-serif; max-width: 420px; margin: 0 auto; padding: 24px;">
      <p style="font-size: 14px; color: #475569;">We received a request to reset your password. This link works for 1 hour:</p>
      <p style="margin: 20px 0;"><a href="${link}" style="background:#4338ca;color:#fff;padding:12px 20px;border-radius:10px;text-decoration:none;font-size:14px;">Reset my password</a></p>
      <p style="font-size: 13px; color: #94a3b8;">If you didn't request this, ignore this email — your password won't change.</p>
    </div>`
  );
}

export async function sendNewLoginEmail(to: string, device: string, ip: string) {
  return send(
    to,
    "New sign-in to your account",
    `<div style="font-family: -apple-system, sans-serif; max-width: 420px; margin: 0 auto; padding: 24px;">
      <p style="font-size: 14px; color: #475569;">Your account was just signed in from a new device:</p>
      <p style="font-size: 14px; color: #0f172a; margin: 12px 0;"><b>${device}</b><br/>IP address: ${ip}</p>
      <p style="font-size: 13px; color: #94a3b8;">If this was you, no action is needed. If not, change your password immediately and sign out other devices from the Security page.</p>
    </div>`
  );
}

function escapeHtml(s: string) {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

// Generic "something security-related happened" email.
export async function sendSecurityAlertEmail(to: string, title: string, message: string) {
  return send(
    to,
    `Security alert: ${title}`,
    `<div style="font-family: -apple-system, sans-serif; max-width: 440px; margin: 0 auto; padding: 24px;">
      <p style="font-size: 15px; font-weight: 600; color: #0f172a; margin: 0 0 12px;">${escapeHtml(title)}</p>
      <p style="font-size: 14px; color: #475569; margin: 0 0 16px;">${escapeHtml(message)}</p>
      <p style="font-size: 13px; color: #94a3b8;">If you don't recognise this, change your password right away and sign out other devices from the Security page.</p>
    </div>`
  );
}
