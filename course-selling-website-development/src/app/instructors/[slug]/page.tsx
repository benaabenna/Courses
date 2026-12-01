import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowRight, Award, Globe2, Quote, Users } from "lucide-react";
import { CourseCard } from "@/components/CourseCard";
import { toCardData } from "@/lib/course-card";
import { Pill, Reveal, Stars, Thumb } from "@/components/ui";
import { getInstructorBySlug } from "@/lib/data";
import { formatCompactNumber, formatRelativeDate, initials } from "@/lib/format";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const data = await getInstructorBySlug(slug);
  if (!data) return { title: "Instructor not found" };
  return {
    title: data.instructor.name,
    description: data.instructor.headline,
  };
}

export default async function InstructorPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const data = await getInstructorBySlug(slug);
  if (!data) notFound();

  const { instructor, courses, studentCount, avgRating } = data;
  const totalLessons = courses.reduce((sum, course) => sum + course.lessonCount, 0);
  const totalMinutes = courses.reduce((sum, course) => sum + course.totalMinutes, 0);

  return (
    <>
      <section className="noise relative overflow-hidden bg-ink text-paper">
        <div className="grid-paper pointer-events-none absolute inset-0 opacity-60" />
        <div className="relative mx-auto grid max-w-[86rem] items-center gap-8 px-4 py-14 sm:px-6 lg:grid-cols-[auto_1fr] lg:px-8 lg:py-20">
          <Thumb
            src={instructor.avatarUrl}
            alt={instructor.name}
            monogram={initials(instructor.name)}
            className="h-40 w-40 rounded-3xl border border-white/10"
            imgClassName="grayscale-[35%]"
          />
          <div>
            <nav aria-label="Breadcrumb" className="text-xs text-pine-100/60">
              <Link href="/" className="hover:text-paper">
                Home
              </Link>
              <span className="mx-1.5" aria-hidden>
                /
              </span>
              <Link href="/instructors" className="hover:text-paper">
                Instructors
              </Link>
            </nav>
            <h1 className="mt-4 font-display text-[clamp(2.2rem,5vw,3.6rem)] leading-[1.02]">{instructor.name}</h1>
            <p className="mt-3 max-w-2xl text-sm leading-relaxed text-pine-100/80">{instructor.bio}</p>
            <div className="mt-6 flex flex-wrap items-center gap-3">
              <Pill tone="dark">
                <Award className="h-3 w-3" aria-hidden />
                {instructor.yearsTeaching} years teaching
              </Pill>
              <Pill tone="dark">{instructor.headline}</Pill>
              {instructor.website ? (
                <a
                  href={instructor.website}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-pine-200 transition hover:text-paper"
                >
                  <Globe2 className="h-3.5 w-3.5" aria-hidden />
                  inkwell.academy
                </a>
              ) : null}
            </div>
            <dl className="mt-8 grid max-w-xl grid-cols-2 gap-6 sm:grid-cols-4">
              {[
                { label: "Courses", value: String(courses.length) },
                { label: "Lessons", value: String(totalLessons) },
                { label: "Learners", value: formatCompactNumber(studentCount) },
                { label: "Avg rating", value: (avgRating / 10).toFixed(1) },
              ].map((stat) => (
                <div key={stat.label}>
                  <dt className="text-[10px] font-semibold tracking-[0.18em] text-pine-200 uppercase">{stat.label}</dt>
                  <dd className="mt-1 font-display text-3xl">{stat.value}</dd>
                </div>
              ))}
            </dl>
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-[86rem] px-4 py-14 sm:px-6 lg:px-8">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <h2 className="font-display text-2xl">
            Courses by {instructor.name.split(" ")[0]}
            <span className="ml-2 text-sm font-normal text-ink-muted">
              {Math.round(totalMinutes / 60)} hours of material
            </span>
          </h2>
          <Link
            href="/courses"
            className="group inline-flex items-center gap-2 text-sm font-semibold text-pine-700 transition hover:text-pine-800"
          >
            Back to catalogue
            <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" aria-hidden />
          </Link>
        </div>

        <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {courses.map((course, index) => (
            <Reveal key={course.id} delay={index * 70}>
              <CourseCard course={toCardData(course)} />
            </Reveal>
          ))}
        </div>

        <div className="mt-16 grid gap-6 rounded-2xl border border-line bg-surface p-7 lg:grid-cols-[1fr_auto] lg:items-center">
          <div>
            <p className="text-[11px] font-semibold tracking-[0.18em] text-pine-700 uppercase">Teaching style</p>
            <h3 className="mt-2 max-w-2xl font-display text-2xl leading-snug">
              <Quote className="mr-2 inline h-5 w-5 text-pine-300" aria-hidden />
              {instructor.bio.split(". ")[1] ?? instructor.bio}
            </h3>
          </div>
          <div className="flex items-center gap-6">
            <div>
              <Stars value={avgRating} className="scale-125 origin-left" />
              <p className="mt-3 text-xs text-ink-muted">
                <Users className="mr-1 inline h-3.5 w-3.5" aria-hidden />
                {formatCompactNumber(studentCount)} learners
              </p>
            </div>
            <div className="text-xs text-ink-muted">
              <p>Latest course updated</p>
              <p className="mt-1 font-semibold text-ink">
                {courses[0] ? formatRelativeDate(courses[0].createdAt) : "—"}
              </p>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
