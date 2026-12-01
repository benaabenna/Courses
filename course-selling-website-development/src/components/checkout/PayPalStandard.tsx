"use client";

import { useState } from "react";
import { Loader2, Lock, ShieldCheck } from "lucide-react";
import { pushToast } from "@/components/CartProvider";
import { ErrorNote } from "@/components/ui";
import { formatMoneyExact } from "@/lib/format";

export function PayPalStandardPay({
  totalCents,
  payeeEmail,
  getPayload,
}: {
  totalCents: number;
  payeeEmail: string;
  getPayload: () => { name: string; email: string; courseIds: number[]; couponCode: string | null } | null;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const pay = async () => {
    setError("");
    const payload = getPayload();
    if (!payload) return;
    setBusy(true);
    try {
      const res = await fetch("/api/paypal/standard", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = (await res.json()) as {
        ok: boolean;
        action?: string;
        fields?: Record<string, string>;
        errors?: string[];
        error?: string;
      };
      if (!data.ok || !data.action || !data.fields) {
        throw new Error(data.errors?.join(" ") || data.error || "PayPal could not start this payment.");
      }

      const form = document.createElement("form");
      form.method = "POST";
      form.action = data.action;
      form.acceptCharset = "utf-8";
      Object.entries(data.fields).forEach(([name, value]) => {
        const input = document.createElement("input");
        input.type = "hidden";
        input.name = name;
        input.value = value;
        form.appendChild(input);
      });
      document.body.appendChild(form);
      form.submit();
    } catch (payError) {
      const message = payError instanceof Error ? payError.message : "PayPal could not start this payment.";
      setError(message);
      pushToast({ tone: "error", title: "PayPal did not open", message });
      setBusy(false);
    }
  };

  return (
    <section className="rounded-2xl border border-line bg-surface p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-display text-xl">Pay with PayPal</h2>
        <span className="inline-flex items-center gap-1.5 rounded-full border border-pine-600/25 bg-pine-50 px-2.5 py-1 text-[11px] font-semibold text-pine-800">
          <ShieldCheck className="h-3.5 w-3.5" aria-hidden />
          Live · paypal.com
        </span>
      </div>
      <p className="mt-2 text-xs leading-relaxed text-ink-muted">
        You will approve {formatMoneyExact(totalCents)} on PayPal. The money is paid directly to{" "}
        <span className="font-mono font-semibold text-pine-700">{payeeEmail}</span>. Courses unlock only after PayPal
        confirms the payment — this store never sees your card.
      </p>
      <button
        type="button"
        onClick={pay}
        disabled={busy}
        className="mt-4 flex w-full items-center justify-center gap-2 rounded-full bg-[#003087] px-5 py-3.5 text-sm font-semibold text-white transition hover:bg-[#00256b] disabled:opacity-70"
      >
        {busy ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : <Lock className="h-4 w-4" aria-hidden />}
        {busy ? "Opening PayPal…" : `Continue to PayPal · ${formatMoneyExact(totalCents)}`}
      </button>
      {error ? (
        <div className="mt-3">
          <ErrorNote>{error}</ErrorNote>
        </div>
      ) : null}
      <p className="mt-3 text-[11px] leading-relaxed text-ink-muted">
        PayPal account, card, or Venmo — handled on paypal.com. If you close the window before paying, nothing is
        charged and the courses stay locked.
      </p>
    </section>
  );
}
