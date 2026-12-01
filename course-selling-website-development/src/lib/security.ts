import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";

/**
 * Server-side security primitives: signed cookie values, constant-time
 * comparison, CSRF origin checks, input clamping and URL sanitising.
 *
 * SESSION_SECRET should be set in production. When it is absent we derive a
 * per-process secret so the app still works in development — the trade-off is
 * that sessions do not survive a restart, which is the safe failure mode.
 */

const globalForSecret = globalThis as typeof globalThis & { __inkwellSecret?: string };

function sessionSecret(): string {
  const configured = process.env.SESSION_SECRET;
  if (configured && configured.length >= 16) return configured;
  if (!globalForSecret.__inkwellSecret) {
    globalForSecret.__inkwellSecret = randomBytes(32).toString("hex");
  }
  return globalForSecret.__inkwellSecret;
}

export function hasStableSessionSecret() {
  const configured = process.env.SESSION_SECRET;
  return Boolean(configured && configured.length >= 16);
}

function sign(payload: string) {
  return createHmac("sha256", sessionSecret()).update(payload).digest("base64url");
}

/** Produces `value.signature` — tampering with either half invalidates it. */
export function signValue(value: string) {
  return `${value}.${sign(value)}`;
}

/** Returns the original value only when the signature matches. */
export function readSignedValue(signed: string | undefined): string | null {
  if (!signed) return null;
  const splitAt = signed.lastIndexOf(".");
  if (splitAt <= 0) return null;
  const value = signed.slice(0, splitAt);
  const signature = signed.slice(splitAt + 1);
  const expected = sign(value);
  if (signature.length !== expected.length) return null;
  try {
    return timingSafeEqual(Buffer.from(signature), Buffer.from(expected)) ? value : null;
  } catch {
    return null;
  }
}

/** Constant-time string comparison that does not leak length via early exit. */
export function safeEqual(a: string, b: string) {
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);
  if (bufA.length !== bufB.length) {
    // still perform a comparison so timing does not depend on the length check
    timingSafeEqual(bufA, bufA);
    return false;
  }
  return timingSafeEqual(bufA, bufB);
}

/* ------------------------------------------------------------------ */
/* CSRF: reject cross-site mutating requests                           */
/* ------------------------------------------------------------------ */

/**
 * SameSite=Lax cookies already block most CSRF. This adds a defence-in-depth
 * Origin/Referer check for state-changing requests. Requests with no Origin
 * header (server-to-server, PayPal webhooks, curl) are allowed through —
 * those paths carry their own authentication.
 */
export function isSameOrigin(request: Request): boolean {
  const origin = request.headers.get("origin");
  if (!origin) return true;
  const host = request.headers.get("host");
  if (!host) return false;
  try {
    return new URL(origin).host === host;
  } catch {
    return false;
  }
}

export function csrfGuard(request: Request): Response | null {
  if (isSameOrigin(request)) return null;
  return Response.json({ ok: false, error: "Cross-origin request rejected." }, { status: 403 });
}

/* ------------------------------------------------------------------ */
/* input hygiene                                                       */
/* ------------------------------------------------------------------ */

export const MAX_BODY_BYTES = 64 * 1024;

/** Rejects oversized payloads before they are parsed into memory. */
export async function readJsonBody<T>(request: Request): Promise<T | null> {
  const declared = Number(request.headers.get("content-length") ?? 0);
  if (declared > MAX_BODY_BYTES) return null;
  const raw = await request.text().catch(() => "");
  if (raw.length > MAX_BODY_BYTES) return null;
  if (!raw) return {} as T;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

export function clampText(value: unknown, max: number) {
  return String(value ?? "").trim().slice(0, max);
}

export function clampList(value: unknown, maxItems: number, maxLength: number): string[] {
  const raw = Array.isArray(value)
    ? value
    : typeof value === "string"
      ? value.split(/\n|,/)
      : [];
  return raw
    .map((item) => String(item).trim().slice(0, maxLength))
    .filter(Boolean)
    .slice(0, maxItems);
}

/**
 * Only http(s) URLs are allowed anywhere we render a user-supplied image or
 * interpolate into CSS `url(...)`. Blocks `javascript:`, `data:` and quote
 * characters that would break out of a CSS string.
 */
export function sanitizeUrl(value: unknown): string | null {
  const raw = String(value ?? "").trim();
  if (!raw) return null;
  if (/["'()\\\s]/.test(raw)) return null;
  try {
    const url = new URL(raw);
    if (url.protocol !== "https:" && url.protocol !== "http:") return null;
    return url.toString();
  } catch {
    return null;
  }
}

export function normalizeEmail(value: unknown) {
  return clampText(value, 254).toLowerCase();
}
