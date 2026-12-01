# SETUP — taking real payments with PayPal

This store is wired for **real PayPal Checkout** (Orders v2, server-side create +
capture). Money is captured directly into the PayPal account that owns the API
credentials — by default **`mwashbenarrrd@gmail.com`** — and never passes through
this app.

Until credentials are present the checkout falls back to an **offline demo
provider** so the site stays fully usable: it writes the same order, order items,
enrolments and receipt emails to Postgres, but contacts no payment provider.

---

## 1. Get your PayPal credentials (5 minutes)

1. Sign in to <https://developer.paypal.com/dashboard/> **with the PayPal account
   that should receive the money** (`mwashbenarrrd@gmail.com`).
2. Toggle **Sandbox** (top-left) while testing.
3. **Apps & Credentials → Create app**
   - Type: *Merchant*
   - Business account: the one that should be paid
4. Copy the **Client ID** and **Secret**.
5. Put them in `.env` (server-side only — never `NEXT_PUBLIC_`):

```bash
PAYPAL_MODE=sandbox                 # sandbox while testing, live for real money
PAYPAL_CLIENT_ID=AbC123...           # from the app you just created
PAYPAL_SECRET=EjK987...              # secret for the same app
PAYPAL_PAYEE_EMAIL=mwashbenarrrd@gmail.com
PAYPAL_CURRENCY=USD
PAYPAL_BRAND_NAME="Inkwell Academy"
NEXT_PUBLIC_STORE_URL=https://your-domain.com
```

Restart the server. `/checkout` now renders the real **PayPal buttons** instead of
the demo card form, and `/admin/outbox` shows “PayPal · Connected”.

> **Why the money lands with you:** the Client ID belongs to your own PayPal
> business account, and every order is created with
> `purchase_units[0].payee.email_address = PAYPAL_PAYEE_EMAIL`. Capture is
> `intent: CAPTURE`, so funds settle in your PayPal balance immediately.
> If you have a **merchant/account ID** (`merchant_id` in your PayPal business
> profile), set `PAYPAL_PAYEE_MERCHANT_ID` — it is preferred over the email.

---

## 2. Test a real payment in sandbox

1. Create a sandbox buyer: **Dashboard → Testing Tools → Sandbox accounts**.
2. Add a course to the cart → **Checkout** → fill name/email → click **PayPal**.
3. Log in to the popup with the sandbox buyer credentials and approve.
4. The server captures the payment; on `COMPLETED` it:
   - flips the order to `paid` and stores `paypal_order_id` + `paypal_capture_id`
   - creates the enrolments (courses appear in **My learning**)
   - emails the buyer a receipt and emails you a sale alert
   - redirects to `/order/<CODE>` with the capture id on the receipt

Orders that are approved but never captured stay `pending`; failed captures are
marked `failed`. Both are visible in **Studio → Orders**.

---

## 3. Go live

1. Switch the developer dashboard toggle from **Sandbox** to **Live** and create
   (or copy) the Live app credentials.
2. Set `PAYPAL_MODE=live` and the live `PAYPAL_CLIENT_ID` / `PAYPAL_SECRET`.
3. Make sure your PayPal account is **verified/business** and can receive the
   currency in `PAYPAL_CURRENCY`.
4. Set `NEXT_PUBLIC_STORE_URL` to your real HTTPS domain (used in emails,
   PayPal return/cancel links and webhook verification).

---

## 4. Webhook (recommended safety net)

If a buyer closes the browser before the capture response lands, the webhook
still marks the order paid.

1. **Dashboard → your app → Webhooks → Add webhook**
   - URL: `https://your-domain.com/api/paypal/webhook`
   - Events: `Payment capture completed`, `Payment capture refunded`,
     `Checkout order completed`
2. Copy the **Webhook ID** into `.env`:

```bash
PAYPAL_WEBHOOK_ID=8PT597110X687430LKGECATA
```

With the id set, every webhook is verified through PayPal's
`verify-webhook-signature` API before it is acted on; unsigned or mismatched
payloads are rejected with `401`.

---

