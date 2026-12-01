"use client";

import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import {
  BadgeCheck,
  Check,
  CreditCard,
  Layers,
  Loader2,
  Lock,
  Receipt,
  RefreshCcw,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  Tag,
  Trash2,
  UserRound,
  Wand2,
  X,
} from "lucide-react";
import { useCart, pushToast } from "@/components/CartProvider";
import { PayPalButtons } from "@/components/checkout/PayPalButtons";
import { PayPalHostedButton } from "@/components/checkout/PayPalHostedButton";
import { EmptyState, ErrorNote, Thumb } from "@/components/ui";
import { formatMoneyExact, initials } from "@/lib/format";
import Link from "next/link";

type FieldName = "name" | "email" | "card" | "expiry" | "cvc" | "zip";
type FieldErrors = Partial<Record<FieldName, string>>;

type PaymentConfig = {
  provider: "paypal" | "demo";
  method: "rest" | "standard" | "demo";
  clientId: string;
  currency: string;
  mode: string;
  payeeEmail: string;
  brandName: string;
};

const DEMO_CONFIG: PaymentConfig = {
  provider: "demo",
  method: "demo",
  clientId: "",
  currency: "USD",
  mode: "sandbox",
  payeeEmail: "",
  brandName: "",
};

const COUNTRIES = [
  "United States", "United Kingdom", "Germany", "Netherlands", "Canada",
  "Australia", "India", "Brazil", "Nigeria", "Kenya", "Japan", "Other",
];

/* ------------------------------------------------------------------ */
/* card helpers                                                        */
/* ------------------------------------------------------------------ */

type Brand = { name: string; tone: string; lengths: number[]; cvc: number };

const BRANDS: { test: RegExp; brand: Brand }[] = [
  { test: /^4/, brand: { name: "Visa", tone: "#1a1f71", lengths: [16], cvc: 3 } },
  { test: /^(5[1-5]|2[2-7])/, brand: { name: "Mastercard", tone: "#eb001b", lengths: [16], cvc: 3 } },
  { test: /^3[47]/, brand: { name: "Amex", tone: "#2e77bc", lengths: [15], cvc: 4 } },
  { test: /^6(?:011|5)/, brand: { name: "Discover", tone: "#ff6000", lengths: [16], cvc: 3 } },
];

function detectBrand(digits: string): Brand | null {
  return BRANDS.find((entry) => entry.test.test(digits))?.brand ?? null;
}

/** Luhn checksum — catches typos before a round trip to the server. */
function luhnValid(digits: string) {
  if (digits.length < 12) return false;
  let sum = 0;
  let double = false;
  for (let i = digits.length - 1; i >= 0; i -= 1) {
    let digit = Number(digits[i]);
    if (double) {
      digit *= 2;
      if (digit > 9) digit -= 9;
    }
    sum += digit;
    double = !double;
  }
  return sum % 10 === 0;
}

function groupCard(digits: string, brand: Brand | null) {
  if (brand?.name === "Amex") {
    return [digits.slice(0, 4), digits.slice(4, 10), digits.slice(10, 15)].filter(Boolean).join(" ");
  }
  return (digits.match(/.{1,4}/g) ?? []).join(" ");
}

/* ------------------------------------------------------------------ */
/* form                                                                */
/* ------------------------------------------------------------------ */

