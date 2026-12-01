import type { Metadata } from "next";
import { SearchX } from "lucide-react";
import { CourseCard } from "@/components/CourseCard";
import { toCardData } from "@/lib/course-card";
import { FilterRail, ResultsBar, type CatalogParams } from "@/components/catalog/CatalogControls";
import { Pagination } from "@/components/catalog/Pagination";
import { EmptyState, Reveal } from "@/components/ui";
import { getSiteStats, listCategories, listInstructors, searchCourses } from "@/lib/data";
import Link from "next/link";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}): Promise<Metadata> {
  const params = await searchParams;
  const category = typeof params.category === "string" ? params.category : "";
  return {
    title: category && category !== "all" ? `${category.replace(/-/g, " ")} courses` : "Course catalogue",
    description:
      "Browse every Inkwell Academy course — filter by subject, level, price, rating and instructor. Lifetime access and a 30-day refund on all of them.",
  };
}

function first(value: string | string[] | undefined) {
  return Array.isArray(value) ? (value[0] ?? "") : (value ?? "");
}

export default async function CoursesPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const raw = await searchParams;

  const params: CatalogParams = {
    q: first(raw.q),
    category: first(raw.category) || "all",
    level: first(raw.level) || "all",
    instructor: first(raw.instructor) || "all",
    maxPrice: Number(first(raw.maxPrice)) || 0,
    minRating: Number(first(raw.minRating)) || 0,
    sort: first(raw.sort) || "popular",
    view: first(raw.view) === "list" ? "list" : "grid",
    page: Math.max(1, Number(first(raw.page)) || 1),
  };

  const [result, categories, instructors, stats] = await Promise.all([
    searchCourses({
      q: params.q,
      category: params.category,
      level: params.level,
      instructor: params.instructor,
      maxPrice: params.maxPrice || undefined,
      minRating: params.minRating || undefined,
      sort: params.sort,
      page: params.page,
      pageSize: params.view === "list" ? 8 : 9,
    }),
    listCategories(),
    listInstructors(),
    getSiteStats(),
  ]);

  const buildHref = (page: number) => {
    const search = new URLSearchParams();
    if (params.q) search.set("q", params.q);
    if (params.category !== "all") search.set("category", params.category);
    if (params.level !== "all") search.set("level", params.level);
    if (params.instructor !== "all") search.set("instructor", params.instructor);
    if (params.maxPrice) search.set("maxPrice", String(params.maxPrice));
    if (params.minRating) search.set("minRating", String(params.minRating));
    if (params.sort !== "popular") search.set("sort", params.sort);
    if (params.view !== "grid") search.set("view", params.view);
    if (page > 1) search.set("page", String(page));
    const query = search.toString();
    return query ? `/courses?${query}` : "/courses";
  };

  return (
    <>
      <section className="border-b border-line bg-surface/70">
        <div className="grid-paper-light mx-auto max-w-[86rem] px-4 py-12 sm:px-6 lg:px-8">
          <nav aria-label="Breadcrumb" className="text-xs text-ink-muted">
            <Link href="/" className="transition hover:text-pine-700">
              Home
            </Link>
            <span className="mx-1.5" aria-hidden>
              /
            </span>
            <span className="text-ink-soft">Catalogue</span>
          </nav>
          <div className="mt-4 flex flex-wrap items-end justify-between gap-6">
            <div>
              <h1 className="font-display text-[clamp(2.2rem,5vw,3.4rem)] leading-[1.02]">
                The whole catalogue,
                <br />
                <span className="text-pine-700">minus the filler.</span>
              </h1>
              <p className="mt-4 max-w-2xl text-sm leading-relaxed text-ink-muted">
                {stats.courseCount} courses, {stats.lessonCount} recorded lessons and {stats.hours} hours of material —
                each one taught by a practitioner who still does the work, and revised every quarter.
              </p>
            </div>
            <dl className="flex gap-8">
              <div>
                <dt className="text-[10px] font-semibold tracking-[0.18em] text-ink-muted uppercase">Learners</dt>
                <dd className="mt-1 font-display text-2xl">{stats.studentCount.toLocaleString()}</dd>
              </div>
              <div>
                <dt className="text-[10px] font-semibold tracking-[0.18em] text-ink-muted uppercase">Avg rating</dt>
                <dd className="mt-1 font-display text-2xl">{(stats.avgRating / 10).toFixed(1)}</dd>
              </div>
              <div>
                <dt className="text-[10px] font-semibold tracking-[0.18em] text-ink-muted uppercase">Refund window</dt>
                <dd className="mt-1 font-display text-2xl">30d</dd>
              </div>
            </dl>
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-[86rem] px-4 py-10 sm:px-6 lg:px-8">
        <div className="grid gap-10 lg:grid-cols-[16.5rem_1fr]">
          <aside className="hidden lg:block" aria-label="Course filters">
            <FilterRail
              params={params}
              categories={categories.map((category) => ({
                slug: category.slug,
                name: category.name,
                courseCount: category.courseCount,
                accent: category.accent,
              }))}
              instructors={instructors.map((instructor) => ({
                slug: instructor.slug,
                name: instructor.name,
                courseCount: instructor.courseCount,
              }))}
              totalCount={stats.courseCount}
            />
          </aside>

          <div>
            <ResultsBar
              params={params}
              resultCount={result.total}
              categories={categories}
              instructors={instructors.map((instructor) => ({ slug: instructor.slug, name: instructor.name }))}
              from={result.total === 0 ? 0 : (result.page - 1) * result.pageSize + 1}
              to={Math.min(result.total, result.page * result.pageSize)}
            />

            {result.items.length === 0 ? (
              <div className="mt-8">
                <EmptyState
                  icon={<SearchX className="h-5 w-5" aria-hidden />}
                  title="Nothing matches those filters yet"
                  message="Try widening the price ceiling, clearing the rating filter, or searching a broader term like “design” or “data”."
                  action={
                    <>
                      <Link
                        href="/courses"
                        className="rounded-full bg-ink px-4 py-2 text-sm font-semibold text-paper transition hover:bg-pine-700"
                      >
                        Reset all filters
                      </Link>
                      <Link
                        href="/courses?sort=rating"
                        className="rounded-full border border-line px-4 py-2 text-sm font-semibold transition hover:border-ink"
                      >
                        See top rated
                      </Link>
                    </>
                  }
                />
              </div>
            ) : (
              <div
                className={
                  params.view === "list"
                    ? "mt-8 space-y-4"
                    : "mt-8 grid gap-5 sm:grid-cols-2 xl:grid-cols-3"
                }
              >
                {result.items.map((course, index) => (
                  <Reveal key={course.id} delay={Math.min(index, 6) * 55}>
                    <CourseCard course={toCardData(course)} layout={params.view === "list" ? "row" : "grid"} />
                  </Reveal>
                ))}
              </div>
            )}

            <Pagination page={result.page} totalPages={result.totalPages} buildHref={buildHref} />
          </div>
        </div>
      </section>
    </>
  );
}