## 5. Email receipts (optional but recommended)

Receipts, sale alerts, refund notices and studio sign-in notices are always
written to the **notifications** table. To actually deliver them:

1. Create a free account at <https://resend.com>, verify a sending domain.
2. Add to `.env`:

```bash
RESEND_API_KEY=re_xxxxxxxxxxxxxxxx
EMAIL_FROM="Inkwell Academy <orders@your-domain.com>"
NOTIFY_EMAIL=mwashbenarrrd@gmail.com
```

Until a key exists, messages are kept in **Studio → Outbox** with status
`queued`, and each one can be delivered with a single click once the key is set.
Delivery failures are stored with the provider's error message.

---

## 6. Your admin (studio) account

```bash
ADMIN_EMAIL=mwashbenarrrd@gmail.com
ADMIN_PASSWORD=change-me-now
```

- Login at `/admin` requires **both** values.
- The session cookie is `sha256(email + password)`, `httpOnly`, 7 days — changing
  either env value instantly invalidates every existing studio session.
- Each successful sign-in emails `ADMIN_EMAIL` a sign-in notice (visible in the
  outbox when no mail provider is configured).

---

## 7. Environment reference

| Variable                     | Required | Purpose                                            |
| ---------------------------- | -------- | -------------------------------------------------- |
| `DATABASE_URL`               | yes      | Postgres connection string                         |
| `ADMIN_EMAIL`                | yes      | Studio login + default sale-alert recipient        |
| `ADMIN_PASSWORD`             | yes      | Studio login password                              |
| `NOTIFY_EMAIL`               | no       | Sale/refund alerts (defaults to `ADMIN_EMAIL`)     |
| `PAYPAL_MODE`                | no       | `sandbox` (default) or `live`                      |
| `PAYPAL_CLIENT_ID`           | for $    | REST app client id from **your** PayPal account    |
| `PAYPAL_SECRET`              | for $    | REST app secret                                    |
| `PAYPAL_PAYEE_EMAIL`         | for $    | Account that receives the money                    |
| `PAYPAL_PAYEE_MERCHANT_ID`   | no       | Preferred over the payee email when known          |
| `PAYPAL_CURRENCY`            | no       | Default `USD`                                      |
| `PAYPAL_BRAND_NAME`          | no       | Name shown on the PayPal approval screen           |
| `PAYPAL_WEBHOOK_ID`          | no       | Enables webhook signature verification             |
| `RESEND_API_KEY`             | no       | Turns the outbox into real email delivery          |
| `EMAIL_FROM`                 | no       | Verified sending address                           |
| `NEXT_PUBLIC_STORE_URL`      | no       | Absolute links in emails + PayPal return URLs      |

Secrets are read **only** in server code (`src/lib/config.ts`, `src/lib/paypal.ts`,
`src/lib/email.ts`, route handlers). The browser receives just the client id,
currency, mode and payee label from `/api/paypal/config`.

---

## 8. Where each piece lives

| Concern                  | File                                            |
| ------------------------ | ----------------------------------------------- |
| Env parsing / defaults   | `src/lib/config.ts`                             |
| PayPal token/create/capture | `src/lib/paypal.ts`                          |
| Create order endpoint    | `src/app/api/paypal/create-order/route.ts`      |
| Capture endpoint         | `src/app/api/paypal/capture-order/route.ts`     |
| Webhook receiver         | `src/app/api/paypal/webhook/route.ts`           |
| Public PayPal config     | `src/app/api/paypal/config/route.ts`            |
| PayPal buttons (browser) | `src/components/checkout/PayPalButtons.tsx`     |
| Order/enrolment writes   | `src/lib/data.ts` (`createPendingOrder`, `markOrderPaid`) |
| Emails + outbox          | `src/lib/email.ts`, `src/app/admin/outbox/page.tsx` |
| Admin auth               | `src/lib/session.ts`, `src/app/api/auth/admin/route.ts` |
| Demo (no-PSP) checkout   | `src/app/api/orders/route.ts`                   |

After changing `src/db/schema.ts`, run:

```bash
npx drizzle-kit push
```
