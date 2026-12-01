import { eq } from "drizzle-orm";
import { db } from "@/db";
import { orders } from "@/db/schema";
import { config, isPayPalConfigured } from "@/lib/config";
import { createPendingOrder, findCoupon, getCoursesByIds } from "@/lib/data";
import {
  PAYPAL_CHECKOUT_URL,
  buildPayPalFields,
  paypalConfiguredForRealPayments,
  requestOrigin,
} from "@/lib/paypal-standard";
import { enforceRateLimit } from "@/lib/rate-limit";
import { clampText, csrfGuard, normalizeEmail, readJsonBody } from "@/lib/security";
import { isEmail } from "@/lib/validation";

export const dynamic = "force-dynamic";

/**
 * Starts a real PayPal payment. Prices come from the database. The browser is
 * given a form to submit to paypal.com; funds settle in the payee account.
 */
export async function POST(request: Request) {
  if (isPayPalConfigured()) {
    return Response.json(
      { ok: false, error: "This store is using the PayPal REST checkout. Use the PayPal button instead." },
      { status: 409 },
    );
  }
  if (!paypalConfiguredForRealPayments()) {
    return Response.json({ ok: false, error: "No PayPal receiving account is configured." }, { status: 501 });
  }

  const blocked = csrfGuard(request) ?? enforceRateLimit(request, "checkout");
  if (blocked) return blocked;

  const parsed = await readJsonBody<Record<string, unknown>>(request);
  if (!parsed) return Response.json({ ok: false, errors: ["Malformed or oversized request."] }, { status: 400 });

  const name = clampText(parsed.name, 120);
  const email = normalizeEmail(parsed.email);
  const courseIds = [
    ...new Set(
      (Array.isArray(parsed.courseIds) ? parsed.courseIds : [])
        .map(Number)
        .filter((id) => Number.isInteger(id) && id > 0),
    ),
  ].slice(0, 40);
  const couponCode = clampText(parsed.couponCode, 32);

  const errors: string[] = [];
  if (name.length < 2) errors.push("Enter the name that should appear on the certificate.");
  if (!isEmail(email)) errors.push("Enter a valid email — your courses and receipt are tied to it.");
  if (courseIds.length === 0) errors.push("Your cart is empty.");
  if (errors.length) return Response.json({ ok: false, errors }, { status: 400 });

  const lines = await getCoursesByIds(courseIds);
  if (lines.length !== courseIds.length) {
    return Response.json({ ok: false, errors: ["One of the courses in your cart is no longer available."] }, { status: 409 });
  }

  const coupon = couponCode ? await findCoupon(couponCode) : null;
  const order = await createPendingOrder({
    name,
    email,
    provider: "paypal",
    coupon: coupon ? { code: coupon.code, percentOff: coupon.percentOff } : null,
    lines: lines.map((line) => ({ courseId: line.id, priceCents: line.priceCents, title: line.title })),
  });

  const origin = requestOrigin(request);
  const fields = buildPayPalFields({
    orderCode: order.code,
    discountCents: order.discountCents,
    origin,
    lines: lines.map((line) => ({ name: line.title, unitCents: line.priceCents })),
  });

  await db.update(orders).set({ paypalOrderId: "standard" }).where(eq(orders.code, order.code));

  return Response.json({
    ok: true,
    action: PAYPAL_CHECKOUT_URL,
    fields,
    orderCode: order.code,
    payeeEmail: config.payeeEmail,
    live: true,
    ipnReachable: Boolean(origin),
  });
}
