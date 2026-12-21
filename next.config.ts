import type { NextConfig } from "next";
import { withSentryConfig } from "@sentry/nextjs";

const isDev = process.env.NODE_ENV !== "production";

// Content-Security-Policy. Next.js injects small inline scripts, so
// 'unsafe-inline' is needed for scripts (a nonce-based CSP would require
// every page to be dynamic). Everything else is locked down:
//  - no framing (clickjacking), no <object>/<embed>, forms only to ourselves
//  - connect/img are https-only (+ data:/blob: for uploaded documents)
// If a third-party script/widget stops working, add its host to script-src.
const csp = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline' https://challenges.cloudflare.com${isDev ? " 'unsafe-eval'" : ""}`,
  "frame-src https://challenges.cloudflare.com",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob: https:",
  "font-src 'self' data:",
  `connect-src 'self' https:${isDev ? " ws:" : ""}`,
  "frame-ancestors 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "object-src 'none'",
].join("; ");

const securityHeaders = [
  { key: "Content-Security-Policy", value: csp },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=()" },
  { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains" },
  { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
  { key: "X-Permitted-Cross-Domain-Policies", value: "none" },
];

const nextConfig: NextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  // The image optimizer is not used by the app. Keep it from fetching remote
  // images or serving SVG (both have had serious bugs in the past).
  images: { dangerouslyAllowSVG: false, remotePatterns: [] },
  async headers() {
    return [{ source: "/:path*", headers: securityHeaders }];
  },
  // Customers upload passport scans from the portal as base64 through a
  // server action, which is bigger than the 1MB default.
  experimental: {
    serverActions: { bodySizeLimit: "5mb" },
  },
};

// Sentry's build plugin (uploads source maps so error stack traces are
// readable) is only switched on when all three values are set in Vercel.
// Without them the app builds exactly as before; error reporting itself
// only needs NEXT_PUBLIC_SENTRY_DSN.
const uploadSourceMaps = Boolean(
  process.env.SENTRY_AUTH_TOKEN && process.env.SENTRY_ORG && process.env.SENTRY_PROJECT
);

export default uploadSourceMaps
  ? withSentryConfig(nextConfig, {
      org: process.env.SENTRY_ORG,
      project: process.env.SENTRY_PROJECT,
      authToken: process.env.SENTRY_AUTH_TOKEN,
      silent: !process.env.CI,
      widenClientFileUpload: true,
    })
  : nextConfig;
