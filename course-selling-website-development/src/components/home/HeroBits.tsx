"use client";

import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, Check, Clock, PlayCircle, Plus, Search, Star, Users } from "lucide-react";
import { useCart, pushToast } from "@/components/CartProvider";
import { Thumb } from "@/components/ui";
import { formatCompactNumber, formatDuration, initials } from "@/lib/format";
import type { CourseCardData } from "@/components/CourseCard";

/* ---------------------------------------------------------------- */
/* scramble-decode word                                              */
/* ---------------------------------------------------------------- */

const GLYPHS = "ABCDEFGHIJKLMNOPQRSTUVWXYZ//<>*#$%";

export function ScrambleWord({ words, interval = 2600 }: { words: string[]; interval?: number }) {
  const [index, setIndex] = useState(0);
  const [display, setDisplay] = useState(words[0] ?? "");
  const reduced = useRef(false);

  useEffect(() => {
    reduced.current = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduced.current) setDisplay(words[index] ?? "");
  }, [words, index]);

  useEffect(() => {
    const target = words[index] ?? "";
    if (reduced.current) {
      setDisplay(target);
      return;
    }
    let frame = 0;
    let raf = 0;
    const total = 26;
    const run = () => {
      frame += 1;
      const progress = frame / total;
      const revealed = Math.floor(target.length * progress);
      const scrambled = target
        .split("")
        .map((char, i) => {
          if (i < revealed || char === " ") return char;
          return GLYPHS[Math.floor(Math.random() * GLYPHS.length)];
        })
        .join("");
      setDisplay(scrambled);
      if (frame < total) raf = requestAnimationFrame(run);
      else setDisplay(target);
    };
    raf = requestAnimationFrame(run);
    return () => cancelAnimationFrame(raf);
  }, [index, words]);

  useEffect(() => {
    const timer = window.setInterval(() => setIndex((prev) => (prev + 1) % words.length), interval);
    return () => window.clearInterval(timer);
  }, [words.length, interval]);

  return (
    <span className="inline-block font-mono text-[0.82em] font-medium tracking-tight text-pine-300">
      {display}
    </span>
  );
}

/* ---------------------------------------------------------------- */
/* hero search                                                       */
/* ---------------------------------------------------------------- */

export function HeroSearch({ categories }: { categories: { slug: string; name: string }[] }) {
  const router = useRouter();
  const [term, setTerm] = useState("");
  const [category, setCategory] = useState("all");

  const submit = (event: FormEvent) => {
    event.preventDefault();
    const params = new URLSearchParams();
    if (term.trim()) params.set("q", term.trim());
    if (category !== "all") params.set("category", category);
    router.push(params.toString() ? `/courses?${params.toString()}` : "/courses");
  };

  return (
    <form
      onSubmit={submit}
      className="flex w-full max-w-xl flex-col gap-2 rounded-2xl border border-white/15 bg-white/[0.07] p-2 backdrop-blur-sm sm:flex-row sm:items-center"
    >
      <label className="flex flex-1 items-center gap-2.5 rounded-xl px-3 py-2">
        <Search className="h-4 w-4 shrink-0 text-pine-200" aria-hidden />
        <input
          value={term}
          onChange={(event) => setTerm(event.target.value)}
          placeholder="Search “TypeScript”, “pricing”, “mixing”…"
          className="w-full bg-transparent text-sm text-paper outline-none placeholder:text-pine-100/45"
          aria-label="Search courses"
        />
      </label>
      <div className="flex items-center gap-2">
        <select
          value={category}
          onChange={(event) => setCategory(event.target.value)}
          aria-label="Category"
          className="w-full rounded-xl border border-white/10 bg-ink px-3 py-2.5 text-sm text-paper outline-none transition focus:border-pine-300 sm:w-40"
        >
          <option value="all">All subjects</option>
          {categories.map((cat) => (
            <option key={cat.slug} value={cat.slug}>
              {cat.name}
            </option>
          ))}
        </select>
        <button
          type="submit"
          className="group inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-pine-500 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-pine-400"
        >
          Search
          <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" aria-hidden />
        </button>
      </div>
    </form>
  );
}

