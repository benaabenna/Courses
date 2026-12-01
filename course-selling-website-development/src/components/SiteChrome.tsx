"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { usePathname, useRouter } from "next/navigation";
import {
  ArrowRight,
  GraduationCap,
  Menu,
  Search,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  X,
} from "lucide-react";
import { useCart, pushToast } from "@/components/CartProvider";
import Link from "next/link";

/* ---------------------------------------------------------------- */
/* brand mark                                                        */
/* ---------------------------------------------------------------- */

export function Logo({ tone = "dark", compact = false }: { tone?: "dark" | "light"; compact?: boolean }) {
  const ink = tone === "dark" ? "var(--color-ink)" : "var(--color-paper)";
  const accent = "var(--color-pine-300)";
  return (
    <span className="flex items-center gap-2.5">
      <svg viewBox="0 0 32 32" className="h-8 w-8 shrink-0" aria-hidden>
        <rect x="0.75" y="0.75" width="30.5" height="30.5" rx="9" fill={tone === "dark" ? "#0d6b4f" : "#f6f5f0"} />
        <path
          d="M16 6.5c3.6 3.1 6.2 6.4 6.2 9.9 0 3.4-2.6 5.9-6.2 5.9s-6.2-2.5-6.2-5.9c0-3.5 2.6-6.8 6.2-9.9Z"
          fill={tone === "dark" ? "#f6f5f0" : "#0d6b4f"}
        />
        <path d="M16 12.2v7.4" stroke={accent} strokeWidth="1.6" strokeLinecap="round" />
        <circle cx="16" cy="25.4" r="1.7" fill={tone === "dark" ? "#c2761b" : "#c2761b"} />
      </svg>
      {!compact ? (
        <span className="flex flex-col leading-none">
          <span className="font-display text-[1.15rem] font-semibold tracking-tight" style={{ color: ink }}>
            Inkwell
          </span>
          <span
            className="mt-0.5 text-[9px] font-semibold tracking-[0.22em] uppercase"
            style={{ color: tone === "dark" ? "var(--color-ink-muted)" : "var(--color-pine-200)" }}
          >
            Academy
          </span>
        </span>
      ) : null}
    </span>
  );
}

/* ---------------------------------------------------------------- */
/* header                                                            */
/* ---------------------------------------------------------------- */

type CategoryLite = { slug: string; name: string; courseCount: number; iconName: string };

const NAV = [
  { href: "/courses", label: "Catalogue" },
  { href: "/instructors", label: "Instructors" },
  { href: "/learn", label: "My learning" },
  { href: "/admin", label: "Studio" },
];

const TICKER = [
  "Spring cohort enrolment is open",
  "Use code STUDY25 for 25% off any bundle",
  "New: LLM Engineering — Ship Real AI Features",
  "Lifetime access · 30-day refund · certificate included",
  "412 lessons recorded in the last year",
];

