"use client";

import { useMemo, useState } from "react";
import { Ban, Check, Loader2, PackageOpen, Receipt, Search } from "lucide-react";
import { pushToast } from "@/components/CartProvider";
import { EmptyState, Pill } from "@/components/ui";
import { formatDate, formatMoneyExact } from "@/lib/format";

export type AdminOrder = {
  id: number;
  code: string;
  customerName: string;
  customerEmail: string;
  subtotalCents: number;
  discountCents: number;
  totalCents: number;
  couponCode: string | null;
  status: string;
  paymentProvider: string;
  paypalCaptureId: string | null;
  createdAt: string;
  items: { id: number; titleSnapshot: string; priceCents: number }[];
};

export function OrdersTable({ orders }: { orders: AdminOrder[] }) {
  const [term, setTerm] = useState("");
  const [status, setStatus] = useState<"all" | "paid" | "refunded" | "pending" | "failed">("all");
  const [busyId, setBusyId] = useState<number | null>(null);
  const [rows, setRows] = useState(orders);

  const filtered = useMemo(() => {
    const query = term.trim().toLowerCase();
    return rows.filter((order) => {
      if (status !== "all" && order.status !== status) return false;
      if (!query) return true;
      return [order.code, order.customerName, order.customerEmail, ...order.items.map((item) => item.titleSnapshot)]
        .join(" ")
        .toLowerCase()
        .includes(query);
    });
  }, [rows, term, status]);

  const totals = useMemo(
    () => ({
      revenue: filtered.filter((o) => o.status === "paid").reduce((sum, order) => sum + order.totalCents, 0),
      refunded: filtered.filter((o) => o.status === "refunded").reduce((sum, order) => sum + order.totalCents, 0),
      pending: filtered.filter((o) => o.status === "pending" || o.status === "failed").length,
      units: filtered.reduce((sum, order) => sum + order.items.length, 0),
    }),
    [filtered],
  );

  const changeStatus = async (order: AdminOrder, next: "paid" | "refunded") => {
    setBusyId(order.id);
    try {
      const res = await fetch(`/api/admin/orders/${order.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: next }),
      });
      const data = (await res.json()) as { ok: boolean; error?: string };
      if (!data.ok) throw new Error(data.error ?? "Update failed");
      setRows((prev) => prev.map((row) => (row.id === order.id ? { ...row, status: next } : row)));
      pushToast({
        tone: next === "refunded" ? "info" : "success",
        title: next === "refunded" ? `Refunded ${order.code}` : `Restored ${order.code}`,
        message: next === "refunded" ? "Access revoked for this order." : "Enrolments recreated.",
      });
    } catch (error) {
      pushToast({
        tone: "error",
        title: "Could not update the order",
        message: error instanceof Error ? error.message : "Please try again.",
      });
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="rounded-2xl border border-line bg-surface">
      <div className="flex flex-wrap items-center gap-3 border-b border-line p-4">
        <div className="flex flex-1 items-center gap-2 rounded-xl border border-line bg-paper/50 px-3 py-2 sm:max-w-xs">
          <Search className="h-4 w-4 shrink-0 text-ink-muted" aria-hidden />
          <input
            value={term}
            onChange={(event) => setTerm(event.target.value)}
            placeholder="Search code, customer or course"
            className="w-full bg-transparent text-sm outline-none placeholder:text-ink-muted/70"
            aria-label="Search orders"
          />
        </div>
        <div className="flex rounded-full border border-line p-0.5">
          {(["all", "paid", "refunded", "pending", "failed"] as const).map((option) => (
            <button
              key={option}
              type="button"
              onClick={() => setStatus(option)}
              className={`rounded-full px-3 py-1.5 text-xs font-semibold capitalize transition ${
                status === option ? "bg-ink text-paper" : "text-ink-muted hover:text-ink"
              }`}
              aria-pressed={status === option}
            >
              {option}
            </button>
          ))}
        </div>
        <dl className="ml-auto flex gap-5 text-xs">
          <div>
            <dt className="text-ink-muted">Revenue</dt>
            <dd className="font-display text-base text-pine-700">{formatMoneyExact(totals.revenue)}</dd>
          </div>
          <div>
            <dt className="text-ink-muted">Refunded</dt>
            <dd className="font-display text-base text-clay">{formatMoneyExact(totals.refunded)}</dd>
          </div>
          <div>
            <dt className="text-ink-muted">Units</dt>
            <dd className="font-display text-base">{totals.units}</dd>
          </div>
          <div>
            <dt className="text-ink-muted">Uncaptured</dt>
            <dd className="font-display text-base text-amber-brand">{totals.pending}</dd>
          </div>
        </dl>
      </div>

      {filtered.length === 0 ? (
        <div className="p-6">
          <EmptyState
            icon={<PackageOpen className="h-5 w-5" aria-hidden />}
            title="No orders match that filter"
            message="Clear the search box or switch the status filter back to “all” to see every order."
            action={
              <button
                type="button"
                onClick={() => {
                  setTerm("");
                  setStatus("all");
                }}
                className="rounded-full bg-ink px-4 py-2 text-sm font-semibold text-paper transition hover:bg-pine-700"
              >
                Reset filters
              </button>
            }
          />
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[54rem] text-left text-sm">
            <thead className="border-b border-line bg-paper/60 text-[11px] tracking-wide text-ink-muted uppercase">
              <tr>
                <th className="px-4 py-3 font-semibold">Order</th>
                <th className="px-4 py-3 font-semibold">Customer</th>
                <th className="px-4 py-3 font-semibold">Items</th>
                <th className="px-4 py-3 font-semibold">Total</th>
                <th className="px-4 py-3 font-semibold">Status</th>
                <th className="px-4 py-3 text-right font-semibold">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {filtered.slice(0, 60).map((order) => (
                <tr key={order.id} className="transition-colors hover:bg-paper/50">
                  <td className="px-4 py-3">
                    <p className="font-mono text-xs">{order.code}</p>
                    <p className="mt-0.5 text-[11px] text-ink-muted">{formatDate(order.createdAt)}</p>
                  </td>
                  <td className="px-4 py-3">
                    <p className="font-medium">{order.customerName}</p>
                    <p className="text-[11px] text-ink-muted">{order.customerEmail}</p>
                  </td>
                  <td className="max-w-[18rem] px-4 py-3">
                    <ul className="space-y-0.5">
                      {order.items.map((item) => (
                        <li key={item.id} className="truncate text-xs text-ink-soft">
                          {item.titleSnapshot}
                          <span className="ml-1.5 text-ink-muted">{formatMoneyExact(item.priceCents)}</span>
                        </li>
                      ))}
                    </ul>
                    {order.couponCode ? (
                      <p className="mt-1 font-mono text-[11px] text-pine-700">{order.couponCode}</p>
                    ) : null}
                  </td>
                  <td className="px-4 py-3 font-display text-base">
                    {formatMoneyExact(order.totalCents)}
                    {order.discountCents > 0 ? (
                      <span className="ml-1 text-[11px] font-sans text-pine-700">
                        −{formatMoneyExact(order.discountCents)}
                      </span>
                    ) : null}
                  </td>
                  <td className="px-4 py-3">
                    {order.status === "paid" ? (
                      <Pill tone="pine">
                        <Check className="h-3 w-3" aria-hidden />
                        Paid
                      </Pill>
                    ) : order.status === "refunded" ? (
                      <Pill tone="clay">
                        <Ban className="h-3 w-3" aria-hidden />
                        Refunded
                      </Pill>
                    ) : order.status === "failed" ? (
                      <Pill tone="clay">Failed</Pill>
                    ) : (
                      <Pill tone="amber">Awaiting capture</Pill>
                    )}
                    <p className="mt-1 text-[11px] text-ink-muted">
                      {order.paymentProvider === "paypal"
                        ? order.paypalCaptureId
                          ? `PayPal · ${order.paypalCaptureId.slice(0, 12)}…`
                          : "PayPal · not captured"
                        : "Demo checkout"}
                    </p>
                  </td>
                  <td className="px-4 py-3 text-right">
                    <button
                      type="button"
                      disabled={busyId === order.id}
                      onClick={() => changeStatus(order, order.status === "paid" ? "refunded" : "paid")}
                      className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold transition disabled:opacity-50 ${
                        order.status === "paid"
                          ? "border-line text-ink-muted hover:border-clay hover:text-clay"
                          : "border-line text-ink-muted hover:border-pine-600 hover:text-pine-700"
                      }`}
                    >
                      {busyId === order.id ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden />
                      ) : order.status === "paid" ? (
                        <Receipt className="h-3.5 w-3.5" aria-hidden />
                      ) : (
                        <Check className="h-3.5 w-3.5" aria-hidden />
                      )}
                      {order.status === "paid" ? "Refund" : "Restore"}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {filtered.length > 60 ? (
        <p className="border-t border-line px-4 py-3 text-xs text-ink-muted">
          Showing the 60 most recent of {filtered.length} matching orders.
        </p>
      ) : null}
    </div>
  );
}
