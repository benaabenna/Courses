import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft, LifeBuoy } from "lucide-react";
import { ReceiptLookup } from "@/components/order/ReceiptLookup";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Find your receipt",
  description: "Look up an Inkwell Academy order by code and email to re-open your receipt and learning library.",
  robots: { index: false },
};

export default function OrderLookupPage() {
  return (
    <section className="mx-auto max-w-2xl px-4 py-14 sm:px-6">
      <Link
        href="/learn"
        className="inline-flex items-center gap-1.5 rounded-full border border-line px-3 py-1.5 text-xs font-semibold text-ink-soft transition hover:border-ink"
      >
        <ArrowLeft className="h-3.5 w-3.5" aria-hidden />
        Back to My learning
      </Link>

      <div className="mt-6 flex items-start gap-4">
        <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl border border-line bg-surface text-pine-700">
          <LifeBuoy className="h-5 w-5" aria-hidden />
        </span>
        <div>
          <h1 className="font-display text-[clamp(1.8rem,4vw,2.6rem)] leading-tight">Find your receipt</h1>
          <p className="mt-2 text-sm leading-relaxed text-ink-muted">
            Lost the confirmation email? Enter the order code from your receipt and the email you checked out with.
            Both have to match — this page will not reveal an order from a code alone.
          </p>
        </div>
      </div>

      <div className="mt-8">
        <ReceiptLookup />
      </div>

      <div className="mt-8 rounded-2xl border border-line bg-surface p-5">
        <h2 className="font-display text-lg">Still stuck?</h2>
        <ul className="mt-3 space-y-2 text-sm text-ink-muted">
          <li>
            Your learning library is keyed to your email — signing in at{" "}
            <Link href="/learn" className="font-semibold text-pine-700 underline decoration-dotted">
              My learning
            </Link>{" "}
            restores every enrolment without needing the order code.
          </li>
          <li>Refunds run for 30 days from the date on the receipt.</li>
          <li>Order codes look like INK-4KD9-2PMX and appear on the receipt and in your confirmation email.</li>
        </ul>
      </div>
    </section>
  );
}