/* ---------------------------------------------------------------- */
/* hero spotlight card                                               */
/* ---------------------------------------------------------------- */

export function HeroSpotlight({ course, secondary }: { course: CourseCardData; secondary: CourseCardData }) {
  const { add, has, setOpen } = useCart();
  const inCart = has(course.id);
  const discount =
    course.listPriceCents && course.listPriceCents > course.priceCents
      ? Math.round(((course.listPriceCents - course.priceCents) / course.listPriceCents) * 100)
      : 0;

  return (
    <div className="relative mx-auto w-full max-w-md">
      {/* back card */}
      <a
        href={`/courses/${secondary.slug}`}
        className="absolute -right-3 -top-6 hidden w-[86%] rotate-[5deg] rounded-2xl border border-white/10 bg-white/[0.06] p-3 backdrop-blur-sm transition-transform duration-500 hover:rotate-[2deg] sm:block"
      >
        <span className="flex items-center gap-3">
          <Thumb
            src={secondary.thumbnailUrl}
            alt=""
            monogram={initials(secondary.title)}
            className="h-12 w-16 shrink-0 rounded-lg"
          />
          <span className="min-w-0">
            <span className="block truncate text-xs font-semibold text-paper">{secondary.title}</span>
            <span className="block text-[11px] text-pine-100/60">
              {(secondary.ratingAvg / 10).toFixed(1)} ★ · {secondary.lessonCount} lessons
            </span>
          </span>
        </span>
      </a>

      <article className="relative overflow-hidden rounded-3xl border border-white/12 bg-surface text-ink shadow-[0_40px_80px_-40px_rgba(0,0,0,0.75)]">
        <a href={`/courses/${course.slug}`} className="relative block aspect-[16/9] overflow-hidden">
          <Thumb
            src={course.thumbnailUrl}
            alt={course.title}
            monogram={initials(course.title)}
            className="h-full w-full"
            imgClassName="transition-transform duration-[1200ms] ease-[cubic-bezier(0.22,1,0.36,1)] hover:scale-105"
          />
          <span className="absolute inset-0 bg-gradient-to-t from-ink/75 via-ink/10 to-transparent" />
          <span className="absolute bottom-3 left-4 flex items-center gap-2">
            {course.bestseller ? (
              <span className="rounded-full bg-amber-brand px-2.5 py-1 text-[10px] font-bold tracking-wide text-white uppercase">
                Bestseller
              </span>
            ) : null}
            <span className="rounded-full bg-ink/70 px-2.5 py-1 text-[10px] font-bold tracking-wide text-paper uppercase backdrop-blur">
              {course.categoryName}
            </span>
          </span>
          <span className="absolute right-4 top-4 inline-flex items-center gap-1 rounded-full bg-paper/95 px-2.5 py-1 text-xs font-bold text-ink">
            <Star className="h-3 w-3 fill-amber-brand text-amber-brand" aria-hidden />
            {(course.ratingAvg / 10).toFixed(1)}
          </span>
        </a>

        <div className="p-5">
          <p className="text-[11px] font-semibold tracking-[0.18em] text-pine-700 uppercase">Course of the week</p>
          <h2 className="mt-2 font-display text-2xl leading-tight">
            <a href={`/courses/${course.slug}`} className="rule-underline">
              {course.title}
            </a>
          </h2>
          <p className="mt-2 line-clamp-2 text-sm leading-relaxed text-ink-muted">{course.subtitle}</p>

          <dl className="mt-4 grid grid-cols-3 gap-2 border-y border-line py-3 text-xs">
            <div className="flex items-center gap-1.5">
              <Clock className="h-3.5 w-3.5 text-ink-muted" aria-hidden />
              <dd>{formatDuration(course.totalMinutes)}</dd>
            </div>
            <div className="flex items-center gap-1.5">
              <PlayCircle className="h-3.5 w-3.5 text-ink-muted" aria-hidden />
              <dd>{course.lessonCount} lessons</dd>
            </div>
            <div className="flex items-center gap-1.5">
              <Users className="h-3.5 w-3.5 text-ink-muted" aria-hidden />
              <dd>{formatCompactNumber(course.studentCount)}</dd>
            </div>
          </dl>

          <div className="mt-4 flex items-center justify-between gap-3">
            <div className="flex items-baseline gap-2">
              <span className="font-display text-3xl">${(course.priceCents / 100).toFixed(0)}</span>
              {course.listPriceCents ? (
                <>
                  <span className="text-sm text-ink-muted line-through">
                    ${(course.listPriceCents / 100).toFixed(0)}
                  </span>
                  <span className="rounded-full bg-[#fbeeea] px-2 py-0.5 text-[11px] font-bold text-clay">
                    −{discount}%
                  </span>
                </>
              ) : null}
            </div>
            <button
              type="button"
              onClick={() => {
                if (inCart) {
                  setOpen(true);
                  return;
                }
                add({
                  courseId: course.id,
                  slug: course.slug,
                  title: course.title,
                  instructor: course.instructorName,
                  priceCents: course.priceCents,
                  listPriceCents: course.listPriceCents,
                  thumbnailUrl: course.thumbnailUrl,
                });
                pushToast({ tone: "success", title: "Added to cart", message: course.title });
              }}
              className={`inline-flex items-center gap-1.5 rounded-full px-5 py-3 text-sm font-semibold transition ${
                inCart ? "border border-pine-600 bg-pine-50 text-pine-800" : "bg-ink text-paper hover:bg-pine-700"
              }`}
            >
              {inCart ? <Check className="h-4 w-4" aria-hidden /> : <Plus className="h-4 w-4" aria-hidden />}
              {inCart ? "In cart" : "Add to cart"}
            </button>
          </div>
          <p className="mt-3 text-[11px] text-ink-muted">
            Taught by {course.instructorName} · lifetime access · 30-day refund
          </p>
        </div>
      </article>
    </div>
  );
}

