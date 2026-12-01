import { eq } from "drizzle-orm";
import { db } from "@/db";
import { enrollments, orders } from "@/db/schema";
import { config } from "@/lib/config";
import { markOrderPaid } from "@/lib/data";
import { notifyOrderRefunded } from "@/lib/email";
import { centsFromAmount, verifyIpn } from "@/lib/paypal-standard";

export const dynamic = "force-dynamic";

/**
 * PayPal Instant Payment Notification. This is the only path that unlocks a
 * course for the email-based live checkout — a buyer hitting the return URL
 * is not treated as proof of payment.
 */
export async function POST(request: Request) {
  const raw = await request.text();
  if (!raw || raw.length > 100_000) {
    return new Response("INVALID", { status: 400 });
  }

  const verified = await verifyIpn(raw).catch((error) => {
    console.error("[inkwell] IPN verification request failed", error);
    return false;
  });
  if (!verified) return new Response("INVALID", { status: 400 });

  const params = new URLSearchParams(raw);
  const status = params.get("payment_status") || "";
  const orderCode = (params.get("invoice") || params.get("custom") || "").trim();
  const txnId = params.get("txn_id");
  const receiver = (params.get("receiver_email") || params.get("business") || "").trim().toLowerCase();
  const currency = (params.get("mc_currency") || "").toUpperCase();
  const paidCents = centsFromAmount(params.get("mc_gross"));
  const payer = params.get("payer_email");

  if (!orderCode) return new Response("OK");

  const [order] = await db.select().from(orders).where(eq(orders.code, orderCode)).limit(1);
  if (!order) return new Response("OK");

  if (receiver && receiver !== config.payeeEmail.toLowerCase()) {
    console.error("[inkwell] IPN receiver mismatch", receiver, config.payeeEmail);
    return new Response("OK");
  }
  if (currency && currency !== config.currency) {
    console.error("[inkwell] IPN currency mismatch", currency);
    return new Response("OK");
  }

  if (status === "Completed") {
    if (paidCents === null || paidCents < order.totalCents) {
      console.error("[inkwell] IPN underpayment", paidCents, order.totalCents, orderCode);
      return new Response("OK");
    }
    await markOrderPaid(orderCode, {
      paypalOrderId: "standard",
      paypalCaptureId: txnId,
      payerEmail: payer,
    });
    return new Response("OK");
  }

  if (status === "Refunded" || status === "Reversed") {
    await db.update(orders).set({ status: "refunded" }).where(eq(orders.id, order.id));
    await db.delete(enrollments).where(eq(enrollments.orderId, order.id));
    await notifyOrderRefunded(order);
  }

  return new Response("OK");
}
