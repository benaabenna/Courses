"use client";

import {
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type CSSProperties,
  type ElementType,
  type ReactNode,
} from "react";
import { Star } from "lucide-react";

/* ---------------------------------------------------------------- */
/* image with graceful fallback                                      */
/* ---------------------------------------------------------------- */

export function Thumb({
  src,
  alt,
  monogram,
  className = "",
  style,
  imgClassName = "",
}: {
  src?: string | null;
  alt: string;
  monogram?: string;
  className?: string;
  style?: CSSProperties;
  imgClassName?: string;
}) {
  const [failed, setFailed] = useState(false);
  const showImage = Boolean(src) && !failed;

  return (
    <span
      className={`relative block overflow-hidden bg-pine-900 ${className}`}
      style={style}
      aria-hidden={alt === "" ? true : undefined}
    >
      <span
        className="absolute inset-0"
        style={{
          backgroundImage:
            "radial-gradient(120% 100% at 12% 0%, #12614a 0%, #08331f 52%, #052218 100%)",
        }}
      />
      {showImage ? (
        /* Deliberately a plain <img>: thumbnails come from arbitrary external
           hosts and admin-supplied URLs, and we need the onError fallback to a
           monogram rather than next/image's hard failure. */
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={src as string}
          alt={alt}
          loading="eager"
          decoding="async"
          referrerPolicy="no-referrer"
          onError={() => setFailed(true)}
          className={`relative h-full w-full object-cover ${imgClassName}`}
        />
      ) : (
        <span className="relative grid h-full w-full place-items-center font-display text-2xl text-pine-100/70">
          {monogram ?? alt.slice(0, 1)}
        </span>
      )}
    </span>
  );
}

/* ---------------------------------------------------------------- */
/* scroll reveal                                                     */
/* ---------------------------------------------------------------- */

export function Reveal({
  children,
  delay = 0,
  as: Tag = "div",
  className = "",
}: {
  children: ReactNode;
  delay?: number;
  as?: ElementType;
  className?: string;
}) {
  const ref = useRef<HTMLElement | null>(null);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const node = ref.current;
    if (!node) return;
    if (typeof IntersectionObserver === "undefined") {
      // mount-time capability check, not derived state
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setVisible(true);
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            setVisible(true);
            observer.disconnect();
          }
        });
      },
      { rootMargin: "0px 0px -8% 0px", threshold: 0.08 },
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  return (
    <Tag
      ref={ref as never}
      className={`reveal ${visible ? "is-visible" : ""} ${className}`}
      style={{ "--reveal-delay": `${delay}ms` } as CSSProperties}
    >
      {children}
    </Tag>
  );
}

/* ---------------------------------------------------------------- */
/* ratings                                                           */
/* ---------------------------------------------------------------- */

export function Stars({ value, className = "" }: { value: number; className?: string }) {
  // value is 0..50 (rating x10)
  const pct = Math.max(0, Math.min(100, (value / 50) * 100));
  return (
    <span className={`relative inline-flex ${className}`} aria-hidden>
      <span className="flex text-line-strong">
        {[0, 1, 2, 3, 4].map((i) => (
          <Star key={i} className="h-3.5 w-3.5 fill-current" strokeWidth={0} />
        ))}
      </span>
      <span className="absolute inset-0 flex overflow-hidden text-amber-brand" style={{ width: `${pct}%` }}>
        {[0, 1, 2, 3, 4].map((i) => (
          <Star key={i} className="h-3.5 w-3.5 shrink-0 fill-current" strokeWidth={0} />
        ))}
      </span>
    </span>
  );
}

export function StarInput({
  value,
  onChange,
  id,
}: {
  value: number;
  onChange: (value: number) => void;
  id?: string;
}) {
  const [hover, setHover] = useState(0);
  const active = hover || value;
  return (
    <div className="flex items-center gap-1" id={id} role="radiogroup" aria-label="Rating">
      {[1, 2, 3, 4, 5].map((star) => (
        <button
          key={star}
          type="button"
          role="radio"
          aria-checked={value === star}
          aria-label={`${star} star${star > 1 ? "s" : ""}`}
          onMouseEnter={() => setHover(star)}
          onMouseLeave={() => setHover(0)}
          onFocus={() => setHover(star)}
          onBlur={() => setHover(0)}
          onClick={() => onChange(star)}
          className="rounded p-0.5 transition-transform hover:scale-[1.12] active:scale-95"
        >
          <Star
            className={`h-6 w-6 transition-colors ${
              star <= active ? "fill-amber-brand text-amber-brand" : "fill-transparent text-line-strong"
            }`}
            strokeWidth={1.6}
          />
        </button>
      ))}
      <span className="ml-2 text-xs text-ink-muted">{active ? `${active}.0` : "Pick a rating"}</span>
    </div>
  );
}

/* ---------------------------------------------------------------- */
/* numbers                                                           */
/* ---------------------------------------------------------------- */

const REDUCED_MOTION_QUERY = "(prefers-reduced-motion: reduce)";

