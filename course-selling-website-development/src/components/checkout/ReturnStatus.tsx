"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2, ShieldCheck } from "lucide-react";
import { ErrorNote } from "@/components/ui";

export function ReturnStatus({ orderCode }: { orderCode: string }) {
  const router = useRouter();
  // An invalid code is a pure function of the prop, so it is derived here
  // rather than set inside an effect.
  const invalidCode = !/^INK-[A-Z0-9]{4}-[A-Z0-9]{4}$/.test(orderCode);
  const [message, setMessage] = useState("Waiting for PayPal to confirm the payment…");
  const [failed, setFailed] = useState(invalidCode);

  useEffect(() => {
    if (invalidCode) return;

    let stopped = false;
    let attempts = 0;

    const poll = async () => {
      attempts += 1;
      try {
        const res = await fetch(`/api/orders/status?code=${encodeURIComponent(orderCode)}`, { cache: "no-store" });
        const data = (await res.json()) as { ok: boolean; status?: string };
        if (stopped) return;
        if (data.status === "paid") {
          router.replace(`/order/${orderCode}`);
          return;
        }
        if (data.status === "failed" || data.status === "refunded") {
          setFailed(true);
          setMessage("PayPal did not complete this payment. Nothing was unlocked.");
          return;
        }
      } catch {
        /* keep polling */
      }
      if (attempts >= 20) {
        setFailed(true);
        setMessage(
          "PayPal has not confirmed this payment yet. If you approved it, wait a minute and open My learning with the same email. If you did not pay, nothing was charged.",
        );
        return;
      }
      window.setTimeout(poll, 3000);
    };

    void poll();
    return () => {
      stopped = true;
    };
  }, [orderCode, router, invalidCode]);

  return (
    <div className="rounded-3xl border border-line bg-surface p-8 text-center">
      <span className="mx-auto grid h-12 w-12 place-items-center rounded-2xl bg-pine-50 text-pine-700">
        {failed ? <ShieldCheck className="h-5 w-5" aria-hidden /> : <Loader2 className="h-5 w-5 animate-spin" aria-hidden />}
      </span>
      <h1 className="mt-4 font-display text-3xl">
        {failed ? "Payment not confirmed yet" : "Confirming with PayPal"}
      </h1>
      <p className="mt-3 text-sm leading-relaxed text-ink-muted">{message}</p>
      {orderCode ? <p className="mt-3 font-mono text-xs text-ink-muted">{orderCode}</p> : null}
      {failed ? (
        <div className="mt-5 text-left">
          <ErrorNote>{message}</ErrorNote>
          <a
            href="/checkout"
            className="mt-4 inline-flex rounded-full bg-ink px-4 py-2.5 text-sm font-semibold text-paper"
          >
            Back to checkout
          </a>
        </div>
      ) : null}
    </div>
  );
}
