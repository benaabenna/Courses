"use client";

import { useEffect, useState } from "react";
import { ShieldCheck } from "lucide-react";

/**
 * Live PayPal hosted button from the merchant dashboard.
 * The client id is public by design — PayPal expects it in the page.
 * The charged amount is the price saved on this button in PayPal, not a
 * number this page can override.
 */
export const PAYPAL_HOSTED_CLIENT_ID =
  "BAAz-ifh3q_sS-Qy5M4I8RqG95--_tgG6XxuXnbs_8g1n5Z6k_BHMXmYsRd9eq4ZQzsLlfen_JJhZ0oCZY";
export const PAYPAL_HOSTED_BUTTON_ID = "CMCW5TPG3DJR4";

const CONTAINER_ID = `paypal-container-${PAYPAL_HOSTED_BUTTON_ID}`;
const SDK_SRC = `https://www.paypal.com/sdk/js?client-id=${PAYPAL_HOSTED_CLIENT_ID}&components=hosted-buttons&disable-funding=venmo&currency=USD`;

type HostedPayPal = {
  HostedButtons?: (options: { hostedButtonId: string }) => { render: (selector: string) => Promise<void> | void };
};

function hostedPaypal(): HostedPayPal | undefined {
  return window.paypal as HostedPayPal | undefined;
}

export function PayPalHostedButton() {
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;

    const render = () => {
      const paypal = hostedPaypal();
      if (cancelled || !paypal?.HostedButtons) return;
      const container = document.getElementById(CONTAINER_ID);
      if (!container) return;
      container.innerHTML = "";
      try {
        void Promise.resolve(
          paypal.HostedButtons({ hostedButtonId: PAYPAL_HOSTED_BUTTON_ID }).render(`#${CONTAINER_ID}`),
        ).catch((renderError: unknown) => {
          if (!cancelled) {
            setError(renderError instanceof Error ? renderError.message : "PayPal could not draw the button.");
          }
        });
      } catch (renderError) {
        if (!cancelled) {
          setError(renderError instanceof Error ? renderError.message : "PayPal could not draw the button.");
        }
      }
    };

    const existing = document.querySelector<HTMLScriptElement>("script[data-paypal-hosted='1']");
    if (hostedPaypal()?.HostedButtons) {
      render();
    } else if (existing) {
      existing.addEventListener("load", render);
    } else {
      const script = document.createElement("script");
      script.src = SDK_SRC;
      script.async = true;
      script.dataset.paypalHosted = "1";
      script.onload = render;
      script.onerror = () => {
        if (!cancelled) setError("The PayPal script did not load. Check that this page can reach paypal.com.");
      };
      document.body.appendChild(script);
    }

    return () => {
      cancelled = true;
      const container = document.getElementById(CONTAINER_ID);
      if (container) container.innerHTML = "";
    };
  }, []);

  return (
    <section className="rounded-2xl border border-line bg-surface p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-display text-xl">Pay with PayPal</h2>
        <span className="inline-flex items-center gap-1.5 rounded-full border border-pine-600/25 bg-pine-50 px-2.5 py-1 text-[11px] font-semibold text-pine-800">
          <ShieldCheck className="h-3.5 w-3.5" aria-hidden />
          Live button · {PAYPAL_HOSTED_BUTTON_ID}
        </span>
      </div>
      <p className="mt-2 text-xs leading-relaxed text-ink-muted">
        This is the hosted button from your PayPal account. PayPal charges the price saved on that button and pays
        your account directly. Card details stay on PayPal.
      </p>
      <div id={CONTAINER_ID} className="mt-4 min-h-14" />
      {error ? <p className="mt-3 text-xs text-clay">{error}</p> : null}
    </section>
  );
}
