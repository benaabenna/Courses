import { eq } from "drizzle-orm";
import { db } from "@/db";
import { orders } from "@/db/schema";
import { ensureSeeded } from "@/lib/data";
import { checkRateLimit, clientKey, rateLimitResponse } from "@/lib/rate-limit";
import { clampText, csrfGuard, normalizeEmail, readJsonBody, safeEqual } from "@/lib/security";
import { setLearnerEmail } from "@/lib/session";

export const dynamic = "force-dynamic";

/**
 * Receipt recovery. Requires BOTH the order code and the checkout email, and is
 * rate limited, so a leaked order code alone cannot expose someone's purchase.
 */
export async function POST(request: Request) {
  const crossSite = csrfGuard(request);
  if (crossSite) return crossSite;

  const limit = checkRateLimit(clientKey(request, "coupon"), {
    limit: 10,
    windowMs: 15 * 60_000,
    blockMs: 15 * 60_000,
  });
  if (!limit.ok) return rateLimitResponse(limit);

  const parsed = await readJsonBody<{ code?: string; email?: string }>(request);
  if (!parsed) return Response.json({ ok: false, error: "Malformed request." }, { status: 400 });

  const code = clampText(parsed.code, 20).toUpperCase();
  const email = normalizeEmail(parsed.email);

  if (!/^INK-[A-Z0-9]{4}-[A-Z0-9]{4}$/.test(code)) {
    return Response.json({ ok: false, error: "Order codes look like INK-4KD9-2PMX." }, { status: 400 });
  }

  await ensureSeeded();
  const [order] = await db.select().from(orders).where(eq(orders.code, code)).limit(1);

  // identical response whether the code is unknown or the email mismatches
  const generic = Response.json(
    { ok: false, error: "No order matched that code and email combination." },
    { status: 404 },
  );
  if (!order) return generic;
  if (!safeEqual(order.customerEmail.toLowerCase(), email)) return generic;
  if (order.status === "pending" || order.status === "failed") {
    return Response.json(
      { ok: false, error: "That order was never completed, so there is no receipt to show." },
      { status: 409 },
    );
  }

  await setLearnerEmail(order.customerEmail);
  return Response.json({ ok: true, orderCode: order.code });
}

