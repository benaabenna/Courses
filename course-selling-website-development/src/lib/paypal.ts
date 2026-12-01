import { config, isPayPalConfigured, paypalApiBase } from "@/lib/config";

/**
 * PayPal Orders v2 integration (server-side only).
 *
 * Money flow: the REST app credentials in PAYPAL_CLIENT_ID / PAYPAL_SECRET
 * belong to YOUR PayPal business account, and every order is created with
 * `purchase_units[0].payee.email_address` set to config.payeeEmail
 * (mwashbenarrrd@gmail.com by default). Funds are captured directly into that
 * account — there is no intermediate platform wallet.
 */

export class PayPalError extends Error {
  detail: string;
  constructor(message: string, detail = "") {
    super(message);
    this.name = "PayPalError";
    this.detail = detail;
  }
}

type TokenCache = { token: string; expiresAt: number };

const globalForPayPal = globalThis as typeof globalThis & { __paypalToken?: TokenCache };

function basicAuth() {
  return Buffer.from(`${config.paypalClientId}:${config.paypalSecret}`).toString("base64");
}

export async function getAccessToken(): Promise<string> {
  if (!isPayPalConfigured()) {
    throw new PayPalError("PayPal is not configured", "Set PAYPAL_CLIENT_ID and PAYPAL_SECRET.");
  }

  const cached = globalForPayPal.__paypalToken;
  if (cached && cached.expiresAt > Date.now() + 30_000) return cached.token;

  const res = await fetch(`${paypalApiBase()}/v1/oauth2/token`, {
    method: "POST",
    headers: {
      Authorization: `Basic ${basicAuth()}`,
      "Content-Type": "application/x-www-form-urlencoded",
      Accept: "application/json",
    },
    body: "grant_type=client_credentials",
    cache: "no-store",
  });

  if (!res.ok) {
    const text = await res.text().catch(() => "");
    throw new PayPalError(`Could not authenticate with PayPal (${res.status})`, text.slice(0, 400));
  }

  const data = (await res.json()) as { access_token: string; expires_in: number };
  globalForPayPal.__paypalToken = {
    token: data.access_token,
    expiresAt: Date.now() + (data.expires_in || 3600) * 1000,
  };
  return data.access_token;
}

const money = (cents: number) => (cents / 100).toFixed(2);

export type PayPalLine = { name: string; description?: string; unitCents: number; quantity?: number };

export type CreateOrderInput = {
  referenceId: string;
  lines: PayPalLine[];
  subtotalCents: number;
  discountCents: number;
  totalCents: number;
  buyerEmail?: string;
  buyerName?: string;
  returnUrl?: string;
  cancelUrl?: string;
};

export async function createPayPalOrder(input: CreateOrderInput) {
  const token = await getAccessToken();
  const storeUrl = config.storeUrl || "";

  const payee: Record<string, string> = {};
  if (config.payeeMerchantId) payee.merchant_id = config.payeeMerchantId;
  else if (config.payeeEmail) payee.email_address = config.payeeEmail;

  const body = {
    intent: "CAPTURE",
    purchase_units: [
      {
        reference_id: input.referenceId,
        custom_id: input.referenceId,
        invoice_id: input.referenceId.slice(0, 127),
        description: `${config.brandName}: ${input.lines.length} course${input.lines.length === 1 ? "" : "s"}`,
        soft_descriptor: "INKWELL",
        payee: Object.keys(payee).length ? payee : undefined,
        amount: {
          currency_code: config.currency,
          value: money(input.totalCents),
          breakdown: {
            item_total: { currency_code: config.currency, value: money(input.subtotalCents) },
            discount: { currency_code: config.currency, value: money(input.discountCents) },
          },
        },
        items: input.lines.map((line) => ({
          name: line.name.slice(0, 127),
          description: (line.description ?? "Digital course — lifetime access").slice(0, 127),
          sku: input.referenceId.slice(0, 32),
          unit_amount: { currency_code: config.currency, value: money(line.unitCents) },
          quantity: String(line.quantity ?? 1),
          category: "DIGITAL_GOODS",
        })),
      },
    ],
    payment_source: {
      paypal: {
        experience_context: {
          brand_name: config.brandName,
          locale: { country: "US", language: "en" },
          shipping_preference: "NO_SHIPPING",
          user_action: "PAY_NOW",
          payment_method_preference: "IMMEDIATE_PAYMENT_REQUIRED",
          return_url: input.returnUrl || (storeUrl ? `${storeUrl}/checkout` : undefined),
          cancel_url: input.cancelUrl || (storeUrl ? `${storeUrl}/checkout` : undefined),
        },
        email_address: input.buyerEmail || undefined,
        name: input.buyerName
          ? {
              given_name: input.buyerName.split(" ")[0],
              surname: input.buyerName.split(" ").slice(1).join(" ") || input.buyerName.split(" ")[0],
            }
          : undefined,
      },
    },
  };

  const res = await fetch(`${paypalApiBase()}/v2/checkout/orders`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
      "PayPal-Request-Id": `${input.referenceId}-${Date.now()}`,
    },
    body: JSON.stringify(body),
    cache: "no-store",
  });

  const text = await res.text();
  if (!res.ok) {
    throw new PayPalError(`PayPal could not create the order (${res.status})`, text.slice(0, 500));
  }

  const data = JSON.parse(text) as {
    id: string;
    status: string;
    links?: { rel: string; href: string }[];
  };
  return {
    paypalOrderId: data.id,
    status: data.status,
    approveUrl: data.links?.find((link) => link.rel === "payer-action")?.href ?? null,
  };
}

export type CaptureResult = {
  paypalOrderId: string;
  captureId: string | null;
  status: string;
  payerEmail: string | null;
  capturedCents: number | null;
};

export async function capturePayPalOrder(paypalOrderId: string): Promise<CaptureResult> {
  const token = await getAccessToken();

  const res = await fetch(`${paypalApiBase()}/v2/checkout/orders/${paypalOrderId}/capture`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
    cache: "no-store",
  });

  const text = await res.text();
  if (!res.ok) {
    throw new PayPalError(`PayPal could not capture the order (${res.status})`, text.slice(0, 500));
  }

  const data = JSON.parse(text) as {
    id: string;
    status: string;
    payer?: { email_address?: string };
    purchase_units?: {
      payments?: { captures?: { id: string; status: string; amount?: { value?: string } }[] };
    }[];
  };

  const capture = data.purchase_units?.[0]?.payments?.captures?.[0];

  return {
    paypalOrderId: data.id,
    captureId: capture?.id ?? null,
    status: capture?.status ?? data.status,
    payerEmail: data.payer?.email_address ?? null,
    capturedCents: capture?.amount?.value ? Math.round(Number(capture.amount.value) * 100) : null,
  };
}

export async function getPayPalOrder(paypalOrderId: string) {
  const token = await getAccessToken();
  const res = await fetch(`${paypalApiBase()}/v2/checkout/orders/${paypalOrderId}`, {
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    cache: "no-store",
  });
  if (!res.ok) {
    throw new PayPalError(`Could not read the PayPal order (${res.status})`, (await res.text()).slice(0, 300));
  }
  return (await res.json()) as { id: string; status: string };
}
