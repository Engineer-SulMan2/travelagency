// Removes anything sensitive from an event before it leaves our servers or
// the browser: cookies, auth headers, request bodies and user email/IP.
// Deliberately typed loosely so it works for client, server and edge events.

const SENSITIVE_HEADERS = ["cookie", "authorization", "x-sfpy-signature", "x-forwarded-for", "x-real-ip"];

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function scrubEvent<T extends { request?: any; user?: any }>(event: T): T {
  if (event.request) {
    delete event.request.cookies;
    delete event.request.data;
    if (event.request.headers) {
      for (const key of Object.keys(event.request.headers)) {
        if (SENSITIVE_HEADERS.includes(key.toLowerCase())) delete event.request.headers[key];
      }
    }
  }
  if (event.user) {
    delete event.user.email;
    delete event.user.ip_address;
    delete event.user.username;
  }
  return event;
}

// Noise that is not a real bug.
export const IGNORED_ERRORS = [
  "NEXT_REDIRECT",
  "NEXT_NOT_FOUND",
  "ResizeObserver loop limit exceeded",
  "ResizeObserver loop completed with undelivered notifications",
];
