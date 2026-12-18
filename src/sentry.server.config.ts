import * as Sentry from "@sentry/nextjs";
import { scrubEvent, IGNORED_ERRORS } from "@/lib/sentry-scrub";

// Loaded on the server by src/instrumentation.ts. With no DSN configured
// Sentry stays completely off, so it is safe to deploy before the account exists.
const dsn = process.env.SENTRY_DSN ?? process.env.NEXT_PUBLIC_SENTRY_DSN;

Sentry.init({
  dsn,
  enabled: Boolean(dsn),
  environment: process.env.VERCEL_ENV ?? process.env.NODE_ENV,
  tracesSampleRate: 0.05,
  sendDefaultPii: false,
  ignoreErrors: IGNORED_ERRORS,
  beforeSend: (event) => scrubEvent(event),
});
