import { config } from "@/lib/config";

/**
 * Live PayPal Website Payments Standard.
 *
 * This does not need a REST client id or secret. The buyer is sent to
 * paypal.com and the money is paid directly into PAYPAL_PAYEE_EMAIL
 * (mwashbenarrrd@gmail.com). We only unlock a course after PayPal's IPN
 * confirms the payment.
 */

export const PAYPAL_CHECKOUT_URL = "https://www.paypal.com/cgi-bin/webscr";
export const PAYPAL_IPN_VERIFY_URL = "https://ipnpb.paypal.com/cgi-bin/webscr";

export type StandardLine = { name: string; unitCents: number };

export function paypalConfiguredForRealPayments() {
  return Boolean(config.payeeEmail && config.payeeEmail.includes("@"));
}

export function requestOrigin(request: Request) {
  if (config.storeUrl) return config.storeUrl.replace(/\/$/, "");
  const forwardedHost = request.headers.get("x-forwarded-host");
  const host = (forwardedHost || request.headers.get("host") || "").split(",")[0]?.trim();
  if (!host || /^(localhost|127\.0\.0\.1|0\.0\.0\.0)(:|$)/.test(host)) return "";
  const proto = request.headers.get("x-forwarded-proto") || "https";
  return `${proto}://${host}`;
}

export function buildPayPalFields(input: {
  orderCode: string;
  lines: StandardLine[];
  discountCents: number;
  origin: string;
}) {
  const fields: Record<string, string> = {
    cmd: "_cart",
    upload: "1",
    business: config.payeeEmail,
    currency_code: config.currency,
    invoice: input.orderCode,
    custom: input.orderCode,
    no_shipping: "1",
    no_note: "1",
    charset: "utf-8",
    rm: "1",
    bn: "Inkwell_BuyNow",
  };

  if (input.origin) {
    fields.notify_url = `${input.origin}/api/paypal/ipn`;
    fields.return = `${input.origin}/checkout/return?order=${encodeURIComponent(input.orderCode)}`;
    fields.cancel_return = `${input.origin}/checkout?cancelled=1`;
  }

  input.lines.forEach((line, index) => {
    const n = index + 1;
    fields[`item_name_${n}`] = line.name.slice(0, 127);
    fields[`amount_${n}`] = (line.unitCents / 100).toFixed(2);
    fields[`quantity_${n}`] = "1";
  });

  if (input.discountCents > 0) {
    fields.discount_amount_cart = (input.discountCents / 100).toFixed(2);
  }

  return fields;
}

/** Asks PayPal whether this IPN post is genuine. */
export async function verifyIpn(rawBody: string) {
  const res = await fetch(PAYPAL_IPN_VERIFY_URL, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: `cmd=_notify-validate&${rawBody}`,
    cache: "no-store",
  });
  const text = (await res.text()).trim();
  return text === "VERIFIED";
}

export function centsFromAmount(value: string | null) {
  if (!value) return null;
  const amount = Number(value);
  if (!Number.isFinite(amount)) return null;
  return Math.round(amount * 100);
}
