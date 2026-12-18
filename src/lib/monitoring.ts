import * as Sentry from "@sentry/nextjs";

// Single place to report unexpected problems. Always logs to the server
// console (Vercel logs); additionally sends to Sentry when a DSN is set.
// Never pass personal data (passport numbers, passwords, tokens) in `context`.

export async function reportError(error: unknown, context?: Record<string, unknown>): Promise<void> {
  console.error("[error]", error, context ?? "");
  try {
    Sentry.captureException(error, context ? { extra: context } : undefined);
    // Serverless functions can be frozen right after responding, so give
    // Sentry a moment to actually send the event.
    await Sentry.flush(2000);
  } catch {
    /* monitoring must never break the request it is watching */
  }
}

export async function reportMessage(
  message: string,
  context?: Record<string, unknown>,
  level: "info" | "warning" | "error" = "warning"
): Promise<void> {
  console.warn("[monitor]", message, context ?? "");
  try {
    Sentry.captureMessage(message, { level, ...(context ? { extra: context } : {}) });
    await Sentry.flush(2000);
  } catch {
    /* ignore */
  }
}
