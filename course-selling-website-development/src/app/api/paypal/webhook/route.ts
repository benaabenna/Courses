import { eq } from "drizzle-orm";
import { db } from "@/db";
import { enrollments, orders } from "@/db/schema";
import { config, isPayPalConfigured, paypalApiBase } from "@/lib/config";
import { markOrderPaid } from "@/lib/data";
import { notifyOrderRefunded } from "@/lib/email";
import { getAccessToken } from "@/lib/paypal";

export const dynamic = "force-dynamic";

/**
 * PayPal webhook receiver. Register this URL in the PayPal developer dashboard
 * (Webhooks → Add webhook) and set PAYPAL_WEBHOOK_ID so signatures can be
 * verified. It is the safety net that marks an order paid even if the buyer
 * closes the browser before the capture response arrives.
 */
export async function POST(request: Request) {
  if (!isPayPalConfigured()) {
    return Response.json({ ok: false, error: "PayPal is not configured." }, { status: 501 });
  }

  const raw = await request.text();
  let event: Record<string, unknown>;
  try {
    event = JSON.parse(raw) as Record<string, unknown>;
  } catch {
    return Response.json({ ok: false, error: "Invalid JSON payload." }, { status: 400 });
  }

  const webhookId = process.env.PAYPAL_WEBHOOK_ID;
  if (webhookId) {
    const verified = await verifySignature(request, raw, webhookId);
    if (!verified) {
      return Response.json({ ok: false, error: "Webhook signature verification failed." }, { status: 401 });
    }
  }

  const eventType = String(event.event_type ?? "");
  const resource = (event.resource ?? {}) as Record<string, unknown>;
  const supplementary = (resource.supplementary_data as Record<string, unknown> | undefined)?.related_ids as
    | Record<string, string>
    | undefined;

  const orderCode =
    (resource.invoice_id as string | undefined) ||
    (resource.custom_id as string | undefined) ||
    (resource.custom as string | undefined) ||
    null;

  if (!orderCode) return Response.json({ ok: true, ignored: true, eventType });

  const [order] = await db.select().from(orders).where(eq(orders.code, orderCode)).limit(1);
  if (!order) return Response.json({ ok: true, ignored: true, reason: "unknown order" });

  if (eventType === "PAYMENT.CAPTURE.COMPLETED" || eventType === "CHECKOUT.ORDER.COMPLETED") {
    if (order.status !== "paid") {
      await markOrderPaid(orderCode, {
        paypalOrderId: (supplementary?.order_id as string | undefined) ?? order.paypalOrderId,
        paypalCaptureId: (resource.id as string | undefined) ?? null,
        payerEmail: ((resource.payer as Record<string, unknown> | undefined)?.email_address as string) ?? null,
      });
    }
    return Response.json({ ok: true, orderCode, status: "paid" });
  }

  if (eventType === "PAYMENT.CAPTURE.REFUNDED") {
    await db.update(orders).set({ status: "refunded" }).where(eq(orders.id, order.id));
    await db.delete(enrollments).where(eq(enrollments.orderId, order.id));
    await notifyOrderRefunded(order);
    return Response.json({ ok: true, orderCode, status: "refunded" });
  }

  return Response.json({ ok: true, ignored: true, eventType });
}

async function verifySignature(request: Request, rawBody: string, webhookId: string) {
  try {
    const token = await getAccessToken();
    const res = await fetch(`${paypalApiBase()}/v1/notifications/verify-webhook-signature`, {
      method: "POST",
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        auth_algo: request.headers.get("paypal-auth-algo"),
        cert_url: request.headers.get("paypal-cert-url"),
        transmission_id: request.headers.get("paypal-transmission-id"),
        transmission_sig: request.headers.get("paypal-transmission-sig"),
        transmission_time: request.headers.get("paypal-transmission-time"),
        webhook_id: webhookId,
        webhook_event: JSON.parse(rawBody),
      }),
      cache: "no-store",
    });
    if (!res.ok) return false;
    const data = (await res.json()) as { verification_status?: string };
    return data.verification_status === "SUCCESS";
  } catch (error) {
    console.error("[inkwell] webhook verification failed", error, config.storeName);
    return false;
  }
}
