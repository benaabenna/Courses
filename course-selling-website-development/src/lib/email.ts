import { desc, eq, sql } from "drizzle-orm";
import { db } from "@/db";
import { notifications, type Order } from "@/db/schema";
import { config } from "@/lib/config";
import { formatDate, formatMoneyExact } from "@/lib/format";

/**
 * Email delivery with a real provider and a durable fallback.
 *
 * - If RESEND_API_KEY is set, mail is sent through the Resend HTTP API and the
 *   result (sent / failed + error) is recorded in the `notifications` table.
 * - Otherwise every message is written to the same table as an "outbox" entry
 *   so nothing is silently lost — you can read and resend them from
 *   /admin/outbox once a key is configured.
 */

export type MailMessage = {
  to: string;
  subject: string;
  text: string;
  html?: string;
  kind?: string;
  orderId?: number;
};

export async function sendEmail(message: MailMessage) {
  const channel = config.resendApiKey ? "resend" : "outbox";

  const [row] = await db
    .insert(notifications)
    .values({
      toEmail: message.to,
      subject: message.subject,
      body: message.text,
      kind: message.kind ?? "order",
      channel,
      status: "queued",
      orderId: message.orderId ?? null,
    })
    .returning();

  if (!config.resendApiKey) return { id: row.id, status: "queued" as const, channel };

  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${config.resendApiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from: config.emailFrom,
        to: [message.to],
        subject: message.subject,
        text: message.text,
        html: message.html ?? undefined,
      }),
      cache: "no-store",
    });
    if (!res.ok) {
      const detail = (await res.text()).slice(0, 300);
      await db.update(notifications).set({ status: "failed", error: detail }).where(eq(notifications.id, row.id));
      return { id: row.id, status: "failed" as const, channel, error: detail };
    }
    await db.update(notifications).set({ status: "sent" }).where(eq(notifications.id, row.id));
    return { id: row.id, status: "sent" as const, channel };
  } catch (error) {
    const detail = error instanceof Error ? error.message : "Unknown transport error";
    await db.update(notifications).set({ status: "failed", error: detail }).where(eq(notifications.id, row.id));
    return { id: row.id, status: "failed" as const, channel, error: detail };
  }
}

/* ------------------------------------------------------------------ */
/* templates                                                           */
/* ------------------------------------------------------------------ */

type OrderItem = { titleSnapshot: string; priceCents: number; courseSlug?: string | null };

function receiptText(order: Order, items: OrderItem[]) {
  const lines = items.map((item) => `  • ${item.titleSnapshot} — ${formatMoneyExact(item.priceCents)}`).join("\n");
  return `${config.storeName} — receipt ${order.code}

Thank you, ${order.customerName}.

${lines}

  Subtotal        ${formatMoneyExact(order.subtotalCents)}
  Discount        -${formatMoneyExact(order.discountCents)}${order.couponCode ? ` (${order.couponCode})` : ""}
  Total paid      ${formatMoneyExact(order.totalCents)}

Paid with ${order.paymentProvider === "paypal" ? `PayPal${order.payerEmail ? ` (${order.payerEmail})` : ""}` : "demo card"} on ${formatDate(order.paidAt ?? order.createdAt)}.

Your courses are in your learning library, keyed to ${order.customerEmail}:
  ${config.storeUrl || "http://localhost:3000"}/learn

Lifetime access, every future revision included, and a 30-day refund window.
Reply to this email and a human will sort it out.
`;
}

function receiptHtml(order: Order, items: OrderItem[]) {
  const rows = items
    .map(
      (item) =>
        `<tr><td style="padding:8px 0;border-bottom:1px solid #e2e0d6">${item.titleSnapshot}</td><td align="right" style="padding:8px 0;border-bottom:1px solid #e2e0d6">${formatMoneyExact(item.priceCents)}</td></tr>`,
    )
    .join("");
  return `<div style="font-family:Helvetica,Arial,sans-serif;color:#161a18;max-width:560px">
  <h1 style="font-size:22px;margin:0 0 4px">${config.storeName}</h1>
  <p style="margin:0 0 20px;color:#5f6b64;font-size:13px">Receipt ${order.code} · ${formatDate(order.paidAt ?? order.createdAt)}</p>
  <p style="font-size:15px">Thank you, ${order.customerName} — your courses are unlocked.</p>
  <table style="width:100%;border-collapse:collapse;font-size:14px;margin:16px 0">
    ${rows}
    <tr><td style="padding-top:12px;font-weight:bold">Total paid</td><td align="right" style="padding-top:12px;font-weight:bold">${formatMoneyExact(order.totalCents)}</td></tr>
  </table>
  <p style="font-size:13px;color:#5f6b64">Paid with ${order.paymentProvider === "paypal" ? "PayPal" : "demo card"}${order.couponCode ? ` · coupon ${order.couponCode}` : ""}</p>
  <p style="margin-top:24px"><a href="${config.storeUrl || ""}/learn" style="background:#0d6b4f;color:#fff;text-decoration:none;padding:12px 20px;border-radius:999px;font-size:14px">Open my learning library</a></p>
  <p style="font-size:12px;color:#5f6b64;margin-top:24px">Lifetime access · 30-day refund · certificates on completion</p>
</div>`;
}

