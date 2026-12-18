import * as Sentry from "@sentry/nextjs";
import { scrubEvent, IGNORED_ERRORS } from "@/lib/sentry-scrub";

// Loaded for the edge runtime (middleware) by src/instrumentation.ts.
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
