import { eq } from "drizzle-orm";
import { db } from "@/db";
import { orders } from "@/db/schema";
import { config, isPayPalConfigured } from "@/lib/config";
import { createPendingOrder, findCoupon, getCoursesByIds } from "@/lib/data";
import { createPayPalOrder, PayPalError } from "@/lib/paypal";
import { enforceRateLimit } from "@/lib/rate-limit";
import { clampText, csrfGuard, normalizeEmail, readJsonBody } from "@/lib/security";
import { isEmail } from "@/lib/validation";

export const dynamic = "force-dynamic";

/**
 * Step 1 of PayPal checkout: prices are recomputed from the database (never
 * trusted from the browser), a pending order is written, then a PayPal order
 * is created with this store's account as payee.
 */
export async function POST(request: Request) {
  if (!isPayPalConfigured()) {
    return Response.json(
      {
        ok: false,
        error:
          "PayPal is not configured on this server. Add PAYPAL_CLIENT_ID and PAYPAL_SECRET to .env — see SETUP.md.",
      },
      { status: 501 },
    );
  }

  const blocked = csrfGuard(request) ?? enforceRateLimit(request, "checkout");
  if (blocked) return blocked;

  const parsed = await readJsonBody<Record<string, unknown>>(request);
  if (!parsed) return Response.json({ ok: false, errors: ["Malformed or oversized request."] }, { status: 400 });
  const body = parsed as {
    name?: string;
    email?: string;
    courseIds?: number[];
    couponCode?: string | null;
  };

  const name = clampText(body.name, 120);
  const email = normalizeEmail(body.email);
  const courseIds = [...new Set((body.courseIds ?? []).map(Number).filter((id) => Number.isInteger(id) && id > 0))].slice(0, 40);

  const errors: string[] = [];
  if (name.length < 2) errors.push("Enter the name that should appear on the certificate.");
  if (!isEmail(email)) errors.push("Enter a valid email address — your enrolments and receipt are tied to it.");
  if (courseIds.length === 0) errors.push("Your cart is empty.");
  if (errors.length) return Response.json({ ok: false, errors }, { status: 400 });

  const lines = await getCoursesByIds(courseIds);
  if (lines.length !== courseIds.length) {
    return Response.json({ ok: false, errors: ["One of the courses in your cart is no longer available."] }, { status: 409 });
  }

  const coupon = body.couponCode ? await findCoupon(body.couponCode) : null;

  // write our own pending order first so the reference id exists on both sides
  const order = await createPendingOrder({
    name,
    email,
    provider: "paypal",
    coupon: coupon ? { code: coupon.code, percentOff: coupon.percentOff } : null,
    lines: lines.map((line) => ({ courseId: line.id, priceCents: line.priceCents, title: line.title })),
  });

  try {
    const paypal = await createPayPalOrder({
      referenceId: order.code,
      subtotalCents: order.subtotalCents,
      discountCents: order.discountCents,
      totalCents: order.totalCents,
      buyerEmail: email,
      buyerName: name,
      lines: lines.map((line) => ({
        name: line.title,
        description: `${line.category.name} course · lifetime access`,
        unitCents: line.priceCents,
      })),
    });

    await db.update(orders).set({ paypalOrderId: paypal.paypalOrderId }).where(eq(orders.code, order.code));

    return Response.json({
      ok: true,
      orderCode: order.code,
      paypalOrderId: paypal.paypalOrderId,
      status: paypal.status,
      totalCents: order.totalCents,
      currency: config.currency,
      payeeEmail: config.payeeEmail,
    });
  } catch (error) {
    const detail = error instanceof PayPalError ? error.detail : error instanceof Error ? error.message : "Unknown error";
    return Response.json(
      { ok: false, errors: [error instanceof PayPalError ? error.message : "PayPal could not start the payment.", detail] },
      { status: 502 },
    );
  }
}