export async function notifyOrderPaid(order: Order, items: OrderItem[]) {
  await sendEmail({
    to: order.customerEmail,
    subject: `Your ${config.storeName} receipt — ${order.code}`,
    text: receiptText(order, items),
    html: receiptHtml(order, items),
    kind: "receipt",
    orderId: order.id,
  });

  await sendEmail({
    to: config.notifyEmail,
    subject: `New sale ${order.code} · ${formatMoneyExact(order.totalCents)} · ${items.length} course${items.length === 1 ? "" : "s"}`,
    text: `New order captured.

  Order      ${order.code}
  Customer   ${order.customerName} <${order.customerEmail}>
  Total      ${formatMoneyExact(order.totalCents)}
  Paid with  ${order.paymentProvider === "paypal" ? `PayPal (payer: ${order.payerEmail ?? "n/a"}, capture ${order.paypalCaptureId ?? "n/a"})` : "demo checkout"}
  Courses    ${items.map((item) => item.titleSnapshot).join(", ")}

Funds${order.paymentProvider === "paypal" ? ` land in the PayPal account ${config.payeeEmail}` : " are simulated in demo mode"}.
Manage the order at ${(config.storeUrl || "http://localhost:3000") + "/admin/orders"}.
`,
    kind: "admin",
    orderId: order.id,
  });
}

export async function notifyOrderRefunded(order: Order) {
  await sendEmail({
    to: config.notifyEmail,
    subject: `Refund issued · ${order.code} · ${formatMoneyExact(order.totalCents)}`,
    text: `Order ${order.code} for ${order.customerName} <${order.customerEmail}> was marked refunded in the studio.
Enrolments attached to the order were revoked. Issue the money back from your PayPal activity log.`,
    kind: "admin",
    orderId: order.id,
  });
}

/** Re-attempts delivery of an outbox entry in place (used by /admin/outbox). */
export async function resendNotification(id: number) {
  const [row] = await db.select().from(notifications).where(eq(notifications.id, id)).limit(1);
  if (!row) return { ok: false as const, error: "That notification no longer exists." };

  if (!config.resendApiKey) {
    await db
      .update(notifications)
      .set({
        status: "queued",
        channel: "outbox",
        error: "RESEND_API_KEY is not set — message kept in the outbox.",
      })
      .where(eq(notifications.id, id));
    return {
      ok: false as const,
      error:
        "No mail provider is configured. Add RESEND_API_KEY (and EMAIL_FROM) to .env, then retry — messages stay queued here until then.",
    };
  }

  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${config.resendApiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from: config.emailFrom,
        to: [row.toEmail],
        subject: row.subject,
        text: row.body,
      }),
      cache: "no-store",
    });
    if (!res.ok) {
      const detail = (await res.text()).slice(0, 300);
      await db
        .update(notifications)
        .set({ status: "failed", channel: "resend", error: detail })
        .where(eq(notifications.id, id));
      return { ok: false as const, error: detail };
    }
    await db
      .update(notifications)
      .set({ status: "sent", channel: "resend", error: null })
      .where(eq(notifications.id, id));
    return { ok: true as const };
  } catch (error) {
    const detail = error instanceof Error ? error.message : "Unknown transport error";
    await db.update(notifications).set({ status: "failed", error: detail }).where(eq(notifications.id, id));
    return { ok: false as const, error: detail };
  }
}

export async function listNotifications(limit = 60) {
  return db.select().from(notifications).orderBy(desc(notifications.createdAt), desc(notifications.id)).limit(limit);
}

export async function countNotifications() {
  const [row] = await db
    .select({
      total: sql<number>`count(*)::int`,
      sent: sql<number>`count(*) filter (where status = 'sent')::int`,
      queued: sql<number>`count(*) filter (where status = 'queued')::int`,
      failed: sql<number>`count(*) filter (where status = 'failed')::int`,
    })
    .from(notifications);
  return { total: row?.total ?? 0, sent: row?.sent ?? 0, queued: row?.queued ?? 0, failed: row?.failed ?? 0 };
}
