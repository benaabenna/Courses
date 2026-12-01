"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2, Lock, ShieldCheck } from "lucide-react";
import { pushToast } from "@/components/CartProvider";
import { ErrorNote } from "@/components/ui";
import { formatMoneyExact } from "@/lib/format";

type PayPalConfig = {
  provider: "paypal" | "demo";
  clientId: string;
  currency: string;
  mode: string;
  payeeEmail: string;
  brandName: string;
};

type PayPalButtonsComponent = {
  render: (container: HTMLElement) => Promise<void> | void;
  close?: () => Promise<void> | void;
};

type PayPalNamespace = {
  Buttons: (options: {
    style?: Record<string, unknown>;
    createOrder: () => Promise<string>;
    onApprove: (data: { orderID: string }) => Promise<void>;
    onCancel?: (data: { orderID: string }) => void;
    onError?: (error: unknown) => void;
  }) => PayPalButtonsComponent;
};

declare global {
  interface Window {
    paypal?: PayPalNamespace;
  }
}

let sdkPromise: Promise<void> | null = null;

function loadPayPalSdk(clientId: string, currency: string) {
  if (typeof window === "undefined") return Promise.resolve();
  if (window.paypal) return Promise.resolve();
  if (sdkPromise) return sdkPromise;

  sdkPromise = new Promise<void>((resolve, reject) => {
    const script = document.createElement("script");
    const params = new URLSearchParams({
      "client-id": clientId,
      currency,
      intent: "capture",
      components: "buttons",
      "enable-funding": "venmo",
      "disable-funding": "credit,card",
    });
    script.src = `https://www.paypal.com/sdk/js?${params.toString()}`;
    script.async = true;
    script.onload = () => resolve();
    script.onerror = () => {
      sdkPromise = null;
      reject(new Error("The PayPal SDK could not be loaded. Check your network or PAYPAL_CLIENT_ID."));
    };
    document.body.appendChild(script);
  });
  return sdkPromise;
}

