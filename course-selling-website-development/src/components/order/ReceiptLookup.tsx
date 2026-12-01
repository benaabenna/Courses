"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, Loader2, Search } from "lucide-react";
import { ErrorNote } from "@/components/ui";

export function ReceiptLookup() {
  const router = useRouter();
  const [code, setCode] = useState("");
  const [email, setEmail] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setError("");

    const trimmedCode = code.trim().toUpperCase();
    if (!/^INK-[A-Z0-9]{4}-[A-Z0-9]{4}$/.test(trimmedCode)) {
      setError("Order codes look like INK-4KD9-2PMX.");
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email.trim())) {
      setError("Enter the email you used at checkout.");
      return;
    }

    setBusy(true);
    try {
      const res = await fetch("/api/orders/lookup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code: trimmedCode, email: email.trim() }),
      });
      const data = (await res.json()) as { ok: boolean; error?: string; orderCode?: string };
      if (!data.ok || !data.orderCode) {
        setError(data.error ?? "No order matched that code and email.");
        return;
      }
      router.push(`/order/${data.orderCode}`);
    } catch {
      setError("Network error — please try again.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <form onSubmit={submit} className="rounded-2xl border border-line bg-surface p-6">
      <div className="grid gap-4 sm:grid-cols-2">
        <label htmlFor="lookup-code" className="block text-xs font-semibold text-ink-soft">
          Order code
          <input
            id="lookup-code"
            value={code}
            maxLength={13}
            onChange={(event) => {
              setCode(event.target.value.toUpperCase());
              if (error) setError("");
            }}
            placeholder="INK-4KD9-2PMX"
            className="mt-1 w-full rounded-xl border border-line bg-paper/40 px-3 py-2.5 font-mono text-sm font-normal uppercase outline-none transition focus:border-pine-600 focus:bg-surface"
          />
        </label>
        <label htmlFor="lookup-email" className="block text-xs font-semibold text-ink-soft">
          Checkout email
          <input
            id="lookup-email"
            type="email"
            value={email}
            maxLength={254}
            autoComplete="email"
            onChange={(event) => {
              setEmail(event.target.value);
              if (error) setError("");
            }}
            placeholder="you@studio.com"
            className="mt-1 w-full rounded-xl border border-line bg-paper/40 px-3 py-2.5 text-sm font-normal outline-none transition focus:border-pine-600 focus:bg-surface"
          />
        </label>
      </div>

      {error ? (
        <div className="mt-4">
          <ErrorNote>{error}</ErrorNote>
        </div>
      ) : null}

      <button
        type="submit"
        disabled={busy}
        className="mt-5 inline-flex items-center gap-2 rounded-full bg-pine-600 px-5 py-3 text-sm font-semibold text-white transition hover:bg-pine-700 disabled:opacity-60"
      >
        {busy ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : <Search className="h-4 w-4" aria-hidden />}
        Find my order
        {!busy ? <ArrowRight className="h-4 w-4" aria-hidden /> : null}
      </button>
    </form>
  );
}
