"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, KeyRound, Loader2, Lock, Mail, ShieldCheck } from "lucide-react";
import { pushToast } from "@/components/CartProvider";
import { ErrorNote } from "@/components/ui";

export function AdminLogin({
  adminEmail,
  adminPassword,
}: {
  adminEmail: string;
  adminPassword: string;
}) {
  // Only ever reveal the credential while it is still the shipped default.
  // Once ADMIN_PASSWORD is set to anything else the hint disappears entirely.
  const usingDefault = adminPassword === "inkwell-admin";
  const router = useRouter();
  const [email, setEmail] = useState(adminEmail);
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setError("");
    setBusy(true);
    try {
      const res = await fetch("/api/auth/admin", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });
      const data = (await res.json()) as { ok: boolean; error?: string };
      if (!data.ok) {
        setError(data.error ?? "Login failed.");
        setBusy(false);
        return;
      }
      pushToast({ tone: "success", title: "Studio unlocked", message: email });
      router.refresh();
    } catch {
      setError("Network error — please try again.");
      setBusy(false);
    }
  };

  return (
    <section className="noise relative overflow-hidden bg-ink px-4 py-24 text-paper">
      <div className="grid-paper pointer-events-none absolute inset-0 opacity-60" />
      <div
        className="animate-float-slow pointer-events-none absolute -right-24 top-0 h-80 w-80 rounded-full opacity-40 blur-3xl"
        style={{ background: "radial-gradient(circle, #17795a 0%, transparent 70%)" }}
      />
      <div className="relative mx-auto max-w-md">
        <span className="grid h-12 w-12 place-items-center rounded-2xl border border-white/15 bg-white/5">
          <KeyRound className="h-5 w-5 text-pine-300" aria-hidden />
        </span>
        <h1 className="mt-6 font-display text-[clamp(1.9rem,4vw,2.6rem)] leading-tight">The studio is locked</h1>
        <p className="mt-3 text-sm leading-relaxed text-pine-100/75">
          This is the owner area: revenue analytics, PayPal order status, course publishing, refunds, review
          moderation and the notification outbox. Sign in with the store admin account.
        </p>

        <form onSubmit={submit} className="mt-7 space-y-4 rounded-2xl border border-white/12 bg-white/[0.05] p-5">
          <label htmlFor="admin-email" className="block text-xs font-semibold tracking-wide text-pine-200 uppercase">
            Admin email
            <span className="mt-2 flex items-center gap-2 rounded-xl border border-white/15 bg-ink px-3 py-2.5">
              <Mail className="h-4 w-4 shrink-0 text-pine-200" aria-hidden />
              <input
                id="admin-email"
                type="email"
                value={email}
                onChange={(event) => {
                  setEmail(event.target.value);
                  if (error) setError("");
                }}
                autoComplete="username"
                className="w-full bg-transparent text-sm text-paper outline-none placeholder:text-pine-100/35"
                placeholder="you@gmail.com"
              />
            </span>
          </label>

          <label htmlFor="admin-password" className="block text-xs font-semibold tracking-wide text-pine-200 uppercase">
            Password
            <span className="mt-2 flex items-center gap-2 rounded-xl border border-white/15 bg-ink px-3 py-2.5">
              <Lock className="h-4 w-4 shrink-0 text-pine-200" aria-hidden />
              <input
                id="admin-password"
                type="password"
                value={password}
                onChange={(event) => {
                  setPassword(event.target.value);
                  if (error) setError("");
                }}
                placeholder="••••••••"
                autoComplete="current-password"
                className="w-full bg-transparent text-sm text-paper outline-none placeholder:text-pine-100/35"
              />
            </span>
          </label>

          {error ? <ErrorNote>{error}</ErrorNote> : null}

          <button
            type="submit"
            disabled={busy}
            className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-pine-500 px-4 py-3 text-sm font-semibold text-white transition hover:bg-pine-400 disabled:opacity-60"
          >
            {busy ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : <ArrowRight className="h-4 w-4" aria-hidden />}
            Unlock the studio
          </button>

          {usingDefault ? (
            <p className="flex items-start gap-2 rounded-xl border border-dashed border-amber-brand/40 bg-amber-brand/10 px-3 py-2 text-[11px] leading-relaxed text-pine-100/85">
              <ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-brand" aria-hidden />
              <span>
                Demo credentials — <span className="font-mono">{adminEmail}</span> /{" "}
                <span className="font-mono">{adminPassword}</span>
                <br />
                Sign-in is rate limited to 5 attempts per 10 minutes. Set{" "}
                <span className="font-mono">ADMIN_PASSWORD</span> and <span className="font-mono">SESSION_SECRET</span>{" "}
                before going live and this hint disappears.
              </span>
            </p>
          ) : (
            <p className="flex items-start gap-2 rounded-xl border border-dashed border-pine-300/30 bg-pine-500/10 px-3 py-2 text-[11px] leading-relaxed text-pine-100/85">
              <ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0 text-pine-300" aria-hidden />
              <span>
                Signing in as <span className="font-mono">{adminEmail}</span>. Attempts are rate limited and every
                successful sign-in is recorded in the studio outbox.
              </span>
            </p>
          )}
        </form>
      </div>
    </section>
  );
}
