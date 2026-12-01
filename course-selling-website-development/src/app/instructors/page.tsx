import type { Metadata } from "next";
import { ArrowRight, Award, BookOpen, Users } from "lucide-react";
import { CourseCard } from "@/components/CourseCard";
import { toCardData } from "@/lib/course-card";
import { Pill, Reveal, Thumb } from "@/components/ui";
import { getFeaturedCourses, listInstructors } from "@/lib/data";
import { formatCompactNumber, initials } from "@/lib/format";
import Link from "next/link";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Instructors",
  description:
    "Eight practitioners teaching at Inkwell Academy — staff engineers, ML leads, designers, a mix engineer, a photographer and a CFO advisor.",
};

export default async function InstructorsPage() {
  const [instructors, featured] = await Promise.all([listInstructors(), getFeaturedCourses(3)]);
  const totalStudents = instructors.reduce((sum, instructor) => sum + instructor.studentCount, 0);

  return (
    <>
      <section className="border-b border-line bg-surface/70">
        <div className="grid-paper-light mx-auto max-w-[86rem] px-4 py-14 sm:px-6 lg:px-8">
          <nav aria-label="Breadcrumb" className="text-xs text-ink-muted">
            <Link href="/" className="transition hover:text-pine-700">
              Home
            </Link>
            <span className="mx-1.5" aria-hidden>
              /
            </span>
            <span className="text-ink-soft">Instructors</span>
          </nav>
          <h1 className="mt-4 max-w-3xl font-display text-[clamp(2.2rem,5vw,3.6rem)] leading-[1.02]">
            People who still do the work
            <span className="text-pine-700"> they teach.</span>
          </h1>
          <p className="mt-5 max-w-2xl text-sm leading-relaxed text-ink-muted">
            No full-time educators reading slides written by someone else. Every instructor here has shipped the
            discipline they teach in the last twelve months — and records against a real project.
          </p>
          <dl className="mt-8 flex flex-wrap gap-10">
            {[
              { label: "Instructors", value: String(instructors.length) },
              { label: "Learners taught", value: formatCompactNumber(totalStudents) },
              { label: "Avg. teaching tenure", value: `${Math.round(instructors.reduce((s, i) => s + i.yearsTeaching, 0) / Math.max(1, instructors.length))} yrs` },
            ].map((stat) => (
              <div key={stat.label}>
                <dt className="text-[10px] font-semibold tracking-[0.18em] text-ink-muted uppercase">{stat.label}</dt>
                <dd className="mt-1 font-display text-3xl">{stat.value}</dd>
              </div>
            ))}
          </dl>
        </div>
      </section>

      <section className="mx-auto max-w-[86rem] px-4 py-14 sm:px-6 lg:px-8">
        <ul className="grid gap-6 md:grid-cols-2">
          {instructors.map((instructor, index) => (
            <Reveal key={instructor.id} delay={index * 60} as="li">
              <article className="card-lift flex h-full flex-col gap-5 rounded-2xl border border-line bg-surface p-6 sm:flex-row">
                <Thumb
                  src={instructor.avatarUrl}
                  alt={instructor.name}
                  monogram={initials(instructor.name)}
                  className="h-28 w-28 shrink-0 rounded-2xl"
                  imgClassName="grayscale transition-all duration-700 hover:grayscale-0"
                />
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="font-display text-xl">
                      <a href={`/instructors/${instructor.slug}`} className="rule-underline">
                        {instructor.name}
                      </a>
                    </h2>
                    <Pill tone="pine">{instructor.courseCount} course{instructor.courseCount === 1 ? "" : "s"}</Pill>
                  </div>
                  <p className="mt-1 text-xs font-semibold tracking-wide text-pine-700 uppercase">
                    {instructor.headline}
                  </p>
                  <p className="mt-3 line-clamp-3 text-sm leading-relaxed text-ink-muted">{instructor.bio}</p>
                  <dl className="mt-4 flex flex-wrap gap-6 border-t border-line pt-3 text-xs">
                    <div className="flex items-center gap-1.5">
                      <Users className="h-3.5 w-3.5 text-ink-muted" aria-hidden />
                      <dd>{formatCompactNumber(instructor.studentCount)} learners</dd>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <Award className="h-3.5 w-3.5 text-ink-muted" aria-hidden />
                      <dd>{instructor.yearsTeaching} years teaching</dd>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <BookOpen className="h-3.5 w-3.5 text-ink-muted" aria-hidden />
                      <dd>{instructor.company}</dd>
                    </div>
                  </dl>
                  <a
                    href={`/instructors/${instructor.slug}`}
                    className="mt-4 inline-flex items-center gap-1.5 text-sm font-semibold text-pine-700 transition hover:text-pine-800"
                  >
                    View profile &amp; courses
                    <ArrowRight className="h-4 w-4" aria-hidden />
                  </a>
                </div>
              </article>
            </Reveal>
          ))}
        </ul>

        {featured.length > 0 ? (
          <div className="mt-16 border-t border-line pt-12">
            <div className="flex flex-wrap items-end justify-between gap-3">
              <h2 className="font-display text-2xl">Start with the faculty favourites</h2>
              <Link
                href="/courses"
                className="group inline-flex items-center gap-2 text-sm font-semibold text-pine-700 transition hover:text-pine-800"
              >
                All courses
                <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" aria-hidden />
              </Link>
            </div>
            <div className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {featured.map((course, index) => (
                <Reveal key={course.id} delay={index * 70}>
                  <CourseCard course={toCardData(course)} />
                </Reveal>
              ))}
            </div>
          </div>
        ) : null}
      </section>
    </>
  );
}
