"use client";

import { useEffect } from "react";
import * as Sentry from "@sentry/nextjs";

// Last-resort boundary: catches errors in the root layout itself, where the
// normal error.tsx cannot help. Must render its own <html> and <body>.
export default function GlobalError({ error }: { error: Error & { digest?: string } }) {
  useEffect(() => {
    Sentry.captureException(error, { extra: { digest: error.digest } });
  }, [error]);

  return (
    <html lang="en">
      <body
        style={{
          fontFamily: "system-ui, sans-serif",
          display: "flex",
          minHeight: "100vh",
          alignItems: "center",
          justifyContent: "center",
          background: "#f8fafc",
          margin: 0,
          textAlign: "center",
        }}
      >
        <div style={{ padding: 16 }}>
          <p style={{ color: "#ef4444", fontSize: 14, fontWeight: 500 }}>Something went wrong</p>
          <h1 style={{ fontSize: 20, margin: "8px 0", color: "#0f172a" }}>Unexpected error</h1>
          <p style={{ color: "#64748b", fontSize: 14, maxWidth: 320 }}>Please reload the page. If it keeps happening, contact support.</p>
          <button
            onClick={() => window.location.reload()}
            style={{ marginTop: 16, padding: "10px 20px", borderRadius: 6, border: 0, background: "#0f172a", color: "#fff", cursor: "pointer" }}
          >
            Reload
          </button>
        </div>
      </body>
    </html>
  );
}
