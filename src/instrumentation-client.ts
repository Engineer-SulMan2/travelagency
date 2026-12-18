import * as Sentry from "@sentry/nextjs";
import { scrubEvent, IGNORED_ERRORS } from "@/lib/sentry-scrub";

// Browser side. NEXT_PUBLIC_SENTRY_DSN is public by design (it can only
// send events, not read them). No DSN = Sentry stays off.
const dsn = process.env.NEXT_PUBLIC_SENTRY_DSN;

Sentry.init({
  dsn,
  enabled: Boolean(dsn),
  environment: process.env.NEXT_PUBLIC_VERCEL_ENV ?? process.env.NODE_ENV,
  tracesSampleRate: 0.05,
  sendDefaultPii: false,
  ignoreErrors: IGNORED_ERRORS,
  beforeSend: (event) => scrubEvent(event),
});

export const onRouterTransitionStart = Sentry.captureRouterTransitionStart;