function subscribeToMotionPreference(onChange: () => void) {
  const mq = window.matchMedia(REDUCED_MOTION_QUERY);
  mq.addEventListener("change", onChange);
  return () => mq.removeEventListener("change", onChange);
}

/**
 * Reads the OS motion preference through useSyncExternalStore so there is no
 * effect-driven cascade and the server render stays deterministic.
 */
function usePrefersReducedMotion() {
  return useSyncExternalStore(
    subscribeToMotionPreference,
    () => window.matchMedia(REDUCED_MOTION_QUERY).matches,
    () => false,
  );
}

export function CountUp({
  value,
  duration = 1200,
  prefix = "",
  suffix = "",
  decimals = 0,
  className = "",
}: {
  value: number;
  duration?: number;
  prefix?: string;
  suffix?: string;
  decimals?: number;
  className?: string;
}) {
  const reduced = usePrefersReducedMotion();
  const ref = useRef<HTMLSpanElement | null>(null);
  const [progress, setProgress] = useState(0);
  const started = useRef(false);
  // when motion is reduced the number is simply shown at its final value
  const display = reduced ? value : progress;

  useEffect(() => {
    if (reduced) return; // rendered value below already reflects the target
    const node = ref.current;
    if (!node) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (!entries[0]?.isIntersecting || started.current) return;
        started.current = true;
        const start = performance.now();
        const tick = (now: number) => {
          const t = Math.min(1, (now - start) / duration);
          const eased = 1 - Math.pow(1 - t, 3);
          setProgress(value * eased);
          if (t < 1) requestAnimationFrame(tick);
        };
        requestAnimationFrame(tick);
        observer.disconnect();
      },
      { threshold: 0.4 },
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, [value, duration, reduced]);

  return (
    <span ref={ref} className={className}>
      {prefix}
      {display.toLocaleString("en-US", {
        minimumFractionDigits: decimals,
        maximumFractionDigits: decimals,
      })}
      {suffix}
    </span>
  );
}

export function ProgressRing({
  percent,
  size = 72,
  stroke = 6,
  children,
}: {
  percent: number;
  size?: number;
  stroke?: number;
  children?: ReactNode;
}) {
  const reduced = usePrefersReducedMotion();
  const radius = (size - stroke) / 2;
  const circumference = 2 * Math.PI * radius;
  const clamped = Math.max(0, Math.min(100, percent));
  const offset = circumference - (clamped / 100) * circumference;

  return (
    <span className="relative inline-grid place-items-center" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90" aria-hidden>
        <circle cx={size / 2} cy={size / 2} r={radius} fill="none" stroke="var(--color-line)" strokeWidth={stroke} />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="var(--color-pine-600)"
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          style={{
            transition: reduced ? undefined : "stroke-dashoffset 1.1s cubic-bezier(0.22,1,0.36,1)",
          }}
        />
      </svg>
      <span className="absolute inset-0 grid place-items-center text-center text-xs font-semibold">
        {children ?? `${Math.round(clamped)}%`}
      </span>
    </span>
  );
}

/* ---------------------------------------------------------------- */
/* misc                                                              */
/* ---------------------------------------------------------------- */

export function Pill({
  children,
  tone = "neutral",
  className = "",
}: {
  children: ReactNode;
  tone?: "neutral" | "pine" | "amber" | "clay" | "dark";
  className?: string;
}) {
  const tones: Record<string, string> = {
    neutral: "border-line bg-surface text-ink-soft",
    pine: "border-pine-600/25 bg-pine-50 text-pine-800",
    amber: "border-amber-brand/30 bg-[#fdf4e6] text-amber-brand",
    clay: "border-clay/25 bg-[#fbeeea] text-clay",
    dark: "border-white/15 bg-white/10 text-paper",
  };
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-semibold tracking-wide ${tones[tone]} ${className}`}
    >
      {children}
    </span>
  );
}

export function Skeleton({ className = "" }: { className?: string }) {
  return <span className={`shimmer block rounded-lg ${className}`} aria-hidden />;
}

export function EmptyState({
  icon,
  title,
  message,
  action,
}: {
  icon: ReactNode;
  title: string;
  message: string;
  action?: ReactNode;
}) {
  return (
    <div className="rounded-2xl border border-dashed border-line-strong bg-surface/70 px-6 py-14 text-center">
      <span className="mx-auto grid h-12 w-12 place-items-center rounded-xl border border-line bg-paper text-ink-muted">
        {icon}
      </span>
      <p className="mt-4 font-display text-xl">{title}</p>
      <p className="mx-auto mt-1.5 max-w-md text-sm text-ink-muted">{message}</p>
      {action ? <div className="mt-5 flex justify-center gap-2">{action}</div> : null}
    </div>
  );
}

export function ErrorNote({ children }: { children: ReactNode }) {
  return (
    <p className="rounded-lg border border-clay/30 bg-[#fbeeea] px-3 py-2 text-xs font-medium text-clay" role="alert">
      {children}
    </p>
  );
}
