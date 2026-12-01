import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowRight, BadgeCheck, CalendarClock, CheckCircle2, Mail, Receipt } from "lucide-react";
import { PrintButton } from "@/components/PrintButton";
import { Pill, Thumb } from "@/components/ui";
import { config } from "@/lib/config";
import { getOrderByCode } from "@/lib/data";
import { formatDate, formatMoneyExact, initials, levelLabel } from "@/lib/format";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Order confirmed",
  robots: { index: false },
};

export default async function OrderPage({ params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  const data = await getOrderByCode(code);
  if (!data) notFound();

  const { order, items } = data;

  return (
    <>
      <section className="noise relative overflow-hidden bg-ink text-paper">
        <div className="grid-paper pointer-events-none absolute inset-0 opacity-60" />
        <div
          className="animate-float-slow pointer-events-none absolute -left-20 top-0 h-80 w-80 rounded-full opacity-40 blur-3xl"
          style={{ background: "radial-gradient(circle, #17795a 0%, transparent 70%)" }}
        />
        <div className="relative mx-auto max-w-[86rem] px-4 py-14 sm:px-6 lg:px-8">
          <span className="inline-flex items-center gap-2 rounded-full border border-pine-300/30 bg-pine-500/15 px-3 py-1.5 text-[11px] font-semibold tracking-[0.16em] text-pine-200 uppercase">
            <CheckCircle2 className="h-3.5 w-3.5" aria-hidden />
            Payment complete
          </span>
          <h1 className="mt-5 max-w-2xl font-display text-[clamp(2.2rem,5vw,3.6rem)] leading-[1.02]">
            Thank you, {order.customerName.split(" ")[0]}. Your seats are ready.
          </h1>
          <p className="mt-4 max-w-xl text-sm leading-relaxed text-pine-100/80">
            A receipt is on its way to <span className="font-semibold text-paper">{order.customerEmail}</span>. Every
            course below is now in your learning library with lifetime access.
          </p>
          <dl className="mt-8 flex flex-wrap gap-8 border-t border-white/10 pt-6 text-sm">
            <div>
              <dt className="text-[10px] font-semibold tracking-[0.18em] text-pine-200 uppercase">Order</dt>
              <dd className="mt-1 font-mono">{order.code}</dd>
            </div>
            <div>
              <dt className="text-[10px] font-semibold tracking-[0.18em] text-pine-200 uppercase">Date</dt>
              <dd className="mt-1">{formatDate(order.createdAt)}</dd>
            </div>
            <div>
              <dt className="text-[10px] font-semibold tracking-[0.18em] text-pine-200 uppercase">Total paid</dt>
              <dd className="mt-1 font-display text-2xl">{formatMoneyExact(order.totalCents)}</dd>
            </div>
            {order.couponCode ? (
              <div>
                <dt className="text-[10px] font-semibold tracking-[0.18em] text-pine-200 uppercase">Coupon</dt>
                <dd className="mt-1 font-mono">{order.couponCode}</dd>
              </div>
            ) : null}
            <div>
              <dt className="text-[10px] font-semibold tracking-[0.18em] text-pine-200 uppercase">Paid with</dt>
              <dd className="mt-1">
                {order.paymentProvider === "paypal" ? (
                  <span className="font-mono text-xs">
                    PayPal {order.paypalCaptureId ? `· ${order.paypalCaptureId.slice(0, 17)}…` : "· captured"}
                  </span>
                ) : (
                  <span className="text-xs text-pine-100/80">Demo checkout (no charge)</span>
                )}
              </dd>
            </div>
          </dl>
        </div>
      </section>

      <section className="mx-auto max-w-[86rem] px-4 py-12 sm:px-6 lg:px-8">
        <div className="grid gap-8 lg:grid-cols-[1.3fr_0.7fr]">
          <div>
            <h2 className="font-display text-2xl">Your library</h2>
            <ul className="mt-5 space-y-4">
              {items.map((item) => (
                <li key={item.id} className="card-lift flex flex-wrap items-center gap-4 rounded-2xl border border-line bg-surface p-4">
                  <Thumb
                    src={item.course.thumbnailUrl}
                    alt=""
                    monogram={initials(item.course.title)}
                    className="h-20 w-28 shrink-0 rounded-xl"
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <Pill tone="pine">Enrolled</Pill>
                      <Pill>{levelLabel(item.course.level)}</Pill>
                    </div>
                    <h3 className="mt-2 font-display text-lg leading-snug">{item.titleSnapshot}</h3>
                    <p className="mt-1 text-xs text-ink-muted">
                      Paid {formatMoneyExact(item.priceCents)} · lifetime access
                    </p>
                  </div>
                  <Link
                    href={`/learn/${item.course.slug}`}
                    className="group inline-flex items-center gap-1.5 rounded-full bg-ink px-4 py-2.5 text-sm font-semibold text-paper transition hover:bg-pine-700"
                  >
                    Start learning
                    <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" aria-hidden />
                  </Link>
                </li>
              ))}
            </ul>

            <div className="mt-8 rounded-2xl border border-line bg-surface p-6">
              <h3 className="flex items-center gap-2 font-display text-lg">
                <CalendarClock className="h-4 w-4 text-pine-700" aria-hidden />
                What happens next
              </h3>
              <ol className="mt-4 space-y-3 text-sm text-ink-soft">
                {[
                  "Open any course and work through the lessons at your own pace — progress is saved per lesson.",
                  "Quizzes and exercises unlock as you go; reference solutions are downloadable.",
                  "Reach 100% of the lessons to unlock your certificate with a verification link.",
                  "Changed your mind? Refunds run for 30 days from the date on this receipt.",
                ].map((step, index) => (
                  <li key={step} className="flex gap-3">
                    <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-pine-50 font-mono text-[11px] text-pine-700">
                      {index + 1}
                    </span>
                    {step}
                  </li>
                ))}
              </ol>
            </div>
          </div>

          <aside className="space-y-4">
            <div className="rounded-2xl border border-line bg-surface p-6">
              <h3 className="flex items-center gap-2 font-display text-lg">
                <Receipt className="h-4 w-4 text-pine-700" aria-hidden />
                Receipt
              </h3>
              <dl className="mt-4 space-y-2 text-sm">
                {items.map((item) => (
                  <div key={item.id} className="flex justify-between gap-3 text-ink-muted">
                    <dt className="truncate">{item.titleSnapshot}</dt>
                    <dd className="shrink-0">{formatMoneyExact(item.priceCents)}</dd>
                  </div>
                ))}
                <div className="flex justify-between border-t border-line pt-2 text-ink-muted">
                  <dt>Subtotal</dt>
                  <dd>{formatMoneyExact(order.subtotalCents)}</dd>
                </div>
                <div className="flex justify-between text-pine-700">
                  <dt>Discount</dt>
                  <dd>−{formatMoneyExact(order.discountCents)}</dd>
                </div>
                <div className="flex justify-between border-t border-line pt-2 font-display text-xl">
                  <dt>Total</dt>
                  <dd>{formatMoneyExact(order.totalCents)}</dd>
                </div>
              </dl>
              <p className="mt-3 text-[11px] leading-relaxed text-ink-muted">
                {order.paymentProvider === "paypal" ? (
                  <>
                    Captured through PayPal
                    {order.payerEmail ? ` from ${order.payerEmail}` : ""} into the store account{" "}
                    <span className="font-mono text-pine-700">{config.payeeEmail}</span>
                    {order.paypalCaptureId ? (
                      <>
                        {" "}· capture id <span className="font-mono">{order.paypalCaptureId}</span>
                      </>
                    ) : null}
                    .
                  </>
                ) : (
                  <>
                    Paid through the offline demo checkout — no payment provider was contacted and nothing was charged.
                  </>
                )}
              </p>
              <PrintButton />
            </div>

            <div className="rounded-2xl border border-pine-600/25 bg-pine-50 p-6">
              <h3 className="flex items-center gap-2 font-display text-lg text-pine-900">
                <Mail className="h-4 w-4" aria-hidden />
                Access details
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-pine-900/80">
                Your learning library is keyed to <strong>{order.customerEmail}</strong>. Enter that email on the My
                learning page from any device to pick up where you left off.
              </p>
              <Link
                href="/learn"
                className="mt-4 inline-flex items-center gap-1.5 rounded-full bg-pine-700 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-pine-800"
              >
                <BadgeCheck className="h-4 w-4" aria-hidden />
                Open My learning
              </Link>
            </div>

            <Link
              href="/courses"
              className="block rounded-2xl border border-line bg-surface p-6 text-sm transition hover:border-ink"
            >
              <span className="font-display text-lg">Keep browsing</span>
              <span className="mt-1 block text-ink-muted">
                Bundle three courses with code STUDY25 for 25% off your next order.
              </span>
              <span className="mt-3 inline-flex items-center gap-1.5 font-semibold text-pine-700">
                Back to the catalogue
                <ArrowRight className="h-4 w-4" aria-hidden />
              </span>
            </Link>
          </aside>
        </div>
      </section>
    </>
  );
}
