"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { createPortal } from "react-dom";
import {
  AlertTriangle,
  ArrowRight,
  Check,
  Info,
  Layers,
  Sparkles,
  Trash2,
  Undo2,
  X,
} from "lucide-react";
import { computeCartPricing, type CartPricing } from "@/lib/pricing";
import Link from "next/link";

/* ------------------------------------------------------------------ */
/* cart                                                                */
/* ------------------------------------------------------------------ */

export type CartLine = {
  courseId: number;
  slug: string;
  title: string;
  instructor: string;
  priceCents: number;
  listPriceCents: number | null;
  thumbnailUrl: string | null;
};

type CartContextValue = {
  lines: CartLine[];
  ready: boolean;
  open: boolean;
  coupon: { code: string; percentOff: number; label: string } | null;
  pricing: CartPricing;
  /** @deprecated kept for call sites that only need the raw subtotal */
  subtotal: number;
  discount: number;
  total: number;
  add: (line: CartLine) => void;
  remove: (courseId: number) => void;
  clear: () => void;
  has: (courseId: number) => boolean;
  setOpen: (open: boolean) => void;
  setCoupon: (coupon: { code: string; percentOff: number; label: string } | null) => void;
};

const CartContext = createContext<CartContextValue | null>(null);
const STORAGE_KEY = "inkwell.cart.v2";
const COUPON_KEY = "inkwell.coupon.v2";
const MAX_LINES = 40;

export function useCart() {
  const ctx = useContext(CartContext);
  if (!ctx) throw new Error("useCart must be used inside CartProvider");
  return ctx;
}

/** Only http(s) URLs without quotes/parens — safe for CSS `url(...)` and <img>. */
function safeThumb(value: unknown): string | null {
  const raw = typeof value === "string" ? value.trim() : "";
  if (!raw || /["'()\\\s]/.test(raw)) return null;
  return /^https?:\/\//i.test(raw) ? raw : null;
}

/** localStorage is untrusted input: validate shape, coerce types, cap length. */
function parseStoredCart(raw: string | null): CartLine[] {
  if (!raw) return [];
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return [];
  }
  if (!Array.isArray(parsed)) return [];
  const seen = new Set<number>();
  const lines: CartLine[] = [];
  for (const entry of parsed) {
    if (!entry || typeof entry !== "object") continue;
    const item = entry as Record<string, unknown>;
    const courseId = Number(item.courseId);
    if (!Number.isInteger(courseId) || courseId <= 0 || seen.has(courseId)) continue;
    const priceCents = Number(item.priceCents);
    const listRaw = Number(item.listPriceCents);
    seen.add(courseId);
    lines.push({
      courseId,
      slug: String(item.slug ?? "").slice(0, 160),
      title: String(item.title ?? "Course").slice(0, 200),
      instructor: String(item.instructor ?? "").slice(0, 120),
      priceCents: Number.isFinite(priceCents) && priceCents >= 0 ? Math.round(priceCents) : 0,
      listPriceCents: Number.isFinite(listRaw) && listRaw > 0 ? Math.round(listRaw) : null,
      thumbnailUrl: safeThumb(item.thumbnailUrl),
    });
    if (lines.length >= MAX_LINES) break;
  }
  return lines;
}

function parseStoredCoupon(raw: string | null): CartContextValue["coupon"] {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    const code = String(parsed?.code ?? "").toUpperCase().slice(0, 32);
    const percentOff = Number(parsed?.percentOff);
    if (!code || !Number.isFinite(percentOff) || percentOff <= 0 || percentOff > 90) return null;
    return { code, percentOff: Math.round(percentOff), label: String(parsed?.label ?? "").slice(0, 120) };
  } catch {
    return null;
  }
}