/* ---------------------------------------------------------------- */
/* faq                                                               */
/* ---------------------------------------------------------------- */

export function Faq({ items }: { items: { q: string; a: string }[] }) {
  const [open, setOpen] = useState<number | null>(0);
  const list = useMemo(() => items, [items]);

  return (
    <div className="divide-y divide-line overflow-hidden rounded-2xl border border-line bg-surface">
      {list.map((item, index) => {
        const isOpen = open === index;
        return (
          <div key={item.q}>
            <button
              type="button"
              onClick={() => setOpen(isOpen ? null : index)}
              aria-expanded={isOpen}
              className="flex w-full items-center gap-4 px-5 py-4 text-left transition-colors hover:bg-paper/70"
            >
              <span className="font-mono text-xs text-ink-muted">{String(index + 1).padStart(2, "0")}</span>
              <span className="flex-1 font-display text-lg">{item.q}</span>
              <span
                className={`grid h-7 w-7 shrink-0 place-items-center rounded-full border transition-all duration-300 ${
                  isOpen ? "rotate-45 border-pine-600 bg-pine-600 text-white" : "border-line text-ink-muted"
                }`}
                aria-hidden
              >
                <Plus className="h-3.5 w-3.5" />
              </span>
            </button>
            <div
              className={`grid transition-[grid-template-rows] duration-400 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                isOpen ? "grid-rows-[1fr]" : "grid-rows-[0fr]"
              }`}
            >
              <div className="overflow-hidden">
                <p className="px-5 pb-5 pl-[3.4rem] text-sm leading-relaxed text-ink-soft">{item.a}</p>
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}
