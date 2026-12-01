/**
 * In-process sliding-window rate limiter.
 *
 * Deliberately dependency-free: it protects the single-node deployment this
 * app targets (login brute force, coupon enumeration, review spam, checkout
 * abuse). For multi-instance hosting, swap the Map for Redis and keep the same
 * `checkRateLimit(key, rule)` call sites.
 */

type Bucket = { hits: number[]; blockedUntil: number };

const globalForLimits = globalThis as typeof globalThis & {
  __inkwellRateBuckets?: Map<string, Bucket>;
};

const buckets = globalForLimits.__inkwellRateBuckets ?? new Map<string, Bucket>();
globalForLimits.__inkwellRateBuckets = buckets;

let lastSweep = Date.now();

function sweep(now: number) {
  // cheap periodic GC so a long-lived process cannot grow unbounded
  if (now - lastSweep < 60_000) return;
  lastSweep = now;
  for (const [key, bucket] of buckets) {
    const fresh = bucket.hits.filter((hit) => now - hit < 900_000);
    if (fresh.length === 0 && bucket.blockedUntil < now) buckets.delete(key);
    else bucket.hits = fresh;
  }
}

export type RateRule = {
  /** requests permitted inside the window */
  limit: number;
  /** window length in milliseconds */
  windowMs: number;
  /** cool-off applied once the limit is exceeded */
  blockMs?: number;
};

export const RATE_RULES = {
  adminLogin: { limit: 5, windowMs: 10 * 60_000, blockMs: 15 * 60_000 },
  learnerLogin: { limit: 12, windowMs: 10 * 60_000, blockMs: 5 * 60_000 },
  coupon: { limit: 20, windowMs: 10 * 60_000, blockMs: 5 * 60_000 },
  checkout: { limit: 12, windowMs: 10 * 60_000, blockMs: 5 * 60_000 },
  review: { limit: 6, windowMs: 60 * 60_000, blockMs: 30 * 60_000 },
  subscribe: { limit: 6, windowMs: 60 * 60_000, blockMs: 30 * 60_000 },
  progress: { limit: 600, windowMs: 10 * 60_000 },
  adminWrite: { limit: 120, windowMs: 10 * 60_000 },
} satisfies Record<string, RateRule>;

export type RateResult = { ok: boolean; remaining: number; retryAfterMs: number };

export function checkRateLimit(key: string, rule: RateRule): RateResult {
  const now = Date.now();
  sweep(now);

  const bucket = buckets.get(key) ?? { hits: [], blockedUntil: 0 };

  if (bucket.blockedUntil > now) {
    buckets.set(key, bucket);
    return { ok: false, remaining: 0, retryAfterMs: bucket.blockedUntil - now };
  }

  bucket.hits = bucket.hits.filter((hit) => now - hit < rule.windowMs);

  if (bucket.hits.length >= rule.limit) {
    if (rule.blockMs) bucket.blockedUntil = now + rule.blockMs;
    buckets.set(key, bucket);
    return { ok: false, remaining: 0, retryAfterMs: rule.blockMs ?? rule.windowMs };
  }

  bucket.hits.push(now);
  buckets.set(key, bucket);
  return { ok: true, remaining: rule.limit - bucket.hits.length, retryAfterMs: 0 };
}

/** Best-effort client identity: proxy chain first, then the socket address. */
export function clientKey(request: Request, scope: string) {
  const forwarded = request.headers.get("x-forwarded-for");
  const ip =
    forwarded?.split(",")[0]?.trim() ||
    request.headers.get("x-real-ip") ||
    request.headers.get("cf-connecting-ip") ||
    "local";
  return `${scope}:${ip}`;
}

export function rateLimitResponse(result: RateResult) {
  const minutes = Math.max(1, Math.ceil(result.retryAfterMs / 60_000));
  return Response.json(
    {
      ok: false,
      error: `Too many attempts. Try again in ${minutes} minute${minutes === 1 ? "" : "s"}.`,
      retryAfterMs: result.retryAfterMs,
    },
    {
      status: 429,
      headers: { "Retry-After": String(Math.ceil(result.retryAfterMs / 1000)) },
    },
  );
}

/** Convenience wrapper: returns a 429 Response when the caller is over budget. */
export function enforceRateLimit(request: Request, scope: keyof typeof RATE_RULES): Response | null {
  const result = checkRateLimit(clientKey(request, scope), RATE_RULES[scope]);
  return result.ok ? null : rateLimitResponse(result);
}