export function CartProvider({ children }: { children: ReactNode }) {
  const [lines, setLines] = useState<CartLine[]>([]);
  const [coupon, setCoupon] = useState<CartContextValue["coupon"]>(null);
  const [open, setOpen] = useState(false);
  const [ready, setReady] = useState(false);
  const hydrated = useRef(false);

  useEffect(() => {
    // one-time hydration from localStorage; must run after mount so the server
    // and client markup agree
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setLines(parseStoredCart(window.localStorage.getItem(STORAGE_KEY)));
    setCoupon(parseStoredCoupon(window.localStorage.getItem(COUPON_KEY)));
    hydrated.current = true;
    setReady(true);
  }, []);

  useEffect(() => {
    if (!hydrated.current) return;
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(lines));
    } catch {
      /* storage full or blocked — cart still works for this page view */
    }
  }, [lines]);

  useEffect(() => {
    if (!hydrated.current) return;
    try {
      if (coupon) window.localStorage.setItem(COUPON_KEY, JSON.stringify(coupon));
      else window.localStorage.removeItem(COUPON_KEY);
    } catch {
      /* ignore */
    }
  }, [coupon]);

  /* keep two open tabs in agreement instead of letting the last write win */
  useEffect(() => {
    const onStorage = (event: StorageEvent) => {
      if (event.key === STORAGE_KEY) setLines(parseStoredCart(event.newValue));
      if (event.key === COUPON_KEY) setCoupon(parseStoredCoupon(event.newValue));
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, []);

  const pricing = useMemo(
    () => computeCartPricing(lines.map((line) => line.priceCents), coupon),
    [lines, coupon],
  );

  const add = useCallback((line: CartLine) => {
    setLines((prev) => {
      if (prev.some((existing) => existing.courseId === line.courseId)) {
        pushToast({ tone: "info", title: "Already in your cart", message: line.title });
        return prev;
      }
      if (prev.length >= MAX_LINES) {
        pushToast({ tone: "error", title: "Cart is full", message: `Maximum ${MAX_LINES} courses per order.` });
        return prev;
      }
      const next = [...prev, line];
      const after = computeCartPricing(next.map((item) => item.priceCents), null);
      pushToast({
        tone: "success",
        title: "Added to cart",
        message:
          after.bundlePercent > 0
            ? `${line.title} · ${after.bundlePercent}% bundle discount applied`
            : line.title,
        action: { label: "Checkout", href: "/checkout" },
      });
      return next;
    });
  }, []);

  const remove = useCallback((courseId: number) => {
    setLines((prev) => {
      const target = prev.find((line) => line.courseId === courseId);
      if (!target) return prev;
      const next = prev.filter((line) => line.courseId !== courseId);
      pushToast({
        tone: "info",
        title: "Removed from cart",
        message: target.title,
        action: {
          label: "Undo",
          icon: "undo",
          onClick: () =>
            setLines((current) =>
              current.some((line) => line.courseId === courseId) ? current : [...current, target],
            ),
        },
      });
      return next;
    });
  }, []);

  const clear = useCallback(() => {
    setLines([]);
    setCoupon(null);
  }, []);

  const has = useCallback((courseId: number) => lines.some((line) => line.courseId === courseId), [lines]);

  const value = useMemo<CartContextValue>(
    () => ({
      lines,
      ready,
      open,
      coupon,
      pricing,
      subtotal: pricing.subtotalCents,
      discount: pricing.discountCents,
      total: pricing.totalCents,
      add,
      remove,
      clear,
      has,
      setOpen,
      setCoupon,
    }),
    [lines, ready, open, coupon, pricing, add, remove, clear, has],
  );

  return (
    <CartContext.Provider value={value}>
      {children}
      <CartDrawer />
      <ToastHost />
    </CartContext.Provider>
  );
}

/* ------------------------------------------------------------------ */
/* toasts                                                              */
/* ------------------------------------------------------------------ */

export type ToastAction = { label: string; href?: string; onClick?: () => void; icon?: "undo" };
export type Toast = {
  id: number;
  tone: "success" | "error" | "info";
  title: string;
  message?: string;
  action?: ToastAction;
};

let toastId = 0;
const listeners = new Set<(toast: Toast) => void>();

export function pushToast(toast: Omit<Toast, "id">) {
  const next: Toast = { ...toast, id: (toastId += 1) };
  listeners.forEach((listener) => listener(next));
}

function ToastHost() {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    // portals can only exist after mount
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setMounted(true);
    const listener = (toast: Toast) => {
      setToasts((prev) => [...prev.slice(-2), toast]);
      window.setTimeout(() => setToasts((prev) => prev.filter((t) => t.id !== toast.id)), toast.action ? 6500 : 4200);
    };
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  }, []);

  if (!mounted || toasts.length === 0) return null;

  return createPortal(
    <div className="pointer-events-none fixed bottom-5 right-5 z-[90] flex w-[min(92vw,23rem)] flex-col gap-2">
      {toasts.map((toast) => {
        const Icon = toast.tone === "success" ? Check : toast.tone === "error" ? AlertTriangle : Info;
        const tone =
          toast.tone === "success"
            ? "border-pine-600/30 bg-pine-50 text-pine-800"
            : toast.tone === "error"
              ? "border-clay/30 bg-[#fdf1ee] text-clay"
              : "border-line bg-surface text-ink";
        return (
          <div
            key={toast.id}
            role="status"
            className={`animate-pop-in pointer-events-auto rounded-xl border ${tone} px-4 py-3 shadow-card`}
          >
            <div className="flex items-start gap-3">
              <Icon className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
              <div className="min-w-0 flex-1">
                <p className="text-sm font-semibold">{toast.title}</p>
                {toast.message ? <p className="truncate text-xs opacity-80">{toast.message}</p> : null}
              </div>
              <button
                type="button"
                aria-label="Dismiss notification"
                className="rounded-md p-0.5 opacity-60 transition hover:opacity-100"
                onClick={() => setToasts((prev) => prev.filter((t) => t.id !== toast.id))}
              >
                <X className="h-3.5 w-3.5" aria-hidden />
              </button>
            </div>
            {toast.action ? (
              toast.action.href ? (
                <a
                  href={toast.action.href}
                  onClick={() => setToasts((prev) => prev.filter((t) => t.id !== toast.id))}
                  className="mt-2.5 inline-flex items-center gap-1.5 rounded-full bg-ink px-3 py-1.5 text-xs font-semibold text-paper transition hover:bg-pine-700"
                >
                  {toast.action.label}
                  <ArrowRight className="h-3 w-3" aria-hidden />
                </a>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    toast.action?.onClick?.();
                    setToasts((prev) => prev.filter((t) => t.id !== toast.id));
                  }}
                  className="mt-2.5 inline-flex items-center gap-1.5 rounded-full border border-current/30 px-3 py-1.5 text-xs font-semibold transition hover:bg-black/5"
                >
                  {toast.action.icon === "undo" ? <Undo2 className="h-3 w-3" aria-hidden /> : null}
                  {toast.action.label}
                </button>
              )
            ) : null}
          </div>
        );
      })}
    </div>,
    document.body,
  );
}

