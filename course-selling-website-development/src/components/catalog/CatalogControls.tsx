"use client";

import { useCallback, useEffect, useState, useTransition } from "react";
import { usePathname, useRouter } from "next/navigation";
import { LayoutGrid, Rows3, Search, SlidersHorizontal, X } from "lucide-react";
import { formatMoney } from "@/lib/format";

export type CatalogParams = {
  q: string;
  category: string;
  level: string;
  instructor: string;
  maxPrice: number;
  minRating: number;
  sort: string;
  view: string;
  page: number;
};

const LEVELS = [
  { value: "all", label: "Any level" },
  { value: "beginner", label: "Beginner" },
  { value: "intermediate", label: "Intermediate" },
  { value: "advanced", label: "Advanced" },
];

const SORTS = [
  { value: "popular", label: "Most enrolled" },
  { value: "rating", label: "Highest rated" },
  { value: "newest", label: "Newest" },
  { value: "price-asc", label: "Price: low to high" },
  { value: "price-desc", label: "Price: high to low" },
  { value: "title", label: "Title A–Z" },
];

const DEFAULTS: Record<string, string> = {
  sort: "popular",
  view: "grid",
  category: "all",
  level: "all",
  instructor: "all",
};

function useParamPush(params: CatalogParams) {
  const router = useRouter();
  const pathname = usePathname();
  const [pending, startTransition] = useTransition();

  const push = useCallback(
    (updates: Record<string, string | number | null>) => {
      const next: Record<string, string> = {
        q: params.q,
        category: params.category,
        level: params.level,
        instructor: params.instructor,
        maxPrice: params.maxPrice ? String(params.maxPrice) : "",
        minRating: params.minRating ? String(params.minRating) : "",
        sort: params.sort,
        view: params.view,
        page: params.page > 1 ? String(params.page) : "",
      };
      Object.entries(updates).forEach(([key, value]) => {
        next[key] = value === null ? "" : String(value);
      });
      if (!("page" in updates)) next.page = "";

      const search = new URLSearchParams();
      Object.entries(next).forEach(([key, value]) => {
        if (!value) return;
        if (DEFAULTS[key] === value) return;
        search.set(key, value);
      });
      const query = search.toString();
      startTransition(() => {
        router.replace(query ? `${pathname}?${query}` : pathname, { scroll: false });
      });
    },
    [params, pathname, router],
  );

  return { push, pending };
}

function useActiveFilters(
  params: CatalogParams,
  categories: { slug: string; name: string }[],
  instructors: { slug: string; name: string }[],
) {
  return [
    params.q ? { key: "q", label: `“${params.q}”` } : null,
    params.category !== "all"
      ? { key: "category", label: categories.find((c) => c.slug === params.category)?.name ?? params.category }
      : null,
    params.level !== "all"
      ? { key: "level", label: LEVELS.find((l) => l.value === params.level)?.label ?? params.level }
      : null,
    params.instructor !== "all"
      ? {
          key: "instructor",
          label: instructors.find((i) => i.slug === params.instructor)?.name ?? params.instructor,
        }
      : null,
    params.maxPrice ? { key: "maxPrice", label: `Under ${formatMoney(params.maxPrice * 100)}` } : null,
    params.minRating ? { key: "minRating", label: `${params.minRating}★ and up` } : null,
  ].filter(Boolean) as { key: string; label: string }[];
}

/* ------------------------------------------------------------------ */
/* filter rail                                                         */
/* ------------------------------------------------------------------ */