export function CheckoutForm() {
  const { lines, remove, pricing, coupon, setCoupon, clear, ready } = useCart();
  const router = useRouter();

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [card, setCard] = useState("");
  const [expiry, setExpiry] = useState("");
  const [cvc, setCvc] = useState("");
  const [zip, setZip] = useState("");
  const [country, setCountry] = useState(COUNTRIES[0]);
  const [giftNote, setGiftNote] = useState("");
  const [couponInput, setCouponInput] = useState("");
  const [couponState, setCouponState] = useState<"idle" | "loading">("idle");
  const [couponError, setCouponError] = useState("");
  const [payment, setPayment] = useState<PaymentConfig | null>(null);
  const [useDemo, setUseDemo] = useState(false);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [touched, setTouched] = useState<Partial<Record<FieldName, boolean>>>({});
  const [serverErrors, setServerErrors] = useState<string[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const inFlight = useRef(false);

  useEffect(() => {
    let alive = true;
    fetch("/api/paypal/config")
      .then((res) => res.json())
      .then((data: Record<string, unknown>) => {
        if (!alive || !data.ok) return;
        const method = data.method === "rest" || data.method === "standard" ? data.method : "demo";
        setPayment({
          provider: method === "demo" ? "demo" : "paypal",
          method,
          clientId: String(data.clientId ?? ""),
          currency: String(data.currency ?? "USD"),
          mode: String(data.mode ?? "live"),
          payeeEmail: String(data.payeeEmail ?? ""),
          brandName: String(data.brandName ?? ""),
        });
      })
      .catch(() => {
        if (alive) setPayment(DEMO_CONFIG);
      });
    return () => {
      alive = false;
    };
  }, []);

  const paypalActive = payment?.method === "rest" && !useDemo;
  const standardActive = payment?.method === "standard" && !useDemo;

  const cardDigits = card.replace(/\D/g, "");
  const brand = detectBrand(cardDigits);

  const listSavings = useMemo(
    () =>
      lines.reduce(
        (sum, line) => sum + Math.max(0, (line.listPriceCents ?? line.priceCents) - line.priceCents),
        0,
      ),
    [lines],
  );
  const totalSavings = listSavings + pricing.discountCents;

  /* ------------------------------------------------ validation */

  const validateField = useCallback(
    (field: FieldName): string | undefined => {
      switch (field) {
        case "name":
          return name.trim().length < 2 ? "Enter the name for your certificate." : undefined;
        case "email":
          return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email.trim())
            ? undefined
            : "Enter a valid email — enrolments are tied to it.";
        case "card": {
          if (cardDigits.length === 0) return "Enter a card number.";
          if (cardDigits.length < 12) return "Card number looks too short.";
          if (brand && !brand.lengths.includes(cardDigits.length))
            return `${brand.name} numbers are ${brand.lengths.join(" or ")} digits.`;
          if (!luhnValid(cardDigits)) return "That card number failed its checksum.";
          return undefined;
        }
        case "expiry": {
          if (!/^\d{2}\/\d{2}$/.test(expiry.trim())) return "Use MM/YY.";
          const [mm, yy] = expiry.split("/").map(Number);
          if (!mm || mm > 12) return "Month must be 01–12.";
          const now = new Date();
          const expires = new Date(2000 + yy, mm, 0, 23, 59, 59);
          if (expires < now) return "That card has expired.";
          return undefined;
        }
        case "cvc": {
          const expected = brand?.cvc ?? 3;
          return new RegExp(`^\\d{${expected}}$`).test(cvc.trim())
            ? undefined
            : `${expected} digits${brand ? ` for ${brand.name}` : ""}.`;
        }
        case "zip":
          return zip.trim().length < 3 ? "Required for tax calculation." : undefined;
        default:
          return undefined;
      }
    },
    [name, email, cardDigits, brand, expiry, cvc, zip],
  );

  const validateAll = useCallback(() => {
    const fields: FieldName[] = ["name", "email", "card", "expiry", "cvc", "zip"];
    const next: FieldErrors = {};
    fields.forEach((field) => {
      const error = validateField(field);
      if (error) next[field] = error;
    });
    setErrors(next);
    setTouched({ name: true, email: true, card: true, expiry: true, cvc: true, zip: true });
    return Object.keys(next).length === 0;
  }, [validateField]);

  /** identity fields only — used before handing off to PayPal */
  const validateIdentity = useCallback(() => {
    const next: FieldErrors = {};
    (["name", "email"] as FieldName[]).forEach((field) => {
      const error = validateField(field);
      if (error) next[field] = error;
    });
    setErrors((prev) => ({ ...prev, ...next, card: undefined, expiry: undefined, cvc: undefined, zip: undefined }));
    setTouched((prev) => ({ ...prev, name: true, email: true }));
    return Object.keys(next).length === 0;
  }, [validateField]);

  const blur = (field: FieldName) => {
    setTouched((prev) => ({ ...prev, [field]: true }));
    setErrors((prev) => ({ ...prev, [field]: validateField(field) }));
  };

  const step = useMemo(() => {
    const identityDone = !validateField("name") && !validateField("email");
    const paymentDone = paypalActive
      ? true
      : (["card", "expiry", "cvc", "zip"] as FieldName[]).every((field) => !validateField(field));
    return { identityDone, paymentDone };
    // validateField identity changes with each keystroke, which is what we want
  }, [validateField, paypalActive]);

  /* ------------------------------------------------ coupon */

  const applyCoupon = async () => {
    setCouponState("loading");
    setCouponError("");
    try {
      const res = await fetch("/api/coupons/validate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code: couponInput, subtotalCents: pricing.subtotalCents }),
      });
      const data = (await res.json()) as {
        ok: boolean;
        error?: string;
        coupon?: { code: string; percentOff: number; label: string };
      };
      if (!data.ok || !data.coupon) {
        setCouponError(data.error ?? "That code did not work.");
        setCouponState("idle");
        return;
      }
      setCoupon(data.coupon);
      setCouponInput("");
      pushToast({ tone: "success", title: `${data.coupon.code} applied`, message: data.coupon.label });
    } catch {
      setCouponError("Network error — try again.");
    } finally {
      setCouponState("idle");
    }
  };

  /* ------------------------------------------------ demo submit */

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setServerErrors([]);
    if (inFlight.current) return; // hard double-submit guard
    if (lines.length === 0) {
      setServerErrors(["Your cart is empty — add a course first."]);
      return;
    }
    if (!validateAll()) {
      pushToast({ tone: "error", title: "Check the highlighted fields" });
      return;
    }
    inFlight.current = true;
    setSubmitting(true);
    try {
      const res = await fetch("/api/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          email,
          courseIds: lines.map((line) => line.courseId),
          couponCode: coupon?.code ?? null,
          card: { number: card, expiry, cvc, zip },
        }),
      });
      const data = (await res.json()) as { ok: boolean; orderCode?: string; errors?: string[]; error?: string };
      if (!data.ok || !data.orderCode) {
        setServerErrors(data.errors ?? [data.error ?? "Payment could not be completed."]);
        return;
      }
      clear();
      pushToast({ tone: "success", title: "Payment complete", message: `Order ${data.orderCode}` });
      router.push(`/order/${data.orderCode}`);
    } catch {
      setServerErrors(["Network error while placing the order. Nothing was charged."]);
    } finally {
      inFlight.current = false;
      setSubmitting(false);
    }
  };

  const fillTestCard = () => {
    setCard("4242 4242 4242 4242");
    setExpiry("09/29");
    setCvc("123");
    setZip(zip || "10001");
    setErrors((prev) => ({ ...prev, card: undefined, expiry: undefined, cvc: undefined, zip: undefined }));
    pushToast({ tone: "info", title: "Test card filled", message: "Demo checkout — nothing is charged." });
  };

  /* ------------------------------------------------ empty state */

  if (ready && lines.length === 0) {
    return (
      <EmptyState
        icon={<ShoppingBag className="h-5 w-5" aria-hidden />}
        title="Your cart is empty"
        message="Add a course from the catalogue and it will appear here. Add two or more and the bundle discount applies itself — no code needed."
        action={
          <>
            <Link href="/courses" className="rounded-full bg-ink px-4 py-2 text-sm font-semibold text-paper transition hover:bg-pine-700">
              Browse the catalogue
            </Link>
            <Link href="/learn" className="rounded-full border border-line px-4 py-2 text-sm font-semibold transition hover:border-ink">
              Go to My learning
            </Link>
          </>
        }
      />
    );
  }

  return (
    <form onSubmit={submit} noValidate className="grid gap-8 lg:grid-cols-[1.25fr_0.75fr]">
      <div className="space-y-6">
        <Stepper
          identityDone={step.identityDone}
          paymentDone={step.paymentDone}
          paypal={Boolean(paypalActive || standardActive)}
        />

        {/* ---------------------------------------- 1 · identity */}
        <section className="rounded-2xl border border-line bg-surface p-6">
          <SectionHeading index={1} done={step.identityDone} icon={<UserRound className="h-4 w-4" aria-hidden />}>
            Who is enrolling
          </SectionHeading>
          <p className="mt-2 text-xs text-ink-muted">
            Access, receipts and your certificate are all tied to this email.
          </p>
          <div className="mt-5 grid gap-4 sm:grid-cols-2">
            <Field
              label="Full name"
              value={name}
              onChange={setName}
              onBlur={() => blur("name")}
              error={touched.name ? errors.name : undefined}
              valid={touched.name && !errors.name && name.length > 0}
              placeholder="Ada Whitfield"
              autoComplete="name"
              maxLength={120}
            />
            <Field
              label="Email"
              type="email"
              value={email}
              onChange={setEmail}
              onBlur={() => blur("email")}
              error={touched.email ? errors.email : undefined}
              valid={touched.email && !errors.email && email.length > 0}
              placeholder="you@studio.com"
              autoComplete="email"
              maxLength={254}
            />
          </div>
          <label className="mt-4 block text-xs font-semibold text-ink-soft">
            Gift note <span className="font-normal text-ink-muted">(optional, {200 - giftNote.length} left)</span>
            <textarea
              value={giftNote}
              onChange={(event) => setGiftNote(event.target.value.slice(0, 200))}
              rows={2}
              placeholder="Happy to see you finally take the SQL course — love, M."
              className="mt-1 w-full resize-y rounded-xl border border-line bg-paper/40 px-3 py-2.5 text-sm font-normal outline-none transition focus:border-pine-600 focus:bg-surface"
            />
          </label>
        </section>

        {/* ---------------------------------------- 2 · payment */}
        {standardActive && payment ? (
          <section className="space-y-4">
            <PayPalHostedButton />
            <p className="text-xs leading-relaxed text-ink-muted">
              Cart total on this page is {formatMoneyExact(pricing.totalCents)}. The PayPal button charges the amount
              saved on button CMCW5TPG3DJR4 in your PayPal dashboard.
            </p>
          </section>
        ) : paypalActive && payment ? (
          <section className="space-y-4">
            <PayPalButtons
              totalCents={pricing.totalCents}
              config={payment}
              onComplete={() => clear()}
              getPayload={() => {
                if (!validateIdentity()) {
                  pushToast({ tone: "error", title: "Add your name and email first" });
                  return null;
                }
                return {
                  name: name.trim(),
                  email: email.trim(),
                  courseIds: lines.map((line) => line.courseId),
                  couponCode: coupon?.code ?? null,
                };
              }}
            />
            <button
              type="button"
              onClick={() => setUseDemo(true)}
              className="w-full rounded-2xl border border-dashed border-line-strong bg-surface px-4 py-3 text-xs text-ink-muted transition hover:border-ink hover:text-ink"
            >
              Or use the offline demo checkout (writes the same order, charges nothing)
            </button>
          </section>
        ) : (
          <>
            <section className="rounded-2xl border border-line bg-surface p-6">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <SectionHeading index={2} done={step.paymentDone} icon={<CreditCard className="h-4 w-4" aria-hidden />}>
                  Payment
                </SectionHeading>
                <span className="flex items-center gap-1.5 text-[11px] text-ink-muted">
                  <Lock className="h-3 w-3" aria-hidden />
                  Demo mode — nothing is charged
                </span>
              </div>

              <div className="mt-5 grid gap-4">
                <Field
                  label="Card number"
                  value={card}
                  onChange={(value) => {
                    const digits = value.replace(/\D/g, "").slice(0, 16);
                    setCard(groupCard(digits, detectBrand(digits)));
                  }}
                  onBlur={() => blur("card")}
                  error={touched.card ? errors.card : undefined}
                  valid={touched.card && !errors.card && cardDigits.length > 0}
                  placeholder="4242 4242 4242 4242"
                  autoComplete="cc-number"
                  inputMode="numeric"
                  mono
                  adornment={
                    brand ? (
                      <span
                        className="rounded-md px-1.5 py-0.5 text-[10px] font-bold tracking-wide text-white"
                        style={{ backgroundColor: brand.tone }}
                      >
                        {brand.name}
                      </span>
                    ) : null
                  }
                />
                <div className="grid gap-4 sm:grid-cols-3">
                  <Field
                    label="Expiry"
                    value={expiry}
                    onChange={(value) => {
                      const digits = value.replace(/\D/g, "").slice(0, 4);
                      setExpiry(digits.length > 2 ? `${digits.slice(0, 2)}/${digits.slice(2)}` : digits);
                    }}
                    onBlur={() => blur("expiry")}
                    error={touched.expiry ? errors.expiry : undefined}
                    valid={touched.expiry && !errors.expiry}
                    placeholder="09/29"
                    autoComplete="cc-exp"
                    inputMode="numeric"
                    mono
                  />
                  <Field
                    label="CVC"
                    value={cvc}
                    onChange={(value) => setCvc(value.replace(/\D/g, "").slice(0, brand?.cvc ?? 4))}
                    onBlur={() => blur("cvc")}
                    error={touched.cvc ? errors.cvc : undefined}
                    valid={touched.cvc && !errors.cvc}
                    placeholder={brand?.cvc === 4 ? "1234" : "123"}
                    autoComplete="cc-csc"
                    inputMode="numeric"
                    mono
                  />
                  <Field
                    label="Billing ZIP"
                    value={zip}
                    onChange={setZip}
                    onBlur={() => blur("zip")}
                    error={touched.zip ? errors.zip : undefined}
                    valid={touched.zip && !errors.zip && zip.length > 0}
                    placeholder="10001"
                    autoComplete="postal-code"
                    maxLength={12}
                  />
                </div>
                <label className="block text-xs font-semibold text-ink-soft">
                  Country
                  <select
                    value={country}
                    onChange={(event) => setCountry(event.target.value)}
                    className="mt-1 w-full rounded-xl border border-line bg-paper/40 px-3 py-2.5 text-sm font-normal text-ink outline-none transition focus:border-pine-600 focus:bg-surface"
                  >
                    {COUNTRIES.map((option) => (
                      <option key={option}>{option}</option>
                    ))}
                  </select>
                </label>
              </div>

              <div className="mt-4 flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={fillTestCard}
                  className="inline-flex items-center gap-1.5 rounded-full border border-pine-600/30 bg-pine-50 px-3 py-1.5 text-xs font-semibold text-pine-800 transition hover:bg-pine-100"
                >
                  <Wand2 className="h-3.5 w-3.5" aria-hidden />
                  Fill test card
                </button>
                <p className="flex items-center gap-1.5 text-[11px] text-ink-muted">
                  <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-pine-600" aria-hidden />
                  Card details are validated then discarded — never stored, never sent to a processor.
                </p>
              </div>
            </section>

            {payment && payment.provider === "paypal" ? (
              <button
                type="button"
                onClick={() => setUseDemo(false)}
                className="w-full rounded-2xl border border-pine-600/30 bg-pine-50 px-4 py-3 text-xs font-semibold text-pine-800 transition hover:bg-pine-100"
              >
                ← Back to PayPal
              </button>
            ) : null}
          </>
        )}

        {/* ---------------------------------------- 3 · review */}
        <section className="rounded-2xl border border-line bg-surface p-6">
          <SectionHeading index={3} done={lines.length > 0} icon={<Receipt className="h-4 w-4" aria-hidden />}>
            Review your order
          </SectionHeading>
          <ul className="mt-5 divide-y divide-line">
            {lines.map((line) => (
              <li key={line.courseId} className="flex items-center gap-4 py-3">
                <Thumb src={line.thumbnailUrl} alt="" monogram={initials(line.title)} className="h-14 w-20 shrink-0 rounded-lg" />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold">{line.title}</p>
                  <p className="truncate text-xs text-ink-muted">{line.instructor}</p>
                </div>
                <div className="shrink-0 text-right">
                  <span className="block text-sm font-semibold">{formatMoneyExact(line.priceCents)}</span>
                  {line.listPriceCents ? (
                    <span className="block text-[11px] text-ink-muted line-through">
                      {formatMoneyExact(line.listPriceCents)}
                    </span>
                  ) : null}
                </div>
                <button
                  type="button"
                  onClick={() => remove(line.courseId)}
                  className="rounded-lg p-2 text-ink-muted transition hover:bg-[#fbeeea] hover:text-clay"
                  aria-label={`Remove ${line.title}`}
                >
                  <Trash2 className="h-4 w-4" aria-hidden />
                </button>
              </li>
            ))}
          </ul>
        </section>

        {serverErrors.length > 0 ? (
          <div className="space-y-1.5">
            {serverErrors.map((error) => (
              <ErrorNote key={error}>{error}</ErrorNote>
            ))}
            <button
              type="button"
              onClick={() => setServerErrors([])}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-ink-muted underline decoration-dotted hover:text-ink"
            >
              <RefreshCcw className="h-3 w-3" aria-hidden />
              Dismiss and try again
            </button>
          </div>
        ) : null}
      </div>

      {/* ---------------------------------------- summary */}
      <aside className="lg:sticky lg:top-28 lg:self-start">
        <div className="rounded-2xl border border-line bg-surface p-6">
          <h2 className="font-display text-xl">Order summary</h2>

          {/* bundle state */}
          {pricing.nextTier ? (
            <div className="mt-4 rounded-xl border border-amber-brand/30 bg-[#fdf4e6] px-3 py-2.5">
              <p className="flex items-center gap-1.5 text-xs font-semibold text-amber-brand">
                <Layers className="h-3.5 w-3.5" aria-hidden />
                Add {pricing.nextTier.coursesNeeded} more → {pricing.nextTier.percentOff}% off
              </p>
              <Link href="/courses" className="mt-1 inline-block text-[11px] text-ink-muted underline decoration-dotted hover:text-ink">
                Browse the catalogue
              </Link>
            </div>
          ) : pricing.bundlePercent > 0 ? (
            <p className="mt-4 flex items-center gap-1.5 rounded-xl border border-pine-600/25 bg-pine-50 px-3 py-2.5 text-xs font-semibold text-pine-800">
              <Sparkles className="h-3.5 w-3.5" aria-hidden />
              {pricing.bundlePercent}% bundle discount applied automatically
            </p>
          ) : null}

          {/* coupon */}
          <div className="mt-4 rounded-xl border border-dashed border-line-strong bg-paper/60 p-3">
            <label htmlFor="coupon" className="flex items-center gap-1.5 text-[11px] font-semibold tracking-wide text-ink-muted uppercase">
              <Tag className="h-3.5 w-3.5" aria-hidden />
              Coupon code
            </label>
            <div className="mt-2 flex gap-2">
              <input
                id="coupon"
                value={couponInput}
                maxLength={32}
                onChange={(event) => {
                  setCouponInput(event.target.value.toUpperCase());
                  if (couponError) setCouponError("");
                }}
                placeholder="TEAM40"
                className="w-full rounded-lg border border-line bg-surface px-3 py-2 font-mono text-sm uppercase outline-none transition focus:border-pine-600"
              />
              <button
                type="button"
                onClick={applyCoupon}
                disabled={couponState === "loading" || !couponInput}
                className="shrink-0 rounded-lg bg-ink px-3.5 py-2 text-xs font-semibold text-paper transition hover:bg-pine-700 disabled:opacity-50"
              >
                {couponState === "loading" ? <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden /> : "Apply"}
              </button>
            </div>
            {coupon ? (
              <div className="mt-2 flex items-center justify-between text-xs">
                <span className="flex items-center gap-1.5 font-semibold text-pine-700">
                  <BadgeCheck className="h-3.5 w-3.5" aria-hidden />
                  {coupon.code} · {coupon.percentOff}%
                </span>
                <button
                  type="button"
                  onClick={() => setCoupon(null)}
                  className="inline-flex items-center gap-1 text-ink-muted underline decoration-dotted hover:text-clay"
                >
                  <X className="h-3 w-3" aria-hidden />
                  remove
                </button>
              </div>
            ) : null}
            {couponError ? <p className="mt-2 text-xs text-clay">{couponError}</p> : null}
            {pricing.appliedSource === "bundle" && coupon ? (
              <p className="mt-2 text-[11px] text-ink-muted">
                Your {pricing.bundlePercent}% bundle beats {coupon.code} — discounts never stack, you always get the
                larger one.
              </p>
            ) : null}
          </div>

          <dl className="mt-5 space-y-2 text-sm">
            <div className="flex justify-between text-ink-muted">
              <dt>
                Subtotal · {lines.length} course{lines.length === 1 ? "" : "s"}
              </dt>
              <dd>{formatMoneyExact(pricing.subtotalCents)}</dd>
            </div>
            {pricing.discountCents > 0 ? (
              <div className="flex justify-between font-medium text-pine-700">
                <dt>{pricing.appliedLabel}</dt>
                <dd>−{formatMoneyExact(pricing.discountCents)}</dd>
              </div>
            ) : null}
            <div className="flex justify-between text-ink-muted">
              <dt>Tax</dt>
              <dd>Included</dd>
            </div>
            <div className="flex justify-between border-t border-line pt-3 font-display text-2xl">
              <dt>Total</dt>
              <dd>{formatMoneyExact(pricing.totalCents)}</dd>
            </div>
          </dl>

          {totalSavings > 0 ? (
            <p className="mt-3 flex items-center gap-2 rounded-lg bg-pine-50 px-3 py-2 text-xs font-semibold text-pine-800">
              <BadgeCheck className="h-3.5 w-3.5" aria-hidden />
              You save {formatMoneyExact(totalSavings)} against list prices
            </p>
          ) : null}

          <button
            type="submit"
            hidden={Boolean(paypalActive || standardActive)}
            disabled={submitting}
            className="mt-5 flex w-full items-center justify-center gap-2 rounded-full bg-pine-600 px-5 py-3.5 text-sm font-semibold text-white transition hover:bg-pine-700 disabled:opacity-70"
          >
            {submitting ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
                Processing payment…
              </>
            ) : (
              <>
                <Lock className="h-4 w-4" aria-hidden />
                Pay {formatMoneyExact(pricing.totalCents)}
              </>
            )}
          </button>

          <ul className="mt-4 space-y-1.5 text-[11px] text-ink-muted">
            {[
              "Instant access to every lesson",
              "30-day refund, revoked automatically",
              "Certificate when you finish the curriculum",
            ].map((item) => (
              <li key={item} className="flex items-center gap-1.5">
                <BadgeCheck className="h-3.5 w-3.5 shrink-0 text-pine-600" aria-hidden />
                {item}
              </li>
            ))}
          </ul>
        </div>
      </aside>
    </form>
  );
}

