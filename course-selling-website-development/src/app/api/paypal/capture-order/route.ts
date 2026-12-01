import { eq } from "drizzle-orm";
import { db } from "@/db";
import { orders } from "@/db/schema";
import { isPayPalConfigured } from "@/lib/config";
import { markOrderFailed, markOrderPaid } from "@/lib/data";
import { capturePayPalOrder, PayPalError } from "@/lib/paypal";
import { enforceRateLimit } from "@/lib/rate-limit";
import { csrfGuard, readJsonBody } from "@/lib/security";
import { setLearnerEmail } from "@/lib/session";

export const dynamic = "force-dynamic";

/**
 * Step 2 of PayPal checkout: the buyer approved the payment in the PayPal
 * wallet, so we capture the funds. Only a COMPLETED capture unlocks the
 * courses — enrolments and receipts are written from this handler.
 */
export async function POST(request: Request) {
  if (!isPayPalConfigured()) {
    return Response.json({ ok: false, error: "PayPal is not configured on this server." }, { status: 501 });
  }

  const blocked = csrfGuard(request) ?? enforceRateLimit(request, "checkout");
  if (blocked) return blocked;

  const parsed = await readJsonBody<{ orderCode?: string; paypalOrderId?: string }>(request);
  if (!parsed) return Response.json({ ok: false, error: "Malformed request." }, { status: 400 });
  const orderCode = String(parsed.orderCode ?? "").trim().slice(0, 40);
  const paypalOrderId = String(parsed.paypalOrderId ?? "").trim().slice(0, 40);

  if (!orderCode || !paypalOrderId) {
    return Response.json({ ok: false, error: "Missing order reference." }, { status: 400 });
  }

  const [order] = await db.select().from(orders).where(eq(orders.code, orderCode)).limit(1);
  if (!order) return Response.json({ ok: false, error: "That order does not exist." }, { status: 404 });
  if (order.paypalOrderId && order.paypalOrderId !== paypalOrderId) {
    return Response.json({ ok: false, error: "PayPal order reference mismatch." }, { status: 409 });
  }

  try {
    const capture = await capturePayPalOrder(paypalOrderId);

    if (capture.status !== "COMPLETED") {
      await markOrderFailed(orderCode, `PayPal capture status: ${capture.status}`);
      return Response.json(
        {
          ok: false,
          error: `PayPal returned “${capture.status}” — the money has not moved yet. Nothing was unlocked.`,
          status: capture.status,
        },
        { status: 402 },
      );
    }

    // Never unlock on a short payment: the captured amount must cover the
    // total we recorded when the order was created.
    if (capture.capturedCents !== null && capture.capturedCents < order.totalCents) {
      await markOrderFailed(orderCode, `Underpayment: captured ${capture.capturedCents} of ${order.totalCents}`);
      return Response.json(
        { ok: false, error: "The captured amount does not match this order. Nothing was unlocked." },
        { status: 409 },
      );
    }

    const { order: paidOrder } = await markOrderPaid(orderCode, {
      paypalOrderId: capture.paypalOrderId,
      paypalCaptureId: capture.captureId,
      payerEmail: capture.payerEmail,
    });

    await setLearnerEmail(paidOrder.customerEmail);

    return Response.json({
      ok: true,
      orderCode: paidOrder.code,
      captureId: capture.captureId,
      payerEmail: capture.payerEmail,
      email: paidOrder.customerEmail,
      totalCents: paidOrder.totalCents,
    });
  } catch (error) {
    const message = error instanceof PayPalError ? error.message : "Could not capture the payment.";
    const detail = error instanceof PayPalError ? error.detail : error instanceof Error ? error.message : "";
    await markOrderFailed(orderCode, detail.slice(0, 200));
    return Response.json({ ok: false, error: message, detail }, { status: 502 });
  }
}
