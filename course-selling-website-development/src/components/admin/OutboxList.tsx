"use client";

import { useMemo, useState } from "react";
import { CheckCircle2, Loader2, Mail, MailWarning, RotateCcw, Search } from "lucide-react";
import { pushToast } from "@/components/CartProvider";
import { EmptyState, Pill } from "@/components/ui";
import { formatRelativeDate } from "@/lib/format";

export type OutboxItem = {
  id: number;
  toEmail: string;
  subject: string;
  body: string;
  kind: string;
  channel: string;
  status: string;
  error: string | null;
  createdAt: string;
};

export function OutboxList({ items, providerConfigured }: { items: OutboxItem[]; providerConfigured: boolean }) {
  const [rows, setRows] = useState(items);
  const [term, setTerm] = useState("");
  const [filter, setFilter] = useState<"all" | "sent" | "queued" | "failed">("all");
  const [busyId, setBusyId] = useState<number | null>(null);
  const [openId, setOpenId] = useState<number | null>(null);

  const filtered = useMemo(() => {
    const query = term.trim().toLowerCase();
    return rows.filter((row) => {
      if (filter !== "all" && row.status !== filter) return false;
      if (!query) return true;
      return [row.toEmail, row.subject, row.body, row.kind].join(" ").toLowerCase().includes(query);
    });
  }, [rows, term, filter]);

  const resend = async (row: OutboxItem) => {
    setBusyId(row.id);
    try {
      const res = await fetch(`/api/notifications/${row.id}/resend`, { method: "POST" });
      const data = (await res.json()) as { ok: boolean; error?: string };
      if (!data.ok) {
        setRows((prev) => prev.map((item) => (item.id === row.id ? { ...item, status: "failed", error: data.error ?? null } : item)));
        pushToast({ tone: "error", title: "Not delivered", message: data.error });
        return;
      }
      setRows((prev) =>
        prev.map((item) => (item.id === row.id ? { ...item, status: "sent", channel: "resend", error: null } : item)),
      );
      pushToast({ tone: "success", title: "Email sent", message: row.subject });
    } catch {
      pushToast({ tone: "error", title: "Network error while resending" });
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="rounded-2xl border border-line bg-surface">
      <div className="flex flex-wrap items-center gap-3 border-b border-line p-4">
        <div className="flex flex-1 items-center gap-2 rounded-xl border border-line bg-paper/50 px-3 py-2 sm:max-w-xs">
          <Search className="h-4 w-4 shrink-0 text-ink-muted" aria-hidden />
          <input
            value={term}
            onChange={(event) => setTerm(event.target.value)}
            placeholder="Search subject, body or recipient"
            className="w-full bg-transparent text-sm outline-none placeholder:text-ink-muted/70"
            aria-label="Search notifications"
          />
        </div>
        <div className="flex rounded-full border border-line p-0.5">
          {(["all", "sent", "queued", "failed"] as const).map((option) => (
            <button
              key={option}
              type="button"
              onClick={() => setFilter(option)}
              className={`rounded-full px-3 py-1.5 text-xs font-semibold capitalize transition ${
                filter === option ? "bg-ink text-paper" : "text-ink-muted hover:text-ink"
              }`}
              aria-pressed={filter === option}
            >
              {option}
            </button>
          ))}
        </div>
        {!providerConfigured ? (
          <Pill tone="amber">
            <MailWarning className="h-3 w-3" aria-hidden />
            No mail provider — messages stay queued
          </Pill>
        ) : (
          <Pill tone="pine">
            <Mail className="h-3 w-3" aria-hidden />
            Sending via Resend
          </Pill>
        )}
      </div>

      {filtered.length === 0 ? (
        <div className="p-6">
          <EmptyState
            icon={<Mail className="h-5 w-5" aria-hidden />}
            title="Nothing in the outbox"
            message="Every receipt, admin sale alert and sign-in notice lands here. Complete a checkout to see the pair of emails it produces."
            action={
              <button
                type="button"
                onClick={() => {
                  setTerm("");
                  setFilter("all");
                }}
                className="rounded-full bg-ink px-4 py-2 text-sm font-semibold text-paper transition hover:bg-pine-700"
              >
                Reset filters
              </button>
            }
          />
        </div>
      ) : (
        <ul className="divide-y divide-line">
          {filtered.map((row) => (
            <li key={row.id} className="p-4 transition-colors hover:bg-paper/40">
              <div className="flex flex-wrap items-start gap-3">
                <span
                  className={`mt-0.5 grid h-8 w-8 shrink-0 place-items-center rounded-lg ${
                    row.status === "sent"
                      ? "bg-pine-50 text-pine-700"
                      : row.status === "failed"
                        ? "bg-[#fbeeea] text-clay"
                        : "bg-[#fdf4e6] text-amber-brand"
                  }`}
                >
                  {row.status === "sent" ? (
                    <CheckCircle2 className="h-4 w-4" aria-hidden />
                  ) : row.status === "failed" ? (
                    <MailWarning className="h-4 w-4" aria-hidden />
                  ) : (
                    <Mail className="h-4 w-4" aria-hidden />
                  )}
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setOpenId(openId === row.id ? null : row.id)}
                      className="truncate text-sm font-semibold hover:text-pine-700"
                      aria-expanded={openId === row.id}
                    >
                      {row.subject}
                    </button>
                    <Pill tone="neutral">{row.kind}</Pill>
                    <Pill tone={row.status === "sent" ? "pine" : row.status === "failed" ? "clay" : "amber"}>
                      {row.status}
                    </Pill>
                    <span className="ml-auto text-[11px] text-ink-muted">{formatRelativeDate(row.createdAt)}</span>
                  </div>
                  <p className="mt-1 text-xs text-ink-muted">
                    to <span className="font-mono">{row.toEmail}</span> · channel {row.channel}
                  </p>
                  {row.error ? <p className="mt-1 text-[11px] text-clay">{row.error}</p> : null}
                  {openId === row.id ? (
                    <pre className="mt-3 max-h-64 overflow-auto whitespace-pre-wrap rounded-xl border border-line bg-paper/60 p-3 font-mono text-[11px] leading-relaxed text-ink-soft">
                      {row.body}
                    </pre>
                  ) : null}
                </div>
                <button
                  type="button"
                  onClick={() => resend(row)}
                  disabled={busyId === row.id}
                  className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-line px-3 py-1.5 text-xs font-semibold text-ink-soft transition hover:border-pine-600 hover:text-pine-700 disabled:opacity-60"
                >
                  {busyId === row.id ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden />
                  ) : (
                    <RotateCcw className="h-3.5 w-3.5" aria-hidden />
                  )}
                  {row.status === "sent" ? "Send again" : "Deliver now"}
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
