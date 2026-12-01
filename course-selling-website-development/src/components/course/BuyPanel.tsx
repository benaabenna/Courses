"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  BadgeCheck,
  Check,
  Gift,
  Globe2,
  Link2,
  PlayCircle,
  Plus,
  RefreshCcw,
  ShieldCheck,
} from "lucide-react";
import { useCart, pushToast } from "@/components/CartProvider";
import { Thumb } from "@/components/ui";
import { initials } from "@/lib/format";
import type { CourseCardData } from "@/components/CourseCard";

export function BuyPanel({
  course,
  includes,
  language,
  lastUpdated,
  previewLessonId,
  enrolled,
}: {
  course: CourseCardData;
  includes: string[];
  language: string;
  lastUpdated: string;
  previewLessonId: number | null;
  enrolled: boolean;
}) {
  const { add, has, setOpen } = useCart();
  const router = useRouter();
  const [copied, setCopied] = useState(false);
  const inCart = has(course.id);

  const discount =
    course.listPriceCents && course.listPriceCents > course.priceCents
      ? Math.round(((course.listPriceCents - course.priceCents) / course.listPriceCents) * 100)
      : 0;

  const addToCart = () => {
    add({
      courseId: course.id,
      slug: course.slug,
      title: course.title,
      instructor: course.instructorName,
      priceCents: course.priceCents,
      listPriceCents: course.listPriceCents,
      thumbnailUrl: course.thumbnailUrl,
    });
  };

  const buyNow = () => {
    if (!inCart) addToCart();
    setOpen(false);
    router.push("/checkout");
  };

  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(`${window.location.origin}/courses/${course.slug}`);
      setCopied(true);
      pushToast({ tone: "info", title: "Link copied", message: "Share it with whoever needs this course." });
      window.setTimeout(() => setCopied(false), 2200);
    } catch {
      pushToast({ tone: "error", title: "Could not copy the link", message: "Your browser blocked clipboard access." });
    }
  };

  return (
    <div className="lg:sticky lg:top-28">
      <div className="overflow-hidden rounded-2xl border border-line bg-surface shadow-card">
        <div className="relative">
          <Thumb
            src={course.thumbnailUrl}
            alt={course.title}
            monogram={initials(course.title)}
            className="aspect-[16/9] w-full"
          />
          <span className="absolute inset-0 bg-gradient-to-t from-ink/70 to-transparent" />
          {previewLessonId ? (
            <a
              href={`/learn/${course.slug}?lesson=${previewLessonId}`}
              className="absolute inset-0 grid place-items-center"
              aria-label="Watch a free preview lesson"
            >
              <span className="group flex items-center gap-2 rounded-full bg-paper/95 px-4 py-2.5 text-sm font-semibold text-ink shadow-lift transition group-hover:bg-pine-600 group-hover:text-paper">
                <PlayCircle className="h-4 w-4" aria-hidden />
                Preview first lesson
              </span>
            </a>
          ) : null}
          {discount > 0 ? (
            <span className="absolute left-3 top-3 rounded-full bg-clay px-2.5 py-1 text-[11px] font-bold tracking-wide text-white uppercase">
              {discount}% off this week
            </span>
          ) : null}
        </div>

        <div className="p-5">
          {enrolled ? (
            <div className="rounded-xl border border-pine-600/30 bg-pine-50 p-3 text-sm text-pine-800">
              <p className="flex items-center gap-2 font-semibold">
                <BadgeCheck className="h-4 w-4" aria-hidden />
                You are enrolled
              </p>
              <a href={`/learn/${course.slug}`} className="mt-1 block underline decoration-dotted">
                Continue in My learning →
              </a>
            </div>
          ) : (
            <>
              <div className="flex items-end gap-3">
                <span className="font-display text-4xl leading-none">${(course.priceCents / 100).toFixed(0)}</span>
                {course.listPriceCents ? (
                  <span className="pb-1 text-sm text-ink-muted line-through">
                    ${(course.listPriceCents / 100).toFixed(0)}
                  </span>
                ) : null}
                {discount > 0 ? (
                  <span className="mb-1 ml-auto rounded-full bg-[#fbeeea] px-2 py-0.5 text-xs font-bold text-clay">
                    Save ${(((course.listPriceCents ?? 0) - course.priceCents) / 100).toFixed(0)}
                  </span>
                ) : null}
              </div>

              <div className="mt-4 space-y-2">
                <button
                  type="button"
                  onClick={buyNow}
                  className="w-full rounded-full bg-ink px-5 py-3 text-sm font-semibold text-paper transition hover:bg-pine-700"
                >
                  Buy now — instant access
                </button>
                <button
                  type="button"
                  onClick={inCart ? () => setOpen(true) : addToCart}
                  className={`flex w-full items-center justify-center gap-2 rounded-full border px-5 py-3 text-sm font-semibold transition active:scale-[0.98] ${
                    inCart
                      ? "border-pine-600 bg-pine-50 text-pine-800 hover:bg-pine-100"
                      : "border-line text-ink hover:border-ink"
                  }`}
                >
                  {inCart ? <Check className="h-4 w-4" aria-hidden /> : <Plus className="h-4 w-4" aria-hidden />}
                  {inCart ? "In your cart — review" : "Add to cart"}
                </button>
              </div>

              <div className="mt-3 flex gap-2">
                <button
                  type="button"
                  onClick={copyLink}
                  className="flex flex-1 items-center justify-center gap-1.5 rounded-full border border-line px-3 py-2 text-xs font-medium text-ink-soft transition hover:border-ink"
                >
                  <Link2 className="h-3.5 w-3.5" aria-hidden />
                  {copied ? "Copied" : "Copy link"}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (!inCart) addToCart();
                    setOpen(false);
                    router.push("/checkout");
                  }}
                  className="flex flex-1 items-center justify-center gap-1.5 rounded-full border border-line px-3 py-2 text-xs font-medium text-ink-soft transition hover:border-ink"
                >
                  <Gift className="h-3.5 w-3.5" aria-hidden />
                  Buy as a gift
                </button>
              </div>

              <p className="mt-3 flex items-center justify-center gap-1.5 text-[11px] text-ink-muted">
                <RefreshCcw className="h-3 w-3" aria-hidden />
                30-day refund · no questions asked
              </p>
            </>
          )}

          <div className="mt-5 border-t border-line pt-4">
            <p className="text-[11px] font-semibold tracking-[0.18em] text-ink-muted uppercase">This course includes</p>
            <ul className="mt-3 space-y-2 text-[13px] text-ink-soft">
              {includes.map((item) => (
                <li key={item} className="flex items-start gap-2">
                  <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-pine-600" aria-hidden />
                  {item}
                </li>
              ))}
              <li className="flex items-start gap-2">
                <Globe2 className="mt-0.5 h-4 w-4 shrink-0 text-pine-600" aria-hidden />
                Subtitles in {language} · updated {lastUpdated}
              </li>
            </ul>
          </div>
        </div>
      </div>

      <p className="mt-3 px-2 text-center text-[11px] leading-relaxed text-ink-muted">
        Checkout is a demo: card details are validated but never charged, and no payment data is stored.
      </p>
    </div>
  );
}