export function SiteHeader() {
  const router = useRouter();
  const pathname = usePathname();
  const { lines, setOpen } = useCart();
  const [menuOpen, setMenuOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [term, setTerm] = useState("");
  const [scrolled, setScrolled] = useState(false);
  const [cats, setCats] = useState<CategoryLite[] | null>(null);
  const searchRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    let alive = true;
    fetch("/api/categories")
      .then((res) => res.json())
      .then((data: { ok: boolean; categories: CategoryLite[] }) => {
        if (alive && data.ok) setCats(data.categories);
      })
      .catch(() => {
        if (alive) setCats([]);
      });
    return () => {
      alive = false;
    };
  }, []);

  useEffect(() => {
     
    const onScroll = () => setScrolled(window.scrollY > 12);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  // collapse the mobile menu and search whenever the route changes
  /* eslint-disable react-hooks/set-state-in-effect */
  useEffect(() => {
    setMenuOpen(false);
    setSearchOpen(false);
  }, [pathname]);
  /* eslint-enable react-hooks/set-state-in-effect */

  useEffect(() => {
    if (searchOpen) searchRef.current?.focus();
  }, [searchOpen]);

  const submitSearch = (event: FormEvent) => {
    event.preventDefault();
    const q = term.trim();
    router.push(q ? `/courses?q=${encodeURIComponent(q)}` : "/courses");
    setSearchOpen(false);
  };

  return (
    <header className="sticky top-0 z-50">
      {/* announcement ticker */}
      <div className="noise relative overflow-hidden bg-ink text-paper">
        <div className="grid-paper pointer-events-none absolute inset-0 opacity-60" />
        <div className="relative flex h-9 items-center overflow-hidden">
          <div className="ticker-track flex w-max items-center gap-10 whitespace-nowrap pl-6 text-[11px] tracking-[0.14em] uppercase">
            {[...TICKER, ...TICKER].map((item, index) => (
              <span key={`${item}-${index}`} className="flex items-center gap-10 opacity-80">
                <span>{item}</span>
                <Sparkles className="h-3 w-3 text-pine-300" aria-hidden />
              </span>
            ))}
          </div>
        </div>
      </div>

      <div
        className={`border-b transition-all duration-300 ${
          scrolled
            ? "border-line bg-paper/92 shadow-[0_10px_30px_-24px_rgba(22,26,24,0.6)] backdrop-blur-md"
            : "border-transparent bg-paper"
        }`}
      >
        <div className="mx-auto flex h-16 max-w-[86rem] items-center gap-4 px-4 sm:px-6 lg:px-8">
          <Link href="/" className="shrink-0" aria-label="Inkwell Academy — home">
            <Logo />
          </Link>

          <nav className="ml-4 hidden items-center gap-1 lg:flex" aria-label="Main">
            {NAV.map((item) => {
              const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
              return (
                <a
                  key={item.href}
                  href={item.href}
                  className={`relative rounded-full px-3.5 py-2 text-sm font-medium transition-colors ${
                    active ? "text-pine-700" : "text-ink-soft hover:text-pine-700"
                  }`}
                >
                  {item.label}
                  <span
                    className={`absolute inset-x-3.5 -bottom-0.5 h-px origin-left bg-pine-600 transition-transform duration-300 ${
                      active ? "scale-x-100" : "scale-x-0"
                    }`}
                  />
                </a>
              );
            })}
            <div className="group relative">
              <button
                type="button"
                className="flex items-center gap-1 rounded-full px-3.5 py-2 text-sm font-medium text-ink-soft transition-colors hover:text-pine-700"
                aria-haspopup="true"
              >
                Categories
              </button>
              <div className="invisible absolute left-0 top-full w-72 translate-y-1 rounded-2xl border border-line bg-surface p-2 opacity-0 shadow-lift transition-all duration-200 group-hover:visible group-hover:translate-y-0 group-hover:opacity-100 group-focus-within:visible group-focus-within:opacity-100">
                {cats === null ? (
                  <ul className="space-y-2 p-2">
                    {[0, 1, 2, 3].map((i) => (
                      <li key={i} className="shimmer h-4 rounded" />
                    ))}
                  </ul>
                ) : cats.length === 0 ? (
                  <p className="p-3 text-xs text-ink-muted">Categories unavailable right now.</p>
                ) : (
                  <ul className="space-y-0.5">
                    {cats.map((cat) => (
                      <li key={cat.slug}>
                        <a
                          href={`/courses?category=${cat.slug}`}
                          className="flex items-center justify-between rounded-xl px-3 py-2 text-sm transition-colors hover:bg-pine-50"
                        >
                          <span>{cat.name}</span>
                          <span className="text-xs text-ink-muted">{cat.courseCount}</span>
                        </a>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          </nav>

          <div className="ml-auto flex items-center gap-1.5">
            <form
              onSubmit={submitSearch}
              className={`hidden items-center md:flex ${searchOpen ? "w-64" : "w-10"} transition-all duration-300`}
            >
              {searchOpen ? (
                <>
                  <div className="flex w-full items-center gap-2 rounded-full border border-line bg-surface px-3 py-2">
                    <Search className="h-4 w-4 text-ink-muted" aria-hidden />
                    <input
                      ref={searchRef}
                      value={term}
                      onChange={(event) => setTerm(event.target.value)}
                      placeholder="Search 15 courses"
                      className="w-full bg-transparent text-sm outline-none placeholder:text-ink-muted/70"
                      aria-label="Search courses"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        setSearchOpen(false);
                        setTerm("");
                      }}
                      className="text-ink-muted transition hover:text-ink"
                      aria-label="Close search"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </>
              ) : (
                <button
                  type="button"
                  onClick={() => setSearchOpen(true)}
                  className="grid h-10 w-10 place-items-center rounded-full border border-line bg-surface text-ink-soft transition hover:border-pine-600 hover:text-pine-700"
                  aria-label="Open search"
                >
                  <Search className="h-4 w-4" aria-hidden />
                </button>
              )}
            </form>

            <Link
              href="/learn"
              className="hidden items-center gap-2 rounded-full border border-line bg-surface px-3.5 py-2 text-sm font-medium text-ink-soft transition hover:border-pine-600 hover:text-pine-700 sm:flex"
            >
              <GraduationCap className="h-4 w-4" aria-hidden />
              My learning
            </Link>

            <button
              type="button"
              onClick={() => setOpen(true)}
              className="relative grid h-10 w-10 place-items-center rounded-full bg-ink text-paper transition hover:bg-pine-700"
              aria-label={`Open cart, ${lines.length} item${lines.length === 1 ? "" : "s"}`}
            >
              <ShoppingBag className="h-4 w-4" aria-hidden />
              {lines.length > 0 ? (
                <span className="animate-pop-in absolute -right-1 -top-1 grid h-5 min-w-5 place-items-center rounded-full bg-amber-brand px-1 text-[10px] font-bold text-white">
                  {lines.length}
                </span>
              ) : null}
            </button>

            <button
              type="button"
              onClick={() => setMenuOpen((open) => !open)}
              className="grid h-10 w-10 place-items-center rounded-full border border-line bg-surface text-ink-soft lg:hidden"
              aria-label="Toggle navigation"
              aria-expanded={menuOpen}
            >
              {menuOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
            </button>
          </div>
        </div>

        {menuOpen ? (
          <div className="animate-pop-in border-t border-line bg-surface px-4 py-4 lg:hidden">
            <form onSubmit={submitSearch} className="mb-3 flex items-center gap-2 rounded-full border border-line px-3 py-2">
              <Search className="h-4 w-4 text-ink-muted" aria-hidden />
              <input
                value={term}
                onChange={(event) => setTerm(event.target.value)}
                placeholder="Search courses"
                className="w-full bg-transparent text-sm outline-none"
                aria-label="Search courses"
              />
            </form>
            <nav className="grid gap-1" aria-label="Mobile">
              {[...NAV, { href: "/checkout", label: "Cart & checkout" }].map((item) => (
                <a
                  key={item.href}
                  href={item.href}
                  className="flex items-center justify-between rounded-xl px-3 py-2.5 text-sm font-medium hover:bg-pine-50"
                >
                  {item.label}
                  <ArrowRight className="h-4 w-4 text-ink-muted" aria-hidden />
                </a>
              ))}
            </nav>
            {cats && cats.length > 0 ? (
              <div className="mt-3 flex flex-wrap gap-1.5 border-t border-line pt-3">
                {cats.map((cat) => (
                  <a
                    key={cat.slug}
                    href={`/courses?category=${cat.slug}`}
                    className="rounded-full border border-line px-3 py-1.5 text-xs text-ink-soft hover:border-pine-600 hover:text-pine-700"
                  >
                    {cat.name}
                  </a>
                ))}
              </div>
            ) : null}
          </div>
        ) : null}
      </div>
    </header>
  );
}

/* ---------------------------------------------------------------- */
/* footer                                                            */
/* ---------------------------------------------------------------- */

export function SiteFooter() {
  const [email, setEmail] = useState("");
  const [state, setState] = useState<"idle" | "loading" | "done" | "error">("idle");
  const [message, setMessage] = useState("");

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setState("loading");
    setMessage("");
    try {
      const res = await fetch("/api/subscribers", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
      });
      const data = (await res.json()) as { ok: boolean; message?: string; error?: string };
      if (!data.ok) {
        setState("error");
        setMessage(data.error ?? "Something went wrong.");
        return;
      }
      setState("done");
      setMessage(data.message ?? "Subscribed.");
      setEmail("");
      pushToast({ tone: "success", title: "Subscribed", message: data.message });
    } catch {
      setState("error");
      setMessage("Network error — please try again.");
    }
  };

  const columns = [
    {
      title: "Catalogue",
      links: [
        { href: "/courses", label: "All courses" },
        { href: "/courses?sort=rating", label: "Top rated" },
        { href: "/courses?maxPrice=12", label: "Under $12" },
        { href: "/courses?category=development", label: "Development" },
        { href: "/courses?category=data-ai", label: "Data & AI" },
      ],
    },
    {
      title: "Learning",
      links: [
        { href: "/learn", label: "My learning" },
        { href: "/order/lookup", label: "Find a receipt" },
        { href: "/instructors", label: "Instructors" },
        { href: "/checkout", label: "Cart & checkout" },
        { href: "/courses?level=beginner", label: "Beginner paths" },
      ],
    },
    {
      title: "Studio",
      links: [
        { href: "/admin", label: "Dashboard" },
        { href: "/admin/courses", label: "Manage courses" },
        { href: "/admin/orders", label: "Orders" },
        { href: "/admin/reviews", label: "Review moderation" },
      ],
    },
  ];

  return (
    <footer className="noise relative mt-24 overflow-hidden bg-ink text-paper">
      <div className="grid-paper pointer-events-none absolute inset-0 opacity-70" />
      <div
        className="pointer-events-none absolute -left-24 top-10 h-72 w-72 rounded-full opacity-25 blur-3xl animate-float-slow"
        style={{ background: "radial-gradient(circle, #17795a 0%, transparent 70%)" }}
      />
      <div className="relative mx-auto max-w-[86rem] px-4 py-16 sm:px-6 lg:px-8">
        <div className="grid gap-12 lg:grid-cols-[1.15fr_2fr]">
          <div>
            <Logo tone="light" />
            <p className="mt-5 max-w-sm text-sm leading-relaxed text-pine-100/80">
              Inkwell is a small school for people who ship. Every course is built by a practitioner, reviewed by
              students, and revised each quarter — no library of half-finished videos.
            </p>
            <form onSubmit={submit} className="mt-7 max-w-sm">
              <label htmlFor="footer-email" className="text-xs font-semibold tracking-[0.16em] uppercase text-pine-200">
                The Tuesday dispatch
              </label>
              <div className="mt-2 flex gap-2">
                <input
                  id="footer-email"
                  type="email"
                  required
                  value={email}
                  onChange={(event) => {
                    setEmail(event.target.value);
                    if (state !== "idle") setState("idle");
                  }}
                  placeholder="you@studio.com"
                  className="w-full rounded-full border border-white/15 bg-white/5 px-4 py-2.5 text-sm text-paper outline-none transition placeholder:text-pine-100/40 focus:border-pine-300"
                />
                <button
                  type="submit"
                  disabled={state === "loading"}
                  className="shrink-0 rounded-full bg-pine-500 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-pine-400 disabled:opacity-60"
                >
                  {state === "loading" ? "..." : "Join"}
                </button>
              </div>
              <p
                className={`mt-2 min-h-4 text-xs ${
                  state === "error" ? "text-[#f0a08c]" : state === "done" ? "text-pine-200" : "text-pine-100/50"
                }`}
                role={state === "error" ? "alert" : undefined}
              >
                {message || "One email a week: new cohorts, free lessons, no spam."}
              </p>
            </form>
          </div>

          <div className="grid gap-8 sm:grid-cols-3">
            {columns.map((column) => (
              <div key={column.title}>
                <p className="text-xs font-semibold tracking-[0.18em] uppercase text-pine-200">{column.title}</p>
                <ul className="mt-4 space-y-2.5">
                  {column.links.map((link) => (
                    <li key={link.href + link.label}>
                      <a
                        href={link.href}
                        className="rule-underline text-sm text-pine-100/75 transition-colors hover:text-paper"
                      >
                        {link.label}
                      </a>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </div>

        <div className="mt-14 flex flex-col gap-4 border-t border-white/10 pt-6 text-xs text-pine-100/60 sm:flex-row sm:items-center sm:justify-between">
          <p className="flex items-center gap-2">
            <ShieldCheck className="h-4 w-4 text-pine-300" aria-hidden />
            30-day refund · lifetime access · certificates on completion
          </p>
          <p>© {new Date().getFullYear()} Inkwell Academy. Photography via Pexels contributors.</p>
        </div>
      </div>
    </footer>
  );
}
