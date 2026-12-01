"use client";

import { useState } from "react";
import { ArrowRight, Check, Clock, PlayCircle, Plus, Star } from "lucide-react";
import { useCart } from "@/components/CartProvider";
import { Pill, Stars, Thumb } from "@/components/ui";
import { formatCompactNumber, formatDuration, initials, levelLabel } from "@/lib/format";

import type { CourseCardData } from "@/lib/course-card";
import Link from "next/link";

export type { CourseCardData };

export function CourseCard({ course, layout = "grid" }: { course: CourseCardData; layout?: "grid" | "row" }) {
  const { add, has } = useCart();
  const [hovered, setHovered] = useState(false);
  const inCart = has(course.id);
  const discount =
    course.listPriceCents && course.listPriceCents > course.priceCents
      ? Math.round(((course.listPriceCents - course.priceCents) / course.listPriceCents) * 100)
      : 0;

  const onAdd = () => {
    if (inCart) return;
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

  if (layout === "row") {
    return (
      <article className="card-lift group flex gap-4 rounded-2xl border border-line bg-surface p-3 sm:p-4">
        <a href={`/courses/${course.slug}`} className="block w-36 shrink-0 sm:w-52">
          <Thumb
            src={course.thumbnailUrl}
            alt={course.title}
            monogram={initials(course.title)}
            className="aspect-[16/10] w-full rounded-xl"
            imgClassName="transition-transform duration-700 group-hover:scale-105"
          />
        </a>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2 text-[11px] text-ink-muted">
            <span className="font-semibold tracking-wide text-pine-700 uppercase">{course.categoryName}</span>
            <span aria-hidden>·</span>
            <span>{levelLabel(course.level)}</span>
            {course.bestseller ? <Pill tone="amber">Bestseller</Pill> : null}
          </div>
          <h3 className="mt-1 font-display text-lg leading-snug">
            <a href={`/courses/${course.slug}`} className="rule-underline">
              {course.title}
            </a>
          </h3>
          <p className="mt-1 line-clamp-2 text-sm text-ink-muted">{course.subtitle}</p>
          <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-ink-muted">
            <span className="flex items-center gap-1.5">
              <Stars value={course.ratingAvg} />
              <strong className="text-ink">{(course.ratingAvg / 10).toFixed(1)}</strong>
              ({course.ratingCount})
            </span>
            <span className="flex items-center gap-1">
              <Clock className="h-3.5 w-3.5" aria-hidden />
              {formatDuration(course.totalMinutes)}
            </span>
            <span className="flex items-center gap-1">
              <PlayCircle className="h-3.5 w-3.5" aria-hidden />
              {course.lessonCount} lessons
            </span>
          </div>
          <div className="mt-3 flex items-end justify-between gap-3">
            <div className="flex items-baseline gap-2">
              <span className="font-display text-xl">${(course.priceCents / 100).toFixed(0)}</span>
              {course.listPriceCents ? (
                <span className="text-sm text-ink-muted line-through">
                  ${(course.listPriceCents / 100).toFixed(0)}
                </span>
              ) : null}
            </div>
            {inCart ? (
              <Link
                href="/checkout"
                className="inline-flex items-center gap-1.5 rounded-full border border-pine-600 bg-pine-50 px-4 py-2 text-sm font-semibold text-pine-800 transition hover:bg-pine-100"
              >
                <Check className="h-4 w-4" aria-hidden />
                In cart
                <ArrowRight className="h-3.5 w-3.5" aria-hidden />
              </Link>
            ) : (
              <button
                type="button"
                onClick={onAdd}
                className="inline-flex items-center gap-1.5 rounded-full bg-ink px-4 py-2 text-sm font-semibold text-paper transition hover:bg-pine-700 active:scale-95"
              >
                <Plus className="h-4 w-4" aria-hidden />
                Add
              </button>
            )}
          </div>
        </div>
      </article>
    );
  }

  return (
    <article
      className="card-lift group flex flex-col overflow-hidden rounded-2xl border border-line bg-surface"
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
    >
      <a href={`/courses/${course.slug}`} className="relative block aspect-[16/10] overflow-hidden">
        <Thumb
          src={course.thumbnailUrl}
          alt={course.title}
          monogram={initials(course.title)}
          className="h-full w-full"
          imgClassName={`transition-transform duration-[900ms] ease-[cubic-bezier(0.22,1,0.36,1)] ${
            hovered ? "scale-[1.07]" : "scale-100"
          }`}
        />
        <span className="absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-ink/70 to-transparent" />
        <span className="absolute left-3 top-3 flex gap-1.5">
          {course.bestseller ? <Pill tone="amber">Bestseller</Pill> : null}
          {discount > 0 ? <Pill tone="clay">{discount}% off</Pill> : null}
        </span>
        <span className="absolute bottom-3 left-3 text-[11px] font-semibold tracking-wide text-paper/90 uppercase">
          {course.categoryName}
        </span>
        <span className="absolute bottom-3 right-3 flex items-center gap-1 rounded-full bg-ink/70 px-2 py-1 text-[11px] font-semibold text-paper backdrop-blur">
          <Star className="h-3 w-3 fill-amber-brand text-amber-brand" aria-hidden />
          {(course.ratingAvg / 10).toFixed(1)}
        </span>
      </a>

      <div className="flex flex-1 flex-col p-4">
        <h3 className="font-display text-[1.075rem] leading-snug">
          <a href={`/courses/${course.slug}`} className="rule-underline">
            {course.title}
          </a>
        </h3>
        <p className="mt-1.5 line-clamp-2 text-[13px] leading-relaxed text-ink-muted">{course.subtitle}</p>

        <p className="mt-3 text-xs text-ink-muted">
          by <span className="font-medium text-ink-soft">{course.instructorName}</span>
        </p>

        <div className="mt-2.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-ink-muted">
          <span className="flex items-center gap-1">
            <Clock className="h-3.5 w-3.5" aria-hidden />
            {formatDuration(course.totalMinutes)}
          </span>
          <span className="flex items-center gap-1">
            <PlayCircle className="h-3.5 w-3.5" aria-hidden />
            {course.lessonCount} lessons
          </span>
          <span>{levelLabel(course.level)}</span>
          <span className="ml-auto">{formatCompactNumber(course.studentCount)} enrolled</span>
        </div>

        <div className="mt-4 flex items-end justify-between border-t border-line pt-3">
          <div className="flex items-baseline gap-2">
            <span className="font-display text-2xl">${(course.priceCents / 100).toFixed(0)}</span>
            {course.listPriceCents ? (
              <span className="text-sm text-ink-muted line-through">
                ${(course.listPriceCents / 100).toFixed(0)}
              </span>
            ) : null}
          </div>
          {inCart ? (
            <Link
              href="/checkout"
              className="inline-flex items-center gap-1.5 rounded-full border border-pine-600 bg-pine-50 px-4 py-2 text-sm font-semibold text-pine-800 transition hover:bg-pine-100"
            >
              <Check className="h-4 w-4" aria-hidden />
              In cart
              <ArrowRight className="h-3.5 w-3.5" aria-hidden />
            </Link>
          ) : (
            <button
              type="button"
              onClick={onAdd}
              className="inline-flex items-center gap-1.5 rounded-full bg-ink px-4 py-2 text-sm font-semibold text-paper transition hover:bg-pine-700 active:scale-95"
              aria-label={`Add ${course.title} to cart`}
            >
              <Plus className="h-4 w-4" aria-hidden />
              Add
            </button>
          )}
        </div>
      </div>
    </article>
  );
}
