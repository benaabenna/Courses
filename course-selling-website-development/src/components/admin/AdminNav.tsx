"use client";

import { useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { ExternalLink, LayoutDashboard, LogOut, Mail, Package, Receipt, Star } from "lucide-react";
import { pushToast } from "@/components/CartProvider";
import Link from "next/link";

const LINKS = [
  { href: "/admin", label: "Dashboard", icon: LayoutDashboard },
  { href: "/admin/courses", label: "Courses", icon: Package },
  { href: "/admin/orders", label: "Orders", icon: Receipt },
  { href: "/admin/reviews", label: "Reviews", icon: Star },
  { href: "/admin/outbox", label: "Outbox", icon: Mail },
];

export function AdminNav() {
  const pathname = usePathname();
  const router = useRouter();
  const [busy, setBusy] = useState(false);

  const signOut = async () => {
    setBusy(true);
    await fetch("/api/auth/admin", { method: "DELETE" });
    pushToast({ tone: "info", title: "Signed out of the studio" });
    router.push("/");
    router.refresh();
  };

  return (
    <div className="sticky top-[calc(4rem+2.25rem)] z-30 border-b border-line bg-paper/90 backdrop-blur">
      <div className="mx-auto flex max-w-[86rem] flex-wrap items-center gap-1.5 px-4 py-2.5 sm:px-6 lg:px-8">
        <span className="mr-2 hidden font-mono text-[11px] tracking-[0.18em] text-ink-muted uppercase sm:block">
          Studio
        </span>
        {LINKS.map((link) => {
          const active = link.href === "/admin" ? pathname === "/admin" : pathname.startsWith(link.href);
          return (
            <a
              key={link.href}
              href={link.href}
              className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold transition ${
                active ? "bg-ink text-paper" : "text-ink-muted hover:bg-surface hover:text-ink"
              }`}
              aria-current={active ? "page" : undefined}
            >
              <link.icon className="h-3.5 w-3.5" aria-hidden />
              {link.label}
            </a>
          );
        })}
        <div className="ml-auto flex items-center gap-1.5">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 rounded-full border border-line bg-surface px-3 py-1.5 text-xs font-semibold text-ink-soft transition hover:border-pine-600 hover:text-pine-700"
          >
            <ExternalLink className="h-3.5 w-3.5" aria-hidden />
            View site
          </Link>
          <button
            type="button"
            onClick={signOut}
            disabled={busy}
            className="inline-flex items-center gap-1.5 rounded-full border border-line bg-surface px-3 py-1.5 text-xs font-semibold text-ink-soft transition hover:border-clay hover:text-clay disabled:opacity-60"
          >
            <LogOut className="h-3.5 w-3.5" aria-hidden />
            Sign out
          </button>
        </div>
      </div>
    </div>
  );
}
