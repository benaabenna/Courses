"use client";

import { useMemo, useState, type FormEvent } from "react";
import { BadgeCheck, MessageSquareQuote, PenLine, ThumbsUp } from "lucide-react";
import { pushToast } from "@/components/CartProvider";
import { EmptyState, ErrorNote, StarInput, Stars } from "@/components/ui";
import { formatRelativeDate, initials } from "@/lib/format";

export type ReviewData = {
  id: number;
  authorName: string;
  email: string;
  rating: number;
  title: string;
  body: string;
  helpful: number;
  verified: boolean;
  createdAt: string;
};

export function Reviews({
  courseId,
  reviews,
  distribution,
  avg,
  learnerEmail,
}: {
  courseId: number;
  reviews: ReviewData[];
  distribution: { star: number; count: number }[];
  avg: number;
  learnerEmail: string | null;
}) {
  const [items, setItems] = useState<ReviewData[]>(reviews);
  const [filter, setFilter] = useState<number | null>(null);
  const [sort, setSort] = useState<"recent" | "helpful" | "high" | "low">("recent");
  const [writing, setWriting] = useState(false);
  const [rating, setRating] = useState(5);
  const [name, setName] = useState("");
  const [email, setEmail] = useState(learnerEmail ?? "");
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [errors, setErrors] = useState<string[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [voted, setVoted] = useState<number[]>([]);

  const total = distribution.reduce((sum, row) => sum + row.count, 0);

  const visible = useMemo(() => {
    let list = filter ? items.filter((item) => item.rating === filter) : [...items];
    const sorters: Record<string, (a: ReviewData, b: ReviewData) => number> = {
      recent: (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
      helpful: (a, b) => b.helpful - a.helpful,
      high: (a, b) => b.rating - a.rating,
      low: (a, b) => a.rating - b.rating,
    };
    return list.sort(sorters[sort]);
  }, [items, filter, sort]);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setErrors([]);
    setSubmitting(true);
    try {
      const res = await fetch("/api/reviews", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ courseId, authorName: name, email, rating, title, body }),
      });
      const data = (await res.json()) as { ok: boolean; errors?: string[]; review?: Record<string, unknown> };
      if (!data.ok) {
        setErrors(data.errors ?? ["Could not save your review."]);
        setSubmitting(false);
        return;
      }
      setItems((prev) => [
        {
          id: Number(data.review?.id ?? Date.now()),
          authorName: name.trim(),
          email: email.trim().toLowerCase(),
          rating,
          title: title.trim(),
          body: body.trim(),
          helpful: 0,
          verified: Boolean(data.review?.verified ?? false),
          createdAt: new Date().toISOString(),
        },
        ...prev,
      ]);
      setWriting(false);
      setTitle("");
      setBody("");
      setName("");
      setFilter(null);
      pushToast({ tone: "success", title: "Review published", message: "Thanks — it is live on the course page." });
    } catch {
      setErrors(["Network error while saving your review."]);
    } finally {
      setSubmitting(false);
    }
  };

  const vote = async (reviewId: number) => {
    if (voted.includes(reviewId)) return;
    setVoted((prev) => [...prev, reviewId]);
    setItems((prev) => prev.map((item) => (item.id === reviewId ? { ...item, helpful: item.helpful + 1 } : item)));
    try {
      await fetch(`/api/reviews/${reviewId}`, { method: "POST" });
    } catch {
      setItems((prev) => prev.map((item) => (item.id === reviewId ? { ...item, helpful: Math.max(0, item.helpful - 1) } : item)));
      setVoted((prev) => prev.filter((id) => id !== reviewId));
      pushToast({ tone: "error", title: "Could not record that vote" });
    }
  };

  return (
    <div className="grid gap-8 lg:grid-cols-[19rem_1fr]">
      <aside className="lg:sticky lg:top-28 lg:self-start">
        <div className="rounded-2xl border border-line bg-surface p-5">
          <div className="flex items-end gap-3">
            <span className="font-display text-5xl leading-none">{(avg / 10).toFixed(1)}</span>
            <div className="pb-1">
              <Stars value={avg} className="scale-125 origin-left" />
              <p className="mt-2 text-xs text-ink-muted">
                {total} review{total === 1 ? "" : "s"}
              </p>
            </div>
          </div>

          <ul className="mt-5 space-y-1.5">
            {distribution.map((row) => {
              const pct = total ? Math.round((row.count / total) * 100) : 0;
              const active = filter === row.star;
              return (
                <li key={row.star}>
                  <button
                    type="button"
                    onClick={() => setFilter(active ? null : row.star)}
                    className={`flex w-full items-center gap-2 rounded-lg px-1.5 py-1 text-xs transition ${
                      active ? "bg-pine-50 text-pine-800" : "hover:bg-paper"
                    }`}
                    aria-pressed={active}
                  >
                    <span className="w-8 shrink-0 text-left">{row.star}★</span>
                    <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-line">
                      <span
                        className="block h-full rounded-full bg-amber-brand transition-[width] duration-700"
                        style={{ width: `${pct}%` }}
                      />
                    </span>
                    <span className="w-8 shrink-0 text-right text-ink-muted">{row.count}</span>
                  </button>
                </li>
              );
            })}
          </ul>

          <button
            type="button"
            onClick={() => setWriting((open) => !open)}
            className="mt-5 inline-flex w-full items-center justify-center gap-2 rounded-full bg-ink px-4 py-2.5 text-sm font-semibold text-paper transition hover:bg-pine-700"
          >
            <PenLine className="h-4 w-4" aria-hidden />
            {writing ? "Close the form" : "Write a review"}
          </button>
          {filter ? (
            <button
              type="button"
              onClick={() => setFilter(null)}
              className="mt-2 w-full text-center text-xs text-ink-muted underline decoration-dotted hover:text-ink"
            >
              Clear {filter}-star filter
            </button>
          ) : null}
        </div>
      </aside>

      <div>
        {writing ? (
          <form onSubmit={submit} className="animate-pop-in mb-8 rounded-2xl border border-pine-600/25 bg-pine-50/60 p-5">
            <div className="flex items-center gap-2">
              <MessageSquareQuote className="h-4 w-4 text-pine-700" aria-hidden />
              <h3 className="font-display text-lg">Share what changed for you</h3>
            </div>
            <p className="mt-1 text-xs text-ink-muted">
              Reviews are public and tied to the email you enrolled with. Verified purchases get a badge.
            </p>

            <div className="mt-4">
              <StarInput value={rating} onChange={setRating} />
            </div>

            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              <label className="block text-xs font-semibold text-ink-soft">
                Display name
                <input
                  value={name}
                  onChange={(event) => setName(event.target.value)}
                  placeholder="Jordan Ellis"
                  className="mt-1 w-full rounded-xl border border-line bg-surface px-3 py-2.5 text-sm font-normal outline-none transition focus:border-pine-600"
                />
              </label>
              <label className="block text-xs font-semibold text-ink-soft">
                Enrolment email
                <input
                  type="email"
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  placeholder="you@studio.com"
                  className="mt-1 w-full rounded-xl border border-line bg-surface px-3 py-2.5 text-sm font-normal outline-none transition focus:border-pine-600"
                />
              </label>
            </div>

            <label className="mt-3 block text-xs font-semibold text-ink-soft">
              Headline
              <input
                value={title}
                onChange={(event) => setTitle(event.target.value)}
                placeholder="Worth it for the evals module alone"
                className="mt-1 w-full rounded-xl border border-line bg-surface px-3 py-2.5 text-sm font-normal outline-none transition focus:border-pine-600"
              />
            </label>

            <label className="mt-3 block text-xs font-semibold text-ink-soft">
              Your review
              <textarea
                value={body}
                onChange={(event) => setBody(event.target.value)}
                rows={4}
                placeholder="What were you doing before, what did the course change, and who should take it?"
                className="mt-1 w-full resize-y rounded-xl border border-line bg-surface px-3 py-2.5 text-sm font-normal outline-none transition focus:border-pine-600"
              />
              <span className="mt-1 block text-[11px] font-normal text-ink-muted">{body.trim().length}/25 characters minimum</span>
            </label>

            {errors.length > 0 ? (
              <div className="mt-3 space-y-1.5">
                {errors.map((error) => (
                  <ErrorNote key={error}>{error}</ErrorNote>
                ))}
              </div>
            ) : null}

            <div className="mt-4 flex items-center gap-3">
              <button
                type="submit"
                disabled={submitting}
                className="rounded-full bg-pine-600 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-pine-700 disabled:opacity-60"
              >
                {submitting ? "Publishing..." : "Publish review"}
              </button>
              <button
                type="button"
                onClick={() => setWriting(false)}
                className="text-sm text-ink-muted underline decoration-dotted hover:text-ink"
              >
                Cancel
              </button>
            </div>
          </form>
        ) : null}

        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <p className="text-sm text-ink-muted">
            Showing <strong className="text-ink">{visible.length}</strong> of {items.length} reviews
            {filter ? ` at ${filter} stars` : ""}
          </p>
          <label className="flex items-center gap-2 text-xs text-ink-muted">
            Sort
            <select
              value={sort}
              onChange={(event) => setSort(event.target.value as typeof sort)}
              className="rounded-lg border border-line bg-surface px-2.5 py-1.5 text-xs text-ink outline-none focus:border-pine-600"
            >
              <option value="recent">Most recent</option>
              <option value="helpful">Most helpful</option>
              <option value="high">Highest rated</option>
              <option value="low">Lowest rated</option>
            </select>
          </label>
        </div>

        {visible.length === 0 ? (
          <EmptyState
            icon={<MessageSquareQuote className="h-5 w-5" aria-hidden />}
            title={filter ? `No ${filter}-star reviews yet` : "No reviews yet"}
            message={
              filter
                ? "Try another rating filter, or be the first to leave one at this level."
                : "Be the first to tell the next cohort what this course is really like."
            }
            action={
              <>
                {filter ? (
                  <button
                    type="button"
                    onClick={() => setFilter(null)}
                    className="rounded-full border border-line px-4 py-2 text-sm transition hover:border-ink"
                  >
                    Show all reviews
                  </button>
                ) : null}
                <button
                  type="button"
                  onClick={() => setWriting(true)}
                  className="rounded-full bg-ink px-4 py-2 text-sm font-semibold text-paper transition hover:bg-pine-700"
                >
                  Write a review
                </button>
              </>
            }
          />
        ) : (
          <ul className="space-y-4">
            {visible.map((review) => (
              <li key={review.id} className="rounded-2xl border border-line bg-surface p-5">
                <div className="flex items-start gap-3">
                  <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-pine-800 font-display text-sm text-pine-100">
                    {initials(review.authorName)}
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="text-sm font-semibold">{review.authorName}</p>
                      {review.verified ? (
                        <span className="inline-flex items-center gap-1 rounded-full border border-pine-600/25 bg-pine-50 px-2 py-0.5 text-[10px] font-semibold tracking-wide text-pine-800 uppercase">
                          <BadgeCheck className="h-3 w-3" aria-hidden />
                          Verified learner
                        </span>
                      ) : null}
                      <span className="ml-auto text-xs text-ink-muted">{formatRelativeDate(review.createdAt)}</span>
                    </div>
                    <div className="mt-1 flex items-center gap-2">
                      <Stars value={review.rating * 10} />
                      <span className="text-xs text-ink-muted">{review.rating}.0</span>
                    </div>
                    <h4 className="mt-2.5 font-display text-[1.05rem]">{review.title}</h4>
                    <p className="mt-1.5 text-sm leading-relaxed text-ink-soft">{review.body}</p>
                    <button
                      type="button"
                      onClick={() => vote(review.id)}
                      disabled={voted.includes(review.id)}
                      className={`mt-3 inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium transition ${
                        voted.includes(review.id)
                          ? "border-pine-600/30 bg-pine-50 text-pine-800"
                          : "border-line text-ink-muted hover:border-ink hover:text-ink"
                      }`}
                    >
                      <ThumbsUp className="h-3.5 w-3.5" aria-hidden />
                      Helpful · {review.helpful}
                    </button>
                  </div>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