export function FilterRail({
  params,
  categories,
  instructors,
  totalCount,
}: {
  params: CatalogParams;
  categories: { slug: string; name: string; courseCount: number; accent: string }[];
  instructors: { slug: string; name: string; courseCount: number }[];
  totalCount: number;
}) {
  const { push } = useParamPush(params);
  const activeFilters = useActiveFilters(params, categories, instructors);
  const [term, setTerm] = useState(params.q);
  const [price, setPrice] = useState(params.maxPrice || 15);

  // mirror the URL (the source of truth) into the uncontrolled inputs
  /* eslint-disable react-hooks/set-state-in-effect */
  useEffect(() => setTerm(params.q), [params.q]);
  useEffect(() => setPrice(params.maxPrice || 15), [params.maxPrice]);
  /* eslint-enable react-hooks/set-state-in-effect */

  const clearAll = () =>
    push({ q: null, category: null, level: null, instructor: null, maxPrice: null, minRating: null });

  return (
    <div className="lg:sticky lg:top-28">
      <div className="flex items-center justify-between">
        <p className="flex items-center gap-2 font-display text-lg">
          <SlidersHorizontal className="h-4 w-4 text-pine-700" aria-hidden />
          Filters
        </p>
        {activeFilters.length > 0 ? (
          <button
            type="button"
            onClick={clearAll}
            className="text-xs font-semibold text-clay underline decoration-dotted transition hover:text-ink"
          >
            Clear all ({activeFilters.length})
          </button>
        ) : null}
      </div>

      <form
        onSubmit={(event) => {
          event.preventDefault();
          push({ q: term.trim() || null });
        }}
        className="mt-4 flex items-center gap-2 rounded-xl border border-line bg-surface px-3 py-2 transition focus-within:border-pine-600"
      >
        <Search className="h-4 w-4 shrink-0 text-ink-muted" aria-hidden />
        <input
          value={term}
          onChange={(event) => setTerm(event.target.value)}
          placeholder="Search titles, tags, teachers"
          className="w-full bg-transparent text-sm outline-none placeholder:text-ink-muted/70"
          aria-label="Search courses"
        />
        {term ? (
          <button
            type="button"
            onClick={() => {
              setTerm("");
              push({ q: null });
            }}
            aria-label="Clear search"
          >
            <X className="h-3.5 w-3.5 text-ink-muted transition hover:text-ink" aria-hidden />
          </button>
        ) : null}
      </form>

      <fieldset className="mt-6">
        <legend className="text-[11px] font-semibold tracking-[0.18em] text-ink-muted uppercase">Subject</legend>
        <div className="mt-3 space-y-0.5">
          <FilterRow active={params.category === "all"} label="All subjects" count={totalCount} onClick={() => push({ category: null })} />
          {categories.map((category) => (
            <FilterRow
              key={category.slug}
              active={params.category === category.slug}
              label={category.name}
              count={category.courseCount}
              accent={category.accent}
              onClick={() => push({ category: category.slug })}
            />
          ))}
        </div>
      </fieldset>

      <fieldset className="mt-6">
        <legend className="text-[11px] font-semibold tracking-[0.18em] text-ink-muted uppercase">Level</legend>
        <div className="mt-3 flex flex-wrap gap-1.5">
          {LEVELS.map((level) => (
            <button
              key={level.value}
              type="button"
              onClick={() => push({ level: level.value === "all" ? null : level.value })}
              className={`rounded-full border px-3 py-1.5 text-xs font-medium transition ${
                params.level === level.value
                  ? "border-ink bg-ink text-paper"
                  : "border-line bg-surface text-ink-soft hover:border-pine-600 hover:text-pine-700"
              }`}
              aria-pressed={params.level === level.value}
            >
              {level.label}
            </button>
          ))}
        </div>
      </fieldset>

      <fieldset className="mt-6">
        <legend className="text-[11px] font-semibold tracking-[0.18em] text-ink-muted uppercase">
          Max price · {price >= 15 ? "any" : formatMoney(price * 100)}
        </legend>
        <input
          type="range"
          min={5}
          max={15}
          step={1}
          value={price}
          onChange={(event) => {
            const value = Number(event.target.value);
            setPrice(value);
            push({ maxPrice: value >= 15 ? null : value });
          }}
          className="mt-3 w-full accent-pine-600"
          aria-label="Maximum price"
        />
        <div className="mt-1 flex justify-between text-[11px] text-ink-muted">
          <span>$40</span>
          <span>$150+</span>
        </div>
      </fieldset>

      <fieldset className="mt-6">
        <legend className="text-[11px] font-semibold tracking-[0.18em] text-ink-muted uppercase">Rating</legend>
        <div className="mt-3 flex flex-wrap gap-1.5">
          {[4.5, 4, 0].map((rating) => (
            <button
              key={rating}
              type="button"
              onClick={() => push({ minRating: rating || null })}
              className={`rounded-full border px-3 py-1.5 text-xs font-medium transition ${
                (params.minRating || 0) === rating
                  ? "border-amber-brand bg-[#fdf4e6] text-amber-brand"
                  : "border-line bg-surface text-ink-soft hover:border-amber-brand hover:text-amber-brand"
              }`}
              aria-pressed={(params.minRating || 0) === rating}
            >
              {rating === 0 ? "Any rating" : `${rating}★ & up`}
            </button>
          ))}
        </div>
      </fieldset>

      <fieldset className="mt-6">
        <legend className="text-[11px] font-semibold tracking-[0.18em] text-ink-muted uppercase">Instructor</legend>
        <select
          value={params.instructor}
          onChange={(event) => push({ instructor: event.target.value === "all" ? null : event.target.value })}
          className="mt-3 w-full rounded-xl border border-line bg-surface px-3 py-2.5 text-sm outline-none transition focus:border-pine-600"
          aria-label="Filter by instructor"
        >
          <option value="all">All instructors</option>
          {instructors.map((instructor) => (
            <option key={instructor.slug} value={instructor.slug}>
              {instructor.name} ({instructor.courseCount})
            </option>
          ))}
        </select>
      </fieldset>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* results bar                                                         */
/* ------------------------------------------------------------------ */

export function ResultsBar({
  params,
  resultCount,
  categories,
  instructors,
  from,
  to,
}: {
  params: CatalogParams;
  resultCount: number;
  categories: { slug: string; name: string }[];
  instructors: { slug: string; name: string }[];
  from: number;
  to: number;
}) {
  const { push, pending } = useParamPush(params);
  const activeFilters = useActiveFilters(params, categories, instructors);
  const [mobileFilters, setMobileFilters] = useState(false);

  return (
    <div className={pending ? "opacity-70 transition-opacity" : "transition-opacity"}>
      <div className="flex flex-wrap items-end justify-between gap-3 border-b border-line pb-4">
        <div>
          <p className="font-display text-2xl">
            {resultCount} course{resultCount === 1 ? "" : "s"}
            {resultCount > 0 ? (
              <span className="ml-2 text-sm font-normal text-ink-muted">
                showing {from}–{to}
              </span>
            ) : null}
          </p>
          <div className="mt-2 flex flex-wrap items-center gap-1.5">
            {activeFilters.map((filter) => (
              <button
                key={filter.key}
                type="button"
                onClick={() => push({ [filter.key]: null })}
                className="group inline-flex items-center gap-1 rounded-full border border-line bg-surface px-2.5 py-1 text-xs text-ink-soft transition hover:border-clay hover:text-clay"
              >
                {filter.label}
                <X className="h-3 w-3" aria-hidden />
              </button>
            ))}
            {activeFilters.length === 0 ? (
              <span className="text-xs text-ink-muted">No filters applied — showing the full catalogue.</span>
            ) : null}
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setMobileFilters((open) => !open)}
            className="inline-flex items-center gap-1.5 rounded-full border border-line bg-surface px-3 py-2 text-xs font-semibold lg:hidden"
            aria-expanded={mobileFilters}
          >
            <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden />
            {mobileFilters ? "Hide filters" : "Filters"}
          </button>

          <label className="flex items-center gap-2 text-xs text-ink-muted">
            Sort
            <select
              value={params.sort}
              onChange={(event) => push({ sort: event.target.value })}
              className="rounded-lg border border-line bg-surface px-2.5 py-2 text-xs text-ink outline-none transition focus:border-pine-600"
              aria-label="Sort courses"
            >
              {SORTS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </label>

          <div className="hidden items-center rounded-full border border-line bg-surface p-0.5 sm:flex">
            {(["grid", "list"] as const).map((mode) => (
              <button
                key={mode}
                type="button"
                onClick={() => push({ view: mode })}
                className={`grid h-8 w-8 place-items-center rounded-full transition ${
                  params.view === mode ? "bg-ink text-paper" : "text-ink-muted hover:text-ink"
                }`}
                aria-label={`${mode} view`}
                aria-pressed={params.view === mode}
              >
                {mode === "grid" ? <LayoutGrid className="h-4 w-4" aria-hidden /> : <Rows3 className="h-4 w-4" aria-hidden />}
              </button>
            ))}
          </div>
        </div>
      </div>
      <div className="mt-4 lg:hidden" data-mobile-filters={mobileFilters ? "open" : "closed"}>
        {mobileFilters ? (
          <div className="animate-pop-in rounded-2xl border border-line bg-surface p-4">
            <FilterRail params={params} categories={categories as never} instructors={instructors as never} totalCount={resultCount} />
          </div>
        ) : null}
      </div>
    </div>
  );
}

function FilterRow({
  active,
  label,
  count,
  accent,
  onClick,
}: {
  active: boolean;
  label: string;
  count: number;
  accent?: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={`flex w-full items-center gap-2.5 rounded-xl px-2.5 py-2 text-left text-sm transition ${
        active ? "bg-pine-50 font-semibold text-pine-800" : "text-ink-soft hover:bg-paper"
      }`}
    >
      {accent ? (
        <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ backgroundColor: accent }} aria-hidden />
      ) : (
        <span className="h-2.5 w-2.5 shrink-0 rounded-full border border-line-strong" aria-hidden />
      )}
      <span className="flex-1 truncate">{label}</span>
      <span className="text-xs text-ink-muted">{count}</span>
    </button>
  );
}