/* ------------------------------------------------------------------ */
/* drawer                                                              */
/* ------------------------------------------------------------------ */

function CartDrawer() {
  const { open, setOpen, lines, remove, pricing, coupon, ready } = useCart();
  const panelRef = useRef<HTMLDivElement | null>(null);
  const restoreFocus = useRef<HTMLElement | null>(null);

  /* escape to close, focus trap, scroll lock, focus restore */
  useEffect(() => {
    if (!open) return;
    restoreFocus.current = document.activeElement as HTMLElement | null;
    const panel = panelRef.current;
    const focusables = () =>
      Array.from(
        panel?.querySelectorAll<HTMLElement>(
          'a[href], button:not([disabled]), input, select, textarea, [tabindex]:not([tabindex="-1"])',
        ) ?? [],
      ).filter((node) => node.offsetParent !== null);

    window.setTimeout(() => focusables()[0]?.focus(), 40);

    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setOpen(false);
        return;
      }
      if (event.key !== "Tab") return;
      const items = focusables();
      if (items.length === 0) return;
      const first = items[0];
      const last = items[items.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };

    document.addEventListener("keydown", onKey);
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = previousOverflow;
      restoreFocus.current?.focus?.();
    };
  }, [open, setOpen]);

  if (!open) return null;

  const bundleProgress = pricing.nextTier
    ? Math.min(100, Math.round((lines.length / (lines.length + pricing.nextTier.coursesNeeded)) * 100))
    : 100;

  return (
    <div className="fixed inset-0 z-[80] flex justify-end" role="dialog" aria-modal="true" aria-label="Shopping cart">
      <button
        type="button"
        aria-label="Close cart"
        className="absolute inset-0 bg-ink/45 backdrop-blur-[2px]"
        onClick={() => setOpen(false)}
      />
      <aside
        ref={panelRef}
        className="animate-slide-in-right relative flex h-full w-[min(94vw,27rem)] flex-col border-l border-line bg-surface shadow-lift"
      >
        <header className="flex items-center justify-between border-b border-line px-5 py-4">
          <div>
            <p className="font-display text-xl">Your cart</p>
            <p className="text-xs text-ink-muted">
              {!ready
                ? "Loading…"
                : lines.length === 0
                  ? "Nothing yet"
                  : `${lines.length} course${lines.length > 1 ? "s" : ""} · lifetime access`}
            </p>
          </div>
          <button
            type="button"
            onClick={() => setOpen(false)}
            className="rounded-lg border border-line p-2 text-ink-muted transition hover:border-ink hover:text-ink"
            aria-label="Close cart"
          >
            <X className="h-4 w-4" aria-hidden />
          </button>
        </header>

        {/* bundle incentive */}
        {ready && lines.length > 0 ? (
          <div className="border-b border-line bg-pine-50/70 px-5 py-3">
            {pricing.nextTier ? (
              <>
                <p className="flex items-center gap-1.5 text-xs font-semibold text-pine-800">
                  <Layers className="h-3.5 w-3.5" aria-hidden />
                  Add {pricing.nextTier.coursesNeeded} more course
                  {pricing.nextTier.coursesNeeded === 1 ? "" : "s"} → {pricing.nextTier.percentOff}% off everything
                </p>
                <span className="mt-2 block h-1.5 overflow-hidden rounded-full bg-pine-100">
                  <span
                    className="block h-full rounded-full bg-pine-600 transition-[width] duration-500"
                    style={{ width: `${bundleProgress}%` }}
                  />
                </span>
              </>
            ) : (
              <p className="flex items-center gap-1.5 text-xs font-semibold text-pine-800">
                <Sparkles className="h-3.5 w-3.5" aria-hidden />
                Best bundle unlocked — {pricing.bundlePercent}% off applied automatically
              </p>
            )}
          </div>
        ) : null}

        <div className="flex-1 overflow-y-auto px-5 py-4">
          {!ready ? (
            <ul className="space-y-3">
              {[0, 1].map((index) => (
                <li key={index} className="flex gap-3 rounded-xl border border-line p-3">
                  <span className="shimmer h-14 w-20 shrink-0 rounded-lg" />
                  <span className="flex-1 space-y-2 py-1">
                    <span className="shimmer block h-3.5 w-4/5 rounded" />
                    <span className="shimmer block h-3 w-2/5 rounded" />
                  </span>
                </li>
              ))}
            </ul>
          ) : lines.length === 0 ? (
            <div className="mt-10 text-center">
              <div className="mx-auto grid h-14 w-14 place-items-center rounded-2xl border border-line bg-paper text-ink-muted">
                <ShoppingBagEmpty className="h-6 w-6" aria-hidden />
              </div>
              <p className="mt-4 font-display text-lg">Your cart is empty</p>
              <p className="mx-auto mt-1 max-w-[16rem] text-sm text-ink-muted">
                Courses start at $9. Add two and the bundle discount applies itself.
              </p>
              <Link
                href="/courses"
                onClick={() => setOpen(false)}
                className="mt-5 inline-flex items-center gap-1.5 rounded-full bg-pine-600 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-pine-700"
              >
                Browse courses
                <ArrowRight className="h-4 w-4" aria-hidden />
              </Link>
            </div>
          ) : (
            <ul className="space-y-3">
              {lines.map((line) => (
                <li key={line.courseId} className="flex gap-3 rounded-xl border border-line bg-paper/60 p-3">
                  <span
                    className="h-14 w-20 shrink-0 overflow-hidden rounded-lg bg-pine-800"
                    style={
                      line.thumbnailUrl
                        ? {
                            backgroundImage: `url("${line.thumbnailUrl}")`,
                            backgroundSize: "cover",
                            backgroundPosition: "center",
                          }
                        : undefined
                    }
                  />
                  <div className="min-w-0 flex-1">
                    <a
                      href={`/courses/${line.slug}`}
                      onClick={() => setOpen(false)}
                      className="line-clamp-2 text-sm font-semibold leading-snug hover:text-pine-700"
                    >
                      {line.title}
                    </a>
                    <p className="mt-0.5 truncate text-xs text-ink-muted">{line.instructor}</p>
                    <div className="mt-1.5 flex items-center gap-2">
                      <span className="text-sm font-semibold">${(line.priceCents / 100).toFixed(0)}</span>
                      {line.listPriceCents ? (
                        <span className="text-xs text-ink-muted line-through">
                          ${(line.listPriceCents / 100).toFixed(0)}
                        </span>
                      ) : null}
                      <button
                        type="button"
                        onClick={() => remove(line.courseId)}
                        className="ml-auto inline-flex items-center gap-1 text-xs text-ink-muted transition hover:text-clay"
                      >
                        <Trash2 className="h-3 w-3" aria-hidden />
                        Remove
                      </button>
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>

        {ready && lines.length > 0 ? (
          <footer className="border-t border-line px-5 py-4">
            <dl className="space-y-1 text-sm">
              <div className="flex justify-between text-ink-muted">
                <dt>Subtotal</dt>
                <dd>${(pricing.subtotalCents / 100).toFixed(2)}</dd>
              </div>
              {pricing.discountCents > 0 ? (
                <div className="flex justify-between font-medium text-pine-700">
                  <dt>{pricing.appliedLabel}</dt>
                  <dd>−${(pricing.discountCents / 100).toFixed(2)}</dd>
                </div>
              ) : null}
              {pricing.appliedSource === "bundle" && coupon ? (
                <p className="text-[11px] text-ink-muted">
                  Bundle beats {coupon.code} here — the larger discount is always the one applied.
                </p>
              ) : null}
              <div className="flex justify-between pt-1 font-display text-lg">
                <dt>Total</dt>
                <dd>${(pricing.totalCents / 100).toFixed(2)}</dd>
              </div>
            </dl>
            <Link
              href="/checkout"
              onClick={() => setOpen(false)}
              className="mt-3 flex items-center justify-center gap-2 rounded-full bg-ink px-5 py-3 text-center text-sm font-semibold text-paper transition hover:bg-pine-700"
            >
              Checkout · ${(pricing.totalCents / 100).toFixed(2)}
              <ArrowRight className="h-4 w-4" aria-hidden />
            </Link>
            <p className="mt-2 text-center text-[11px] text-ink-muted">
              30-day refund · lifetime access · instant enrolment
            </p>
          </footer>
        ) : null}
      </aside>
    </div>
  );
}

function ShoppingBagEmpty(props: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" {...props}>
      <path d="M5 8h14l-1.1 11.2a2 2 0 0 1-2 1.8H8.1a2 2 0 0 1-2-1.8L5 8Z" />
      <path d="M9 8V6a3 3 0 0 1 6 0v2" />
      <path d="M9.5 13.5h5" />
    </svg>
  );
}
