import type { Metadata } from "next";
import { Receipt } from "lucide-react";
import { AdminLogin } from "@/components/admin/AdminLogin";
import { OrdersTable, type AdminOrder } from "@/components/admin/OrdersTable";
import { listAllOrders } from "@/lib/data";
import { config } from "@/lib/config";
import { isAdmin } from "@/lib/session";
import { formatMoney } from "@/lib/format";

export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "Orders" };

export default async function AdminOrdersPage() {
  if (!(await isAdmin())) return <AdminLogin adminEmail={config.adminEmail} adminPassword={config.adminPassword} />;

  const grouped = await listAllOrders();
  const rows: AdminOrder[] = grouped.map(({ order, items }) => ({
    id: order.id,
    code: order.code,
    customerName: order.customerName,
    customerEmail: order.customerEmail,
    subtotalCents: order.subtotalCents,
    discountCents: order.discountCents,
    totalCents: order.totalCents,
    couponCode: order.couponCode,
    status: order.status,
    paymentProvider: order.paymentProvider,
    paypalCaptureId: order.paypalCaptureId,
    createdAt: order.createdAt.toISOString(),
    items: items.map((item) => ({
      id: item.id,
      titleSnapshot: item.titleSnapshot,
      priceCents: item.priceCents,
    })),
  }));

  const paid = rows.filter((row) => row.status === "paid");
  const refunded = rows.filter((row) => row.status === "refunded");
  const pending = rows.filter((row) => row.status === "pending" || row.status === "failed");
  const paypalPaid = paid.filter((row) => row.paymentProvider === "paypal");

  return (
    <section className="mx-auto max-w-[86rem] px-4 py-10 sm:px-6 lg:px-8">
      <header className="mb-8">
        <p className="flex items-center gap-2 font-mono text-[11px] tracking-[0.2em] text-pine-700 uppercase">
          <Receipt className="h-3.5 w-3.5" aria-hidden />
          Commerce
        </p>
        <h1 className="mt-2 font-display text-[clamp(1.9rem,4vw,2.8rem)] leading-tight">Orders</h1>
        <p className="mt-2 max-w-2xl text-sm leading-relaxed text-ink-muted">
          Every order written by checkout, plus the seeded history used for analytics. Refunding an order revokes the
          enrolments attached to it; restoring recreates them.
        </p>
        <dl className="mt-6 flex flex-wrap gap-8">
          <div>
            <dt className="text-[10px] font-semibold tracking-[0.16em] text-ink-muted uppercase">Paid orders</dt>
            <dd className="mt-1 font-display text-2xl">{paid.length}</dd>
          </div>
          <div>
            <dt className="text-[10px] font-semibold tracking-[0.16em] text-ink-muted uppercase">Paid revenue</dt>
            <dd className="mt-1 font-display text-2xl text-pine-700">
              {formatMoney(paid.reduce((sum, row) => sum + row.totalCents, 0))}
            </dd>
          </div>
          <div>
            <dt className="text-[10px] font-semibold tracking-[0.16em] text-ink-muted uppercase">Refunded</dt>
            <dd className="mt-1 font-display text-2xl text-clay">{refunded.length}</dd>
          </div>
          <div>
            <dt className="text-[10px] font-semibold tracking-[0.16em] text-ink-muted uppercase">Via PayPal</dt>
            <dd className="mt-1 font-display text-2xl">
              {paypalPaid.length}
              <span className="ml-1 text-xs font-sans text-ink-muted">
                {formatMoney(paypalPaid.reduce((sum, row) => sum + row.totalCents, 0))}
              </span>
            </dd>
          </div>
          <div>
            <dt className="text-[10px] font-semibold tracking-[0.16em] text-ink-muted uppercase">Uncaptured</dt>
            <dd className="mt-1 font-display text-2xl text-amber-brand">{pending.length}</dd>
          </div>
          <div>
            <dt className="text-[10px] font-semibold tracking-[0.16em] text-ink-muted uppercase">Discounts given</dt>
            <dd className="mt-1 font-display text-2xl">
              {formatMoney(rows.reduce((sum, row) => sum + row.discountCents, 0))}
            </dd>
          </div>
        </dl>
      </header>

      <OrdersTable orders={rows} />
    </section>
  );
}
