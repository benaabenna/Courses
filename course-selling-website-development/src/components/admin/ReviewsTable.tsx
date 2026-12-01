"use client";

import { useMemo, useState } from "react";
import { Loader2, MessageSquareQuote, Star, ThumbsUp, Trash2 } from "lucide-react";
import { pushToast } from "@/components/CartProvider";
import { EmptyState, Pill, Stars } from "@/components/ui";
import { formatRelativeDate } from "@/lib/format";

export type AdminReview = {
  id: number;
  authorName: string;
  email: string;
  rating: number;
  title: string;
  body: string;
  helpful: number;
  createdAt: string;
  courseTitle: string;
  courseSlug: string;
};

export function ReviewsTable({ reviews }: { reviews: AdminReview[] }) {
  const [rows, setRows] = useState(reviews);
  const [minRating, setMinRating] = useState(0);
  const [confirmId, setConfirmId] = useState<number | null>(null);
  const [busyId, setBusyId] = useState<number | null>(null);

  const filtered = useMemo(
    () => (minRating ? rows.filter((review) => review.rating <= minRating) : rows),
    [rows, minRating],
  );

  const average = rows.length ? rows.reduce((sum, review) => sum + review.rating, 0) / rows.length : 0;

  const remove = async (review: AdminReview) => {
    setBusyId(review.id);
    try {
      const res = await fetch(`/api/reviews/${review.id}`, { method: "DELETE" });
      const data = (await res.json()) as { ok: boolean; error?: string };
      if (!data.ok) throw new Error(data.error ?? "Delete failed");
      setRows((prev) => prev.filter((item) => item.id !== review.id));
      setConfirmId(null);
      pushToast({ tone: "info", title: "Review removed", message: `${review.courseTitle} rating recalculated.` });
    } catch (error) {
      pushToast({
        tone: "error",
        title: "Could not remove the review",
        message: error instanceof Error ? error.message : "Please try again.",
      });
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="rounded-2xl border border-line bg-surface">
      <div className="flex flex-wrap items-center gap-3 border-b border-line p-4">
        <p className="flex items-center gap-2 font-display text-lg">
          <MessageSquareQuote className="h-4 w-4 text-pine-700" aria-hidden />
          {rows.length} reviews
        </p>
        <Pill tone="amber">
          <Star className="h-3 w-3 fill-current" aria-hidden />
          {average.toFixed(1)} average
        </Pill>
        <div className="ml-auto flex items-center gap-1.5">
          <span className="text-xs text-ink-muted">Flag</span>
          {[0, 3, 2, 1].map((rating) => (
            <button
              key={rating}
              type="button"
              onClick={() => setMinRating(rating)}
              className={`rounded-full border px-3 py-1.5 text-xs font-semibold transition ${
                minRating === rating
                  ? "border-clay bg-[#fbeeea] text-clay"
                  : "border-line text-ink-muted hover:border-ink hover:text-ink"
              }`}
              aria-pressed={minRating === rating}
            >
              {rating === 0 ? "All" : `${rating}★ and below`}
            </button>
          ))}
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="p-6">
          <EmptyState
            icon={<MessageSquareQuote className="h-5 w-5" aria-hidden />}
            title="Nothing to moderate"
            message="No reviews match this filter. Low-rated reviews appear here first so you can reply to the student or brief the instructor."
            action={
              <button
                type="button"
                onClick={() => setMinRating(0)}
                className="rounded-full bg-ink px-4 py-2 text-sm font-semibold text-paper transition hover:bg-pine-700"
              >
                Show all reviews
              </button>
            }
          />
        </div>
      ) : (
        <ul className="divide-y divide-line">
          {filtered.slice(0, 40).map((review) => (
            <li key={review.id} className="p-4 transition-colors hover:bg-paper/40">
              <div className="flex flex-wrap items-start gap-4">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <Stars value={review.rating * 10} />
                    <a
                      href={`/courses/${review.courseSlug}#reviews`}
                      className="truncate text-sm font-semibold hover:text-pine-700"
                    >
                      {review.courseTitle}
                    </a>
                    <span className="text-xs text-ink-muted">· {formatRelativeDate(review.createdAt)}</span>
                    <span className="ml-auto flex items-center gap-1 text-xs text-ink-muted">
                      <ThumbsUp className="h-3.5 w-3.5" aria-hidden />
                      {review.helpful}
                    </span>
                  </div>
                  <p className="mt-2 font-display text-base">{review.title}</p>
                  <p className="mt-1 text-sm leading-relaxed text-ink-soft">{review.body}</p>
                  <p className="mt-2 text-[11px] text-ink-muted">
                    {review.authorName} · {review.email}
                  </p>
                </div>

                <div className="flex shrink-0 flex-col gap-2">
                  {confirmId === review.id ? (
                    <>
                      <button
                        type="button"
                        disabled={busyId === review.id}
                        onClick={() => remove(review)}
                        className="inline-flex items-center gap-1.5 rounded-full bg-clay px-3 py-1.5 text-xs font-semibold text-white transition hover:opacity-90 disabled:opacity-60"
                      >
                        {busyId === review.id ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden />
                        ) : (
                          <Trash2 className="h-3.5 w-3.5" aria-hidden />
                        )}
                        Confirm delete
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmId(null)}
                        className="rounded-full border border-line px-3 py-1.5 text-xs font-semibold text-ink-muted transition hover:border-ink hover:text-ink"
                      >
                        Keep
                      </button>
                    </>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmId(review.id)}
                      className="inline-flex items-center gap-1.5 rounded-full border border-line px-3 py-1.5 text-xs font-semibold text-ink-muted transition hover:border-clay hover:text-clay"
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden />
                      Remove
                    </button>
                  )}
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
