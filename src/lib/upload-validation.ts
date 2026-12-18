// Validates a base64 data URL as a REAL jpg/png/webp/pdf — the declared type
// must match the file's actual first bytes, and PDFs may not carry scripts
// or embedded files. Stops someone uploading e.g. an HTML/SVG/exe file
// renamed or labelled as an image.

const ALLOWED = ["image/jpeg", "image/png", "image/webp", "application/pdf"] as const;

export type UploadCheck = { ok: true; mime: string; bytes: number } | { ok: false; error: string };

function matchesSignature(mime: string, b: Buffer) {
  switch (mime) {
    case "image/jpeg":
      return b.length > 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff;
    case "image/png":
      return b.length > 8 && b.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]));
    case "image/webp":
      return b.length > 12 && b.subarray(0, 4).toString("latin1") === "RIFF" && b.subarray(8, 12).toString("latin1") === "WEBP";
    case "application/pdf":
      return b.length > 5 && b.subarray(0, 5).toString("latin1") === "%PDF-";
    default:
      return false;
  }
}

export function validateDataUrl(dataUrl: unknown, maxBytes = 2.6 * 1024 * 1024): UploadCheck {
  if (typeof dataUrl !== "string") return { ok: false, error: "Invalid file" };
  const m = /^data:([a-z]+\/[a-z0-9.+-]+);base64,([A-Za-z0-9+/]+={0,2})$/.exec(dataUrl);
  if (!m) return { ok: false, error: "Only JPG, PNG, WEBP or PDF files are allowed" };

  const mime = m[1];
  if (!(ALLOWED as readonly string[]).includes(mime)) {
    return { ok: false, error: "Only JPG, PNG, WEBP or PDF files are allowed" };
  }

  const buf = Buffer.from(m[2], "base64");
  if (buf.length > maxBytes) return { ok: false, error: "File is too large — keep it under 2.5MB" };
  if (!matchesSignature(mime, buf)) return { ok: false, error: "That file doesn't look like a valid " + mime.split("/")[1].toUpperCase() };

  if (mime === "application/pdf") {
    const text = buf.toString("latin1");
    if (/\/(JavaScript|JS|Launch|EmbeddedFile|RichMedia|XFA)\b/.test(text)) {
      return { ok: false, error: "PDFs with scripts or embedded files aren't allowed" };
    }
  }

  return { ok: true, mime, bytes: buf.length };
}