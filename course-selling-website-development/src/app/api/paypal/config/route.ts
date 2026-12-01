import { config, isPayPalConfigured, publicPaymentConfig } from "@/lib/config";
import { paypalConfiguredForRealPayments } from "@/lib/paypal-standard";

export const dynamic = "force-dynamic";

/** Everything the browser needs to boot the PayPal SDK — no secrets here. */
export async function GET() {
  const method = isPayPalConfigured()
    ? "rest"
    : paypalConfiguredForRealPayments()
      ? "standard"
      : "demo";

  return Response.json({
    ok: true,
    ...publicPaymentConfig(),
    provider: method === "demo" ? "demo" : "paypal",
    method,
    live: method === "standard" || config.paypalMode === "live",
    adminEmail: config.adminEmail,
  });
}
