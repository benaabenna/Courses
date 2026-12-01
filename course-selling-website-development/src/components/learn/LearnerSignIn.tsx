"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, GraduationCap, Loader2, LogOut, Sparkles } from "lucide-react";
import { pushToast } from "@/components/CartProvider";
import { ErrorNote } from "@/components/ui";
import { isEmail } from "@/lib/validation";

export function DemoLearnerButton({ label = "Explore with the demo learner" }: { label?: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);

  return (
    <button
      type="button"
      disabled={busy}
      onClick={async () => {
        setBusy(true);
        await fetch("/api/auth/learner", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ email: "learner@inkwell.dev" }),
        });
        pushToast({ tone: "info", title: "Demo learner loaded", message: "learner@inkwell.dev" });
        router.refresh();
      }}
      className="inline-flex items-center gap-2 rounded-full border border-pine-600/40 bg-pine-50 px-4 py-2 text-sm font-semibold text-pine-800 transition hover:bg-pine-100 disabled:opacity-60"
    >
      {busy ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : <Sparkles className="h-4 w-4" aria-hidden />}
      {label}
    </button>
  );
}

export function LearnerSignIn({
  compact = false,
  currentEmail,
}: {
  compact?: boolean;
  currentEmail?: string | null;
}) {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const submit = async (value: string) => {
    setError("");
    if (!isEmail(value)) {
      setError("Enter the email you used at checkout.");
      return;
    }
    setBusy(true);
    try {
      const res = await fetch("/api/auth/learner", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: value }),
      });
      const data = (await res.json()) as { ok: boolean; error?: string };
      if (!data.ok) {
        setError(data.error ?? "Could not sign you in.");
        setBusy(false);
        return;
      }
      pushToast({ tone: "success", title: "Signed in", message: value.trim().toLowerCase() });
      router.refresh();
    } catch {
      setError("Network error — please try again.");
      setBusy(false);
    }
  };

  const signOut = async () => {
    setBusy(true);
    await fetch("/api/auth/learner", { method: "DELETE" });
    pushToast({ tone: "info", title: "Signed out", message: "Your library is still tied to your email." });
    router.refresh();
  };

  if (currentEmail) {
    return (
      <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-line bg-surface px-4 py-3">
        <span className="grid h-9 w-9 place-items-center rounded-full bg-pine-800 text-paper">
          <GraduationCap className="h-4 w-4" aria-hidden />
        </span>
        <div className="min-w-0">
          <p className="text-sm font-semibold">Signed in as {currentEmail}</p>
          <p className="text-xs text-ink-muted">Progress and certificates are tied to this address.</p>
        </div>
        <button
          type="button"
          onClick={signOut}
          disabled={busy}
          className="ml-auto inline-flex items-center gap-1.5 rounded-full border border-line px-3 py-2 text-xs font-semibold text-ink-soft transition hover:border-clay hover:text-clay disabled:opacity-60"
        >
          <LogOut className="h-3.5 w-3.5" aria-hidden />
          Switch learner
        </button>
      </div>
    );
  }

  return (
    <div className={compact ? "" : "mx-auto max-w-lg"}>
      <form
        onSubmit={(event: FormEvent) => {
          event.preventDefault();
          void submit(email);
        }}
        className="rounded-2xl border border-line bg-surface p-6"
      >
        <h2 className="font-display text-xl">Open your learning library</h2>
        <p className="mt-2 text-sm leading-relaxed text-ink-muted">
          Enter the email you used at checkout. No password — this demo keys your enrolments, progress and
          certificates to your email address.
        </p>

        <label htmlFor="learner-email" className="mt-5 block text-xs font-semibold text-ink-soft">
          Learner email
          <div className="mt-1 flex gap-2">
            <input
              id="learner-email"
              type="email"
              value={email}
              onChange={(event) => {
                setEmail(event.target.value);
                if (error) setError("");
              }}
              placeholder="you@studio.com"
              autoComplete="email"
              className="w-full rounded-xl border border-line bg-paper/40 px-3 py-2.5 text-sm font-normal outline-none transition focus:border-pine-600 focus:bg-surface"
            />
            <button
              type="submit"
              disabled={busy}
              className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-ink px-4 py-2.5 text-sm font-semibold text-paper transition hover:bg-pine-700 disabled:opacity-60"
            >
              {busy ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : null}
              Continue
              {!busy ? <ArrowRight className="h-4 w-4" aria-hidden /> : null}
            </button>
          </div>
        </label>

        {error ? (
          <div className="mt-3">
            <ErrorNote>{error}</ErrorNote>
          </div>
        ) : null}

        <button
          type="button"
          onClick={() => void submit("learner@inkwell.dev")}
          disabled={busy}
          className="mt-4 inline-flex w-full items-center justify-center gap-2 rounded-xl border border-dashed border-pine-600/40 bg-pine-50 px-4 py-2.5 text-sm font-semibold text-pine-800 transition hover:bg-pine-100 disabled:opacity-60"
        >
          <Sparkles className="h-4 w-4" aria-hidden />
          Explore with the demo learner
        </button>
        <p className="mt-2 text-center text-[11px] text-ink-muted">
          The demo account has three enrolments and one course at 62%.
        </p>
      </form>
    </div>
  );
}