/* ------------------------------------------------------------------ */
/* pieces                                                              */
/* ------------------------------------------------------------------ */

function Stepper({
  identityDone,
  paymentDone,
  paypal,
}: {
  identityDone: boolean;
  paymentDone: boolean;
  paypal: boolean;
}) {
  const steps = [
    { label: "Your details", done: identityDone },
    { label: paypal ? "PayPal" : "Payment", done: paymentDone },
    { label: "Review", done: identityDone && paymentDone },
  ];
  return (
    <ol className="flex items-center gap-2">
      {steps.map((item, index) => (
        <li key={item.label} className="flex flex-1 items-center gap-2">
          <span
            className={`grid h-7 w-7 shrink-0 place-items-center rounded-full border text-xs font-bold transition-colors ${
              item.done
                ? "border-pine-600 bg-pine-600 text-white"
                : "border-line-strong bg-surface text-ink-muted"
            }`}
          >
            {item.done ? <Check className="h-3.5 w-3.5" aria-hidden /> : index + 1}
          </span>
          <span className={`hidden text-xs font-semibold sm:block ${item.done ? "text-pine-700" : "text-ink-muted"}`}>
            {item.label}
          </span>
          {index < steps.length - 1 ? (
            <span className={`h-px flex-1 ${item.done ? "bg-pine-300" : "bg-line"}`} aria-hidden />
          ) : null}
        </li>
      ))}
    </ol>
  );
}

