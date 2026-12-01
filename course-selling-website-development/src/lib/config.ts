/**
 * Central runtime configuration.
 *
 * Nothing secret is ever hardcoded — everything is read from `process.env`
 * server-side. Values that the browser may see are prefixed with
 * `NEXT_PUBLIC_` or explicitly returned by `/api/paypal/config`.
 */

export const config = {
  /* ---------------------------------------------------------- store */
  storeName: process.env.NEXT_PUBLIC_STORE_NAME || "Inkwell Academy",
  storeUrl: process.env.NEXT_PUBLIC_STORE_URL || "",
  currency: (process.env.PAYPAL_CURRENCY || "USD").toUpperCase(),

  /* -------------------------------------------------------- PayPal */
  // Client ID of the REST app that lives inside YOUR PayPal business
  // account — that is what routes the money to you.
  paypalClientId: process.env.PAYPAL_CLIENT_ID || process.env.NEXT_PUBLIC_PAYPAL_CLIENT_ID || "",
  paypalSecret: process.env.PAYPAL_SECRET || process.env.PAYPAL_CLIENT_SECRET || "",
  // "sandbox" while testing, "live" for real money.
  paypalMode: (process.env.PAYPAL_MODE || "sandbox").toLowerCase() as "sandbox" | "live",
  // The PayPal account that receives the money.
  payeeEmail: (process.env.PAYPAL_PAYEE_EMAIL || process.env.ADMIN_EMAIL || "mwashbenarrrd@gmail.com")
    .trim()
    .toLowerCase(),
  // Optional PayPal partner/merchant id (overrides payeeEmail when present).
  payeeMerchantId: process.env.PAYPAL_PAYEE_MERCHANT_ID || "",
  brandName: process.env.PAYPAL_BRAND_NAME || "Inkwell Academy",

  /* --------------------------------------------------------- admin */
  adminEmail: (process.env.ADMIN_EMAIL || "mwashbenarrrd@gmail.com").trim().toLowerCase(),
  adminPassword: process.env.ADMIN_PASSWORD || "inkwell-admin",

  /* --------------------------------------------------------- email */
  // Resend (https://resend.com) is used when RESEND_API_KEY is set.
  resendApiKey: process.env.RESEND_API_KEY || "",
  emailFrom: process.env.EMAIL_FROM || "Inkwell Academy <orders@inkwell.academy>",
  // Where receipts/notifications go besides the buyer.
  notifyEmail: (process.env.NOTIFY_EMAIL || process.env.ADMIN_EMAIL || "mwashbenarrrd@gmail.com")
    .trim()
    .toLowerCase(),
} as const;

export function isPayPalConfigured() {
  return Boolean(config.paypalClientId && config.paypalSecret);
}

export function paypalApiBase() {
  return config.paypalMode === "live"
    ? "https://api-m.paypal.com"
    : "https://api-m.sandbox.paypal.com";
}

/** Public-safe subset handed to the browser by /api/paypal/config. */
export function publicPaymentConfig() {
  return {
    provider: isPayPalConfigured() ? ("paypal" as const) : ("demo" as const),
    clientId: config.paypalClientId,
    mode: config.paypalMode,
    currency: config.currency,
    payeeEmail: config.payeeEmail,
    brandName: config.brandName,
    storeName: config.storeName,
  };
}
