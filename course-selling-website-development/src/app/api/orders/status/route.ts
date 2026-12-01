import { eq } from "drizzle-orm";
import { db } from "@/db";
import { orders } from "@/db/schema";
import { enforceRateLimit } from "@/lib/rate-limit";

export const dynamic = "force-dynamic";

/** Minimal status poll used after PayPal redirects the buyer back. No PII. */
export async function GET(request: Request) {
  const limited = enforceRateLimit(request, "checkout");
  if (limited) return limited;

  const code = new URL(request.url).searchParams.get("code")?.trim().slice(0, 40) ?? "";
  if (!/^INK-[A-Z0-9]{4}-[A-Z0-9]{4}$/.test(code)) {
    return Response.json({ ok: false, error: "Unknown order code." }, { status: 400 });
  }

  const [order] = await db.select({ status: orders.status }).from(orders).where(eq(orders.code, code)).limit(1);
  if (!order) return Response.json({ ok: false, error: "Order not found." }, { status: 404 });

  return Response.json({ ok: true, orderCode: code, status: order.status });
}
