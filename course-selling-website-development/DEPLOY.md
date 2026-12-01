# Deploy Inkwell Academy online

The app builds clean and passes typegen, TypeScript, ESLint and a production
build. This guide takes it from the sandbox to a permanent URL.

Estimated time: **15 minutes**.

---

## What you need

- A [GitHub](https://github.com) account
- A [Vercel](https://vercel.com) account (free — sign in with GitHub)
- A [Neon](https://neon.tech) Postgres database (free tier, no card)
- Your PayPal account (mwashbenarrrd@gmail.com)

---

## 0 · Get the code out of the sandbox

Download the project as a zip from the sandbox file panel, or re-push it from
a terminal if you have the original checkout.

In the project root, confirm these exist and that `.env` is **not** in the list:

```bash
git status --short
git check-ignore .env && echo ".env correctly ignored"
```

`.env` holds your secrets and must never be pushed. `.env.example` documents
every variable instead.

```bash
git init -b main
git add -A
git commit -m "Inkwell Academy: course platform with PayPal checkout"
```

Create an empty repo at github.com/new (do **not** add a README), then:

```bash
git remote add origin https://github.com/<your-username>/inkwell-academy.git
git push -u origin main
```

---

## 1 · Create the database (Neon)

1. Go to [neon.tech](https://neon.tech) → Sign up → **Create project**
2. Project name: `inkwell`, Postgres 16, region nearest your buyers
3. On the project dashboard open **Connection string** → copy the
   `postgresql://…` URI (pick "pooled" if offered)

Keep that string — it is your `DATABASE_URL`.

---

## 2 · Import into Vercel

1. [vercel.com/new](https://vercel.com/new) → **Import Git Repository** → pick
   `inkwell-academy`
2. Framework preset is auto-detected as **Next.js** — leave build settings alone
3. Open **Environment Variables** and add these for
   **Production, Preview and Development**:

| Variable | Value |
| --- | --- |
| `DATABASE_URL` | your Neon connection string |
| `ADMIN_EMAIL` | `mwashbenarrrd@gmail.com` |
| `ADMIN_PASSWORD` | a strong password of your own |
| `NOTIFY_EMAIL` | `mwashbenarrrd@gmail.com` |
| `SESSION_SECRET` | output of `openssl rand -hex 32` |
| `PAYPAL_PAYEE_EMAIL` | `mwashbenarrrd@gmail.com` |
| `PAYPAL_CURRENCY` | `USD` |
| `PAYPAL_BRAND_NAME` | `Inkwell Academy` |
| `NEXT_PUBLIC_STORE_NAME` | `Inkwell Academy` |
| `NEXT_PUBLIC_STORE_URL` | `https://inkwell-academy.vercel.app` (update later with your domain) |

4. Click **Deploy**

You will get `https://inkwell-academy-<hash>.vercel.app`.

---

## 3 · Create the tables

The app seeds course data on first request, but the tables must exist first.
From your machine, with the project cloned:

```bash
DATABASE_URL="<your-neon-string>" npx drizzle-kit push
```

Watch for `Changes applied`. If you would rather not install anything
locally, Neon's SQL editor can run the statements from
`npx drizzle-kit push --print-only` instead.

---

## 4 · Verify

Visit your Vercel URL and check:

```bash
curl -s https://your-app.vercel.app/api/health        # {"ok":true}
curl -s https://your-app.vercel.app/api/categories    # 7 categories
curl -s https://your-app/api/paypal/config            # payee + method
```

Then in a browser:

- `/` renders the home page with courses
- `/courses` lists 27 courses
- `/admin` shows the studio login
- `/checkout` shows the PayPal button

Sign in at `/admin` with `ADMIN_EMAIL` / `ADMIN_PASSWORD`, open
**Studio → Outbox**, and you should see the sign-in notification recorded.

---

## 5 · Attach your domain

Vercel → your project → **Settings → Domains** → Add `mwashbenarrrd.com`.

Vercel shows the DNS records to create at your registrar (an `A` record
`76.76.21.21` for the apex, or a `CNAME` to `cname.vercel-dns.com` for a
subdomain). DNS can take up to an hour.

Then update two env vars in Vercel and redeploy:

```
NEXT_PUBLIC_STORE_URL=https://mwashbenarrrd.com
```

---

## 6 · PayPal — the important part

The hosted button `CMCW5TPG3DJR4` charges one fixed price saved in your PayPal
dashboard, and it does **not** notify this site when a buyer pays. That means
cart totals are ignored and courses do not unlock automatically.

For cart-aware pricing, server-side capture and automatic enrolment, use the
PayPal REST API instead:

1. [developer.paypal.com/dashboard](https://developer.paypal.com/dashboard) →
   sign in **with mwashbenarrrd@gmail.com**
2. **Apps & Credentials → Live → Create App**
   - Type: Merchant
   - Business account: your account
3. Copy the **Client ID** and **Secret**
4. Add to Vercel env vars:

```
PAYPAL_MODE=live
PAYPAL_CLIENT_ID=<your client id>
PAYPAL_SECRET=<your secret>
```

Redeploy. `/checkout` now uses the full flow: totals are recomputed on the
server from database prices, the buyer pays the real cart amount, funds settle
in your account, and enrolments plus receipt emails are created automatically
on capture.

### Optional but recommended: webhook

In the same PayPal app open **Webhooks → Add webhook**:

- URL: `https://mwashbenarrrd.com/api/paypal/webhook`
- Events: `Payment capture completed`, `Payment capture refunded`,
  `Checkout order completed`

Copy the **Webhook ID** into `PAYPAL_WEBHOOK_ID`. With it set, every webhook is
signature-verified before it is trusted; it also recovers orders when a buyer
closes the tab before the capture response returns.

---

## 7 · Receipt emails (optional)

Receipts, sale alerts and refund notices always land in **Studio → Outbox**.
To deliver them for real, add a [Resend](https://resend.com) key:

```
RESEND_API_KEY=re_...
EMAIL_FROM=Inkwell Academy <orders@mwashbenarrrd.com>
```

Verify your domain in Resend first, then resend any queued message from the
outbox with one click.

---

## Troubleshooting

| Symptom | Fix |
| --- | --- |
| `/api/health` returns 500 | `DATABASE_URL` wrong, or tables not pushed |
| Courses missing, home page empty | seeding runs on first request — hit `/api/categories` once |
| PayPal button does not render | check browser console for CSP errors; the SDK needs `www.paypal.com` in `script-src` |
| Admin login always fails | `ADMIN_EMAIL` / `ADMIN_PASSWORD` not set in that environment, or trailing spaces |
| `Too many attempts` | rate limiting is working — wait the stated minutes |
| Emails stuck as `queued` | no `RESEND_API_KEY` set; messages are safe in the outbox |
