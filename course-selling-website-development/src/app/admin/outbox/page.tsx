import type { Metadata } from "next";
import {
  ArrowUpRight,
  BadgeCheck,
  Mail,
  MailWarning,
  ShieldCheck,
  TriangleAlert,
  Wallet,
} from "lucide-react";
import { AdminLogin } from "@/components/admin/AdminLogin";
import { OutboxList, type OutboxItem } from "@/components/admin/OutboxList";
import { Pill } from "@/components/ui";
import { config, isPayPalConfigured, paypalApiBase } from "@/lib/config";
import { countNotifications, listNotifications } from "@/lib/email";
import { isAdmin } from "@/lib/session";

export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "Outbox & payments" };

function mask(value: string) {
  if (!value) return "not set";
  if (value.length <= 8) return `${value.slice(0, 2)}…`;
  return `${value.slice(0, 4)}…${value.slice(-4)}`;
}

export default async function OutboxPage() {
  if (!(await isAdmin())) {
    return <AdminLogin adminEmail={config.adminEmail} adminPassword={config.adminPassword} />;
  }

  const [rows, counts] = await Promise.all([listNotifications(80), countNotifications()]);
  const items: OutboxItem[] = rows.map((row) => ({
    id: row.id,
    toEmail: row.toEmail,
    subject: row.subject,
    body: row.body,
    kind: row.kind,
    channel: row.channel,
    status: row.status,
    error: row.error,
    createdAt: row.createdAt.toISOString(),
  }));

  const paypalReady = isPayPalConfigured();
  const emailReady = Boolean(config.resendApiKey);
  const webhookSet = Boolean(process.env.PAYPAL_WEBHOOK_ID);

  return (
    <section className="mx-auto max-w-[86rem] px-4 py-10 sm:px-6 lg:px-8">
      <header className="mb-8">
        <p className="flex items-center gap-2 font-mono text-[11px] tracking-[0.2em] text-pine-700 uppercase">
          <Mail className="h-3.5 w-3.5" aria-hidden />
          Delivery &amp; integrations
        </p>
        <h1 className="mt-2 font-display text-[clamp(1.9rem,4vw,2.8rem)] leading-tight">Outbox &amp; payments</h1>
        <p className="mt-2 max-w-3xl text-sm leading-relaxed text-ink-muted">
          Every email this store generates is written here first — buyer receipts, your sale alerts, refund notices and
          studio sign-in notices. Below that, the live status of the PayPal and email credentials loaded from the
          server environment.
        </p>
        <dl className="mt-6 flex flex-wrap gap-8">
          {[
            { label: "Messages", value: String(counts.total) },
            { label: "Sent", value: String(counts.sent) },
            { label: "Queued", value: String(counts.queued) },
            { label: "Failed", value: String(counts.failed) },
          ].map((stat) => (
            <div key={stat.label}>
              <dt className="text-[10px] font-semibold tracking-[0.16em] text-ink-muted uppercase">{stat.label}</dt>
              <dd className="mt-1 font-display text-2xl">{stat.value}</dd>
            </div>
          ))}
        </dl>
      </header>

      <div className="grid gap-5 lg:grid-cols-3">
        {/* PayPal status */}
        <div className="rounded-2xl border border-line bg-surface p-5">
          <div className="flex items-start justify-between gap-3">
            <h2 className="flex items-center gap-2 font-display text-lg">
              <Wallet className="h-4 w-4 text-pine-700" aria-hidden />
              PayPal
            </h2>
            {paypalReady ? (
              <Pill tone="pine">
                <BadgeCheck className="h-3 w-3" aria-hidden />
                Connected
              </Pill>
            ) : (
              <Pill tone="amber">
                <TriangleAlert className="h-3 w-3" aria-hidden />
                Not configured
              </Pill>
            )}
          </div>
          <dl className="mt-4 space-y-2 text-xs">
            <Row label="Mode" value={config.paypalMode} mono />
            <Row label="API base" value={paypalApiBase()} mono />
            <Row label="Client ID" value={mask(config.paypalClientId)} mono />
            <Row label="Secret" value={config.paypalSecret ? `${mask(config.paypalSecret)} (loaded)` : "not set"} mono />
            <Row label="Money goes to" value={config.payeeEmail} mono highlight />
            <Row label="Merchant ID" value={config.payeeMerchantId || "using payee email"} mono />
            <Row label="Currency" value={config.currency} mono />
            <Row label="Webhook ID" value={webhookSet ? "set" : "not set"} mono />
          </dl>
          <p className="mt-4 text-[11px] leading-relaxed text-ink-muted">
            {paypalReady
              ? "Checkout shows the real PayPal buttons. Orders are captured server-side and only a COMPLETED capture unlocks courses."
              : "Set PAYPAL_CLIENT_ID + PAYPAL_SECRET (from the REST app inside your own PayPal business account) and checkout switches to PayPal automatically."}
          </p>
          <a
            href="https://developer.paypal.com/dashboard/applications"
            target="_blank"
            rel="noreferrer"
            className="mt-3 inline-flex items-center gap-1 text-xs font-semibold text-pine-700 hover:text-pine-800"
          >
            PayPal developer dashboard
            <ArrowUpRight className="h-3.5 w-3.5" aria-hidden />
          </a>
        </div>

        {/* email status */}
        <div className="rounded-2xl border border-line bg-surface p-5">
          <div className="flex items-start justify-between gap-3">
            <h2 className="flex items-center gap-2 font-display text-lg">
              {emailReady ? <Mail className="h-4 w-4 text-pine-700" aria-hidden /> : <MailWarning className="h-4 w-4 text-amber-brand" aria-hidden />}
              Email delivery
            </h2>
            {emailReady ? <Pill tone="pine">Resend connected</Pill> : <Pill tone="amber">Outbox only</Pill>}
          </div>
          <dl className="mt-4 space-y-2 text-xs">
            <Row label="Provider" value={emailReady ? "Resend API" : "none (queued here)"} />
            <Row label="API key" value={config.resendApiKey ? `${mask(config.resendApiKey)} (loaded)` : "not set"} mono />
            <Row label="From address" value={config.emailFrom} mono />
            <Row label="Sale alerts to" value={config.notifyEmail} mono highlight />
          </dl>
          <p className="mt-4 text-[11px] leading-relaxed text-ink-muted">
            {emailReady
              ? "Receipts and sale alerts are delivered on every capture; failures are recorded here with the provider's error."
              : "Nothing is lost: messages are stored below and can be delivered with one click once RESEND_API_KEY is set."}
          </p>
        </div>

        {/* admin status */}
        <div className="rounded-2xl border border-line bg-surface p-5">
          <div className="flex items-start justify-between gap-3">
            <h2 className="flex items-center gap-2 font-display text-lg">
              <ShieldCheck className="h-4 w-4 text-pine-700" aria-hidden />
              Owner account
            </h2>
            <Pill tone="neutral">Env driven</Pill>
          </div>
          <dl className="mt-4 space-y-2 text-xs">
            <Row label="Admin email" value={config.adminEmail} mono highlight />
            <Row label="Password" value={config.adminPassword} mono />
            <Row label="Session cookie" value="inkwell_admin · httpOnly · 7 days" mono />
            <Row label="Store name" value={config.storeName} />
            <Row label="Store URL" value={config.storeUrl || "not set (set NEXT_PUBLIC_STORE_URL)"} mono />
          </dl>
          <p className="mt-4 text-[11px] leading-relaxed text-ink-muted">
            Change ADMIN_EMAIL and ADMIN_PASSWORD in the environment — every existing studio session is invalidated
            immediately because the cookie is derived from both values.
          </p>
        </div>
      </div>

      <div className="mt-8">
        <OutboxList items={items} providerConfigured={emailReady} />
      </div>
    </section>
  );
}

function Row({
  label,
  value,
  mono,
  highlight,
}: {
  label: string;
  value: string;
  mono?: boolean;
  highlight?: boolean;
}) {
  return (
    <div className="flex items-baseline justify-between gap-3 border-b border-line/70 pb-1.5 last:border-0">
      <dt className="shrink-0 text-ink-muted">{label}</dt>
      <dd className={`truncate text-right ${mono ? "font-mono" : ""} ${highlight ? "font-semibold text-pine-700" : "text-ink-soft"}`}>
        {value}
      </dd>
    </div>
  );
}