function SectionHeading({
  index,
  done,
  icon,
  children,
}: {
  index: number;
  done: boolean;
  icon: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <h2 className="flex items-center gap-2 font-display text-xl">
      <span
        className={`grid h-7 w-7 place-items-center rounded-full font-mono text-xs transition-colors ${
          done ? "bg-pine-600 text-white" : "bg-ink text-paper"
        }`}
      >
        {done ? <Check className="h-3.5 w-3.5" aria-hidden /> : index}
      </span>
      <span className="text-pine-700">{icon}</span>
      {children}
    </h2>
  );
}

function Field({
  label,
  value,
  onChange,
  onBlur,
  error,
  valid,
  placeholder,
  type = "text",
  autoComplete,
  inputMode,
  mono,
  maxLength,
  adornment,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  onBlur?: () => void;
  error?: string;
  valid?: boolean;
  placeholder?: string;
  type?: string;
  autoComplete?: string;
  inputMode?: "numeric" | "text" | "email";
  mono?: boolean;
  maxLength?: number;
  adornment?: React.ReactNode;
}) {
  const id = `field-${label.replace(/\W+/g, "-").toLowerCase()}`;
  return (
    <label htmlFor={id} className="block text-xs font-semibold text-ink-soft">
      <span className="flex items-center justify-between">
        {label}
        {adornment}
      </span>
      <span className="relative mt-1 block">
        <input
          id={id}
          type={type}
          value={value}
          inputMode={inputMode}
          autoComplete={autoComplete}
          placeholder={placeholder}
          maxLength={maxLength}
          aria-invalid={Boolean(error)}
          aria-describedby={error ? `${id}-error` : undefined}
          onChange={(event) => onChange(event.target.value)}
          onBlur={onBlur}
          className={`w-full rounded-xl border px-3 py-2.5 pr-9 text-sm font-normal outline-none transition focus:bg-surface ${
            error
              ? "border-clay bg-[#fbeeea]/40 focus:border-clay"
              : valid
                ? "border-pine-600/50 bg-pine-50/30 focus:border-pine-600"
                : "border-line bg-paper/40 focus:border-pine-600"
          } ${mono ? "font-mono tracking-wide" : ""}`}
        />
        {valid && !error ? (
          <Check className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-pine-600" aria-hidden />
        ) : null}
      </span>
      {error ? (
        <span id={`${id}-error`} className="mt-1 block text-[11px] font-medium text-clay">
          {error}
        </span>
      ) : null}
    </label>
  );
}
