import type { Metadata } from "next";
import { BadgeCheck, Lock, RefreshCcw, ShieldCheck } from "lucide-react";
import { CheckoutForm } from "@/components/checkout/CheckoutForm";
import { config, isPayPalConfigured } from "@/lib/config";
import Link from "next/link";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Checkout",
  description: "Complete your Inkwell Academy purchase — lifetime access, 30-day refund, certificate on completion.",
};

export default function CheckoutPage() {
  return (
    <>
      <section className="border-b border-line bg-surface/70">
        <div className="grid-paper-light mx-auto max-w-[86rem] px-4 py-10 sm:px-6 lg:px-8">
          <nav aria-label="Breadcrumb" className="text-xs text-ink-muted">
            <Link href="/" className="transition hover:text-pine-700">
              Home
            </Link>
            <span className="mx-1.5" aria-hidden>
              /
            </span>
            <Link href="/courses" className="transition hover:text-pine-700">
              Catalogue
            </Link>
            <span className="mx-1.5" aria-hidden>
              /
            </span>
            <span className="text-ink-soft">Checkout</span>
          </nav>
          <div className="mt-4 flex flex-wrap items-end justify-between gap-6">
            <div>
              <h1 className="font-display text-[clamp(2rem,4.4vw,3rem)] leading-[1.04]">
                One payment, <span className="text-pine-700">lifetime access.</span>
              </h1>
              <p className="mt-3 max-w-xl text-sm leading-relaxed text-ink-muted">
                No subscription, no seat fees, no upsell on the thank-you page. Pay once and every future revision of
                the course is included.
              </p>
              <p className="mt-3 inline-flex flex-wrap items-center gap-2 rounded-full border border-line bg-surface px-3 py-1.5 text-[11px] text-ink-muted">
                <BadgeCheck className="h-3.5 w-3.5 text-pine-600" aria-hidden />
                {isPayPalConfigured() ? (
                  <>
                    Payments are captured by PayPal ({config.paypalMode}) directly into
                    <span className="font-mono font-semibold text-pine-700">{config.payeeEmail}</span>
                  </>
                ) : (
                  <>
                    Live PayPal hosted button CMCW5TPG3DJR4. PayPal pays
                    <span className="font-mono font-semibold text-pine-700">{config.payeeEmail}</span>
                  </>
                )}
              </p>
            </div>
            <ul className="grid gap-2 text-xs text-ink-muted sm:grid-cols-2">
              {[
                { icon: Lock, label: "Encrypted demo checkout" },
                { icon: RefreshCcw, label: "30-day refund policy" },
                { icon: BadgeCheck, label: "Certificate on completion" },
                { icon: ShieldCheck, label: "Access tied to your email" },
              ].map((item) => (
                <li key={item.label} className="flex items-center gap-2">
                  <item.icon className="h-4 w-4 text-pine-600" aria-hidden />
                  {item.label}
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-[86rem] px-4 py-10 sm:px-6 lg:px-8">
        <CheckoutForm />
      </section>
    </>
  );
}