export function PayPalButtons({
  totalCents,
  getPayload,
  onComplete,
  config,
}: {
  totalCents: number;
  getPayload: () => { name: string; email: string; courseIds: number[]; couponCode: string | null } | null;
  onComplete: (orderCode: string) => void;
  config: PayPalConfig;
}) {
  const router = useRouter();
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [state, setState] = useState<"loading" | "ready" | "error" | "capturing">("loading");
  const [error, setError] = useState("");
  // Latest-value refs: the PayPal SDK must be mounted once, but these change
  // as the buyer edits the cart. Writing refs during render is unsafe in
  // concurrent mode, so they are synchronised in an effect instead.
  const payloadRef = useRef(getPayload);
  const completeRef = useRef(onComplete);
  const totalRef = useRef(totalCents);
  const routerRef = useRef(router);

  useEffect(() => {
    payloadRef.current = getPayload;
    completeRef.current = onComplete;
    totalRef.current = totalCents;
    routerRef.current = router;
  }, [getPayload, onComplete, totalCents, router]);

  useEffect(() => {
    let alive = true;
    // reset to the loading state whenever the SDK identity changes
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setState("loading");
    loadPayPalSdk(config.clientId, config.currency)
      .then(async () => {
        if (!alive || !window.paypal || !containerRef.current) return;
        containerRef.current.innerHTML = "";
        const buttons = window.paypal.Buttons({
          style: { layout: "vertical", color: "blue", shape: "pill", label: "paypal", height: 45 },
          createOrder: async () => {
            setError("");
            const payload = payloadRef.current();
            if (!payload) throw new Error("VALIDATION");
            const res = await fetch("/api/paypal/create-order", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify(payload),
            });
            const data = (await res.json()) as {
              ok: boolean;
              paypalOrderId?: string;
              orderCode?: string;
              errors?: string[];
              detail?: string;
            };
            if (!data.ok || !data.paypalOrderId) {
              const message = data.errors?.join(" ") ?? data.detail ?? "PayPal could not start the payment.";
              setError(message);
              throw new Error(message);
            }
            sessionStorage.setItem(`inkwell.pending.${data.paypalOrderId}`, data.orderCode ?? "");
            return data.paypalOrderId;
          },
          onApprove: async (data) => {
            setState("capturing");
            setError("");
            const orderCode =
              sessionStorage.getItem(`inkwell.pending.${data.orderID}`) ?? "";
            try {
              const res = await fetch("/api/paypal/capture-order", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ orderCode, paypalOrderId: data.orderID }),
              });
              const captured = (await res.json()) as { ok: boolean; orderCode?: string; error?: string; detail?: string };
              if (!captured.ok || !captured.orderCode) {
                throw new Error(captured.error ?? "Capture failed");
              }
              sessionStorage.removeItem(`inkwell.pending.${data.orderID}`);
              pushToast({
                tone: "success",
                title: "Payment captured",
                message: `PayPal confirmed ${formatMoneyExact(totalRef.current)} — courses unlocked.`,
              });
              completeRef.current(captured.orderCode);
              routerRef.current.push(`/order/${captured.orderCode}`);
            } catch (captureError) {
              setState("ready");
              const message = captureError instanceof Error ? captureError.message : "Capture failed.";
              setError(`${message} No money was taken and nothing was unlocked.`);
              pushToast({ tone: "error", title: "Payment not completed", message });
            }
          },
          onCancel: () => {
            setState("ready");
            setError("Payment cancelled in the PayPal window. Your cart is untouched.");
          },
          onError: (err) => {
            setState("ready");
            const message = err instanceof Error ? err.message : "PayPal reported an error.";
            if (message !== "VALIDATION") setError(message);
          },
        });
        await buttons.render(containerRef.current);
        setState("ready");
      })
      .catch((loadError: Error) => {
        if (!alive) return;
        setState("error");
        setError(loadError.message);
      });

    return () => {
      alive = false;
    };
    // Mount once per PayPal identity. Cart-driven values live in refs above so
    // the buttons are never torn down mid-checkout.
  }, [config.clientId, config.currency]);

  return (
    <div className="rounded-2xl border border-line bg-surface p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-display text-xl">Pay with PayPal</h2>
        <span className="inline-flex items-center gap-1.5 rounded-full border border-pine-600/25 bg-pine-50 px-2.5 py-1 text-[11px] font-semibold text-pine-800">
          <ShieldCheck className="h-3.5 w-3.5" aria-hidden />
          {config.mode === "live" ? "Live mode" : "Sandbox mode"} · {config.currency}
        </span>
      </div>
      <p className="mt-2 text-xs leading-relaxed text-ink-muted">
        You will approve the payment in a PayPal window. Funds are captured straight into the store account{" "}
        <span className="font-mono text-pine-700">{config.payeeEmail}</span> — this store never touches the money.
        Courses unlock only after PayPal confirms the capture.
      </p>

      <div className="relative mt-4 min-h-[52px]">
        <div ref={containerRef} className={state === "ready" ? "block" : "hidden"} />
        {state === "loading" ? (
          <p className="flex items-center gap-2 rounded-xl border border-line bg-paper/60 px-4 py-3.5 text-sm text-ink-muted">
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
            Loading the PayPal buttons…
          </p>
        ) : null}
        {state === "capturing" ? (
          <p className="flex items-center gap-2 rounded-xl border border-pine-600/25 bg-pine-50 px-4 py-3.5 text-sm text-pine-800">
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
            Capturing {formatMoneyExact(totalCents)} and unlocking your courses…
          </p>
        ) : null}
        {state === "error" ? (
          <p className="rounded-xl border border-clay/30 bg-[#fbeeea] px-4 py-3.5 text-sm text-clay">
            The PayPal buttons could not start. {error}
          </p>
        ) : null}
      </div>

      {error && state === "ready" ? (
        <div className="mt-3">
          <ErrorNote>{error}</ErrorNote>
        </div>
      ) : null}

      <p className="mt-3 flex items-center gap-1.5 text-[11px] text-ink-muted">
        <Lock className="h-3 w-3" aria-hidden />
        Card, PayPal balance and Venmo are all handled inside PayPal — no card details reach this server.
      </p>
    </div>
  );
}
