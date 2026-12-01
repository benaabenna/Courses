import { eq } from "drizzle-orm";
import { db } from "@/db";
import { orders, orderItems, enrollments } from "@/db/schema";
import { notifyOrderRefunded } from "@/lib/email";
import { isAdmin } from "@/lib/session";
import { enforceRateLimit } from "@/lib/rate-limit";
import { csrfGuard, readJsonBody } from "@/lib/security";

export const dynamic = "force-dynamic";

export async function PATCH(request: Request, context: { params: Promise<{ id: string }> }) {
  const blocked = csrfGuard(request) ?? enforceRateLimit(request, "adminWrite");
  if (blocked) return blocked;

  if (!(await isAdmin())) {
    return Response.json({ ok: false, error: "Admin access required." }, { status: 401 });
  }
  const { id } = await context.params;
  const orderId = Number(id);
  const body = (await request.json().catch(() => ({}))) as { status?: string };
  const status = body.status === "refunded" ? "refunded" : "paid";

  const [order] = await db.select().from(orders).where(eq(orders.id, orderId)).limit(1);
  if (!order) return Response.json({ ok: false, error: "Order not found." }, { status: 404 });

  await db.update(orders).set({ status }).where(eq(orders.id, orderId));

  if (status === "refunded") {
    await db.delete(enrollments).where(eq(enrollments.orderId, orderId));
    await notifyOrderRefunded(order);
  } else {
    const items = await db.select().from(orderItems).where(eq(orderItems.orderId, orderId));
    for (const item of items) {
      await db
        .insert(enrollments)
        .values({
          orderId,
          courseId: item.courseId,
          email: order.customerEmail,
          name: order.customerName,
          createdAt: order.createdAt,
        })
        .onConflictDoNothing();
    }
  }

  return Response.json({ ok: true, status });
}
