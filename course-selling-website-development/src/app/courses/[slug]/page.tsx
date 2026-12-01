import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  ArrowRight,
  BadgeCheck,
  BookOpen,
  Clock,
  Layers,
  PlayCircle,
  Sparkles,
  Users,
} from "lucide-react";
import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import { enrollments } from "@/db/schema";
import { CourseCard } from "@/components/CourseCard";
import { toCardData } from "@/lib/course-card";
import { BuyPanel } from "@/components/course/BuyPanel";
import { PreviewPoster } from "@/components/course/PreviewPoster";
import { Curriculum } from "@/components/Curriculum";
import { Reviews } from "@/components/Reviews";
import { Pill, Reveal, Stars, Thumb } from "@/components/ui";
import { getCourseBySlug } from "@/lib/data";
import {
  formatCompactNumber,
  formatDuration,
  formatRelativeDate,
  initials,
  levelLabel,
} from "@/lib/format";
import { getLearnerEmail } from "@/lib/session";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const detail = await getCourseBySlug(slug);
  if (!detail) return { title: "Course not found" };
  return {
    title: detail.course.title,
    description: detail.course.subtitle,
    keywords: detail.course.tags,
    openGraph: {
      title: detail.course.title,
      description: detail.course.subtitle,
      images: detail.course.thumbnailUrl ? [{ url: detail.course.thumbnailUrl }] : undefined,
    },
  };
}

export default async function CoursePage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const detail = await getCourseBySlug(slug);
  if (!detail) notFound();

  const { course, curriculum, reviews, distribution, related } = detail;
  const learnerEmail = await getLearnerEmail();

  const [enrollment] = learnerEmail
    ? await db
        .select({ id: enrollments.id })
        .from(enrollments)
        .where(and(eq(enrollments.courseId, course.id), eq(enrollments.email, learnerEmail)))
        .limit(1)
    : [];

  const previewLesson = curriculum.flatMap((section) => section.lessons).find((lesson) => lesson.isPreview) ?? null;
  const totalMinutes = curriculum.reduce(
    (sum, section) => sum + section.lessons.reduce((inner, lesson) => inner + lesson.minutes, 0),
    0,
  );

  return (
    <>
      {/* ------------------------------------------------------- header */}
      <section className="noise relative overflow-hidden bg-ink text-paper">
        <div className="grid-paper pointer-events-none absolute inset-0 opacity-60" />
        <div
          className="animate-float-slow pointer-events-none absolute -right-24 top-0 h-96 w-96 rounded-full opacity-30 blur-3xl"
          style={{ background: `radial-gradient(circle, ${course.category.accent} 0%, transparent 70%)` }}
        />
        <div className="relative mx-auto grid max-w-[86rem] gap-10 px-4 py-12 sm:px-6 lg:grid-cols-[1.35fr_0.65fr] lg:px-8 lg:py-16">
          <div>
            <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-1.5 text-xs text-pine-100/60">
              <Link href="/" className="transition hover:text-paper">
                Home
              </Link>
              <span aria-hidden>/</span>
              <Link href="/courses" className="transition hover:text-paper">
                Catalogue
              </Link>
              <span aria-hidden>/</span>
              <Link href={`/courses?category=${course.category.slug}`} className="transition hover:text-paper">
                {course.category.name}
              </Link>
            </nav>

            <div className="mt-5 flex flex-wrap items-center gap-2">
              {course.bestseller ? <Pill tone="amber">Bestseller</Pill> : null}
              {course.featured ? (
                <Pill tone="dark">
                  <Sparkles className="h-3 w-3" aria-hidden />
                  Featured this season
                </Pill>
              ) : null}
              <Pill tone="dark">{levelLabel(course.level)}</Pill>
              {course.tags.slice(0, 3).map((tag) => (
                <Pill key={tag} tone="dark">
                  {tag}
                </Pill>
              ))}
            </div>

            <h1 className="mt-5 max-w-3xl font-display text-[clamp(2.1rem,4.6vw,3.5rem)] font-semibold leading-[1.02] text-balance">
              <span className="mask-line">
                <span>{course.title}</span>
              </span>
            </h1>
            <p className="mt-4 max-w-2xl text-[15px] leading-relaxed text-pine-100/80">{course.subtitle}</p>

            <div className="mt-6 flex flex-wrap items-center gap-x-6 gap-y-3 text-sm">
              <span className="flex items-center gap-2">
                <span className="font-display text-xl text-amber-brand">{(course.ratingAvg / 10).toFixed(1)}</span>
                <Stars value={course.ratingAvg} />
                <span className="text-pine-100/70">
                  ({course.reviewCount} review{course.reviewCount === 1 ? "" : "s"})
                </span>
              </span>
              <span className="flex items-center gap-1.5 text-pine-100/70">
                <Users className="h-4 w-4" aria-hidden />
                {formatCompactNumber(course.studentCount)} enrolled
              </span>
              <span className="flex items-center gap-1.5 text-pine-100/70">
                <Clock className="h-4 w-4" aria-hidden />
                {formatDuration(totalMinutes)}
              </span>
              <span className="flex items-center gap-1.5 text-pine-100/70">
                <Layers className="h-4 w-4" aria-hidden />
                {course.sectionCount} sections · {course.lessonCount} lessons
              </span>
            </div>

            <div className="mt-7 flex flex-wrap items-center gap-4 rounded-2xl border border-white/10 bg-white/[0.05] p-4">
              <Thumb
                src={course.instructor.avatarUrl}
                alt={course.instructor.name}
                monogram={initials(course.instructor.name)}
                className="h-14 w-14 shrink-0 rounded-xl"
              />
              <div className="min-w-0">
                <p className="text-[11px] font-semibold tracking-[0.16em] text-pine-200 uppercase">Taught by</p>
                <a
                  href={`/instructors/${course.instructor.slug}`}
                  className="mt-0.5 block font-display text-lg transition hover:text-pine-200"
                >
                  {course.instructor.name}
                </a>
                <p className="truncate text-xs text-pine-100/70">
                  {course.instructor.headline} · {course.instructor.company}
                </p>
              </div>
              <span className="ml-auto hidden items-center gap-1.5 text-xs text-pine-100/70 sm:flex">
                <BadgeCheck className="h-4 w-4 text-pine-300" aria-hidden />
                Verified practitioner
              </span>
            </div>
          </div>

          <div className="hidden lg:block">
            {previewLesson ? (
              <PreviewPoster
                title={previewLesson.title}
                subtitle={`${course.lessonCount} lessons · first one is free`}
                thumbnailUrl={course.thumbnailUrl}
                minutes={previewLesson.minutes}
                href={`/learn/${course.slug}?lesson=${previewLesson.id}`}
                monogram={initials(course.title)}
              />
            ) : (
              <BuyPanel
                course={toCardData(course)}
                includes={course.includes}
                language={course.language}
                lastUpdated={course.lastUpdated}
                previewLessonId={null}
                enrolled={Boolean(enrollment)}
              />
            )}
          </div>
          <div className="lg:hidden">
            <PreviewPoster
              title={previewLesson?.title ?? course.title}
              subtitle="Free opening lesson"
              thumbnailUrl={course.thumbnailUrl}
              minutes={previewLesson?.minutes ?? 8}
              href={previewLesson ? `/learn/${course.slug}?lesson=${previewLesson.id}` : `/learn/${course.slug}`}
              monogram={initials(course.title)}
            />
            <div className="mt-4">
              <BuyPanel
                course={toCardData(course)}
                includes={course.includes}
                language={course.language}
                lastUpdated={course.lastUpdated}
                previewLessonId={previewLesson?.id ?? null}
                enrolled={Boolean(enrollment)}
              />
            </div>
          </div>
        </div>
      </section>

      {/* --------------------------------------------------------- body */}
      <section className="mx-auto max-w-[86rem] px-4 py-12 sm:px-6 lg:px-8">
        <div className="grid gap-12 lg:grid-cols-[1.35fr_0.65fr]">
          <div className="min-w-0">
            {/* outcomes */}
            <div className="rounded-2xl border border-pine-600/25 bg-pine-50/60 p-6">
              <h2 className="flex items-center gap-2 font-display text-xl">
                <Sparkles className="h-4 w-4 text-pine-700" aria-hidden />
                What you will be able to do
              </h2>
              <ul className="mt-4 grid gap-3 sm:grid-cols-2">
                {course.outcomes.map((outcome) => (
                  <li key={outcome} className="flex items-start gap-2 text-sm leading-relaxed text-ink-soft">
                    <BadgeCheck className="mt-0.5 h-4 w-4 shrink-0 text-pine-600" aria-hidden />
                    {outcome}
                  </li>
                ))}
              </ul>
            </div>

            {/* description */}
            <div className="mt-10">
              <h2 className="font-display text-2xl">About this course</h2>
              <div className="mt-4 space-y-4 text-[15px] leading-relaxed text-ink-soft">
                {course.description.split("\n").filter(Boolean).map((paragraph) => (
                  <p key={paragraph.slice(0, 32)}>{paragraph}</p>
                ))}
              </div>

              <div className="mt-6 grid gap-4 sm:grid-cols-2">
                <div className="rounded-2xl border border-line bg-surface p-5">
                  <h3 className="flex items-center gap-2 font-display text-lg">
                    <BookOpen className="h-4 w-4 text-pine-700" aria-hidden />
                    Who it is for
                  </h3>
                  <ul className="mt-3 space-y-2 text-sm text-ink-muted">
                    {(course.requirements.length ? course.requirements : ["Anyone ready to work through the material"]).map(
                      (item) => (
                        <li key={item} className="flex items-start gap-2">
                          <span className="mt-2 h-1 w-1 shrink-0 rounded-full bg-pine-600" aria-hidden />
                          {item}
                        </li>
                      ),
                    )}
                  </ul>
                </div>
                <div className="rounded-2xl border border-line bg-surface p-5">
                  <h3 className="flex items-center gap-2 font-display text-lg">
                    <PlayCircle className="h-4 w-4 text-pine-700" aria-hidden />
                    How it runs
                  </h3>
                  <ul className="mt-3 space-y-2 text-sm text-ink-muted">
                    <li className="flex items-start gap-2">
                      <span className="mt-2 h-1 w-1 shrink-0 rounded-full bg-pine-600" aria-hidden />
                      Self-paced video, transcripts and downloadable resources per lesson
                    </li>
                    <li className="flex items-start gap-2">
                      <span className="mt-2 h-1 w-1 shrink-0 rounded-full bg-pine-600" aria-hidden />
                      Quizzes and graded exercises with reference solutions
                    </li>
                    <li className="flex items-start gap-2">
                      <span className="mt-2 h-1 w-1 shrink-0 rounded-full bg-pine-600" aria-hidden />
                      Progress tracking and a certificate at 100%
                    </li>
                    <li className="flex items-start gap-2">
                      <span className="mt-2 h-1 w-1 shrink-0 rounded-full bg-pine-600" aria-hidden />
                      Updated {course.lastUpdated} · taught in {course.language}
                    </li>
                  </ul>
                </div>
              </div>
            </div>

            {/* curriculum */}
            <div className="mt-12">
              <div className="flex flex-wrap items-end justify-between gap-3">
                <h2 className="font-display text-2xl">Curriculum</h2>
                {previewLesson ? (
                  <a
                    href={`/learn/${course.slug}?lesson=${previewLesson.id}`}
                    className="inline-flex items-center gap-1.5 text-sm font-semibold text-pine-700 transition hover:text-pine-800"
                  >
                    <PlayCircle className="h-4 w-4" aria-hidden />
                    Watch a free preview
                  </a>
                ) : null}
              </div>
              <div className="mt-4">
                <Curriculum
                  sections={curriculum.map((section) => ({
                    id: section.id,
                    title: section.title,
                    summary: section.summary,
                    lessons: section.lessons.map((lesson) => ({
                      id: lesson.id,
                      title: lesson.title,
                      kind: lesson.kind,
                      minutes: lesson.minutes,
                      isPreview: lesson.isPreview,
                    })),
                  }))}
                  courseSlug={course.slug}
                  enrollmentId={enrollment?.id ?? null}
                  defaultOpenCount={2}
                />
              </div>
            </div>

            {/* instructor */}
            <div className="mt-12 rounded-2xl border border-line bg-surface p-6">
              <div className="flex flex-wrap items-start gap-5">
                <Thumb
                  src={course.instructor.avatarUrl}
                  alt={course.instructor.name}
                  monogram={initials(course.instructor.name)}
                  className="h-24 w-24 shrink-0 rounded-2xl"
                />
                <div className="min-w-0 flex-1">
                  <p className="text-[11px] font-semibold tracking-[0.18em] text-pine-700 uppercase">Your instructor</p>
                  <h2 className="mt-1 font-display text-2xl">{course.instructor.name}</h2>
                  <p className="mt-1 text-sm text-ink-muted">
                    {course.instructor.headline} · {course.instructor.company} · {course.instructor.yearsTeaching} years
                    teaching
                  </p>
                  <p className="mt-3 max-w-2xl text-sm leading-relaxed text-ink-soft">{course.instructor.bio}</p>
                  <a
                    href={`/instructors/${course.instructor.slug}`}
                    className="mt-4 inline-flex items-center gap-1.5 text-sm font-semibold text-pine-700 transition hover:text-pine-800"
                  >
                    All courses by {course.instructor.name.split(" ")[0]}
                    <ArrowRight className="h-4 w-4" aria-hidden />
                  </a>
                </div>
              </div>
            </div>

            {/* reviews */}
            <div className="mt-12" id="reviews">
              <h2 className="font-display text-2xl">Student reviews</h2>
              <p className="mt-1 text-sm text-ink-muted">
                Last review {reviews[0] ? formatRelativeDate(reviews[0].createdAt) : "pending"}. Only verified
                purchases get a badge.
              </p>
              <div className="mt-6">
                <Reviews
                  courseId={course.id}
                  reviews={reviews.map((review) => ({
                    id: review.id,
                    authorName: review.authorName,
                    email: review.email,
                    rating: review.rating,
                    title: review.title,
                    body: review.body,
                    helpful: review.helpful,
                    verified: review.verified,
                    createdAt: review.createdAt.toISOString(),
                  }))}
                  distribution={distribution}
                  avg={course.ratingAvg}
                  learnerEmail={learnerEmail}
                />
              </div>
            </div>
          </div>

          {/* sticky purchase column */}
          <div className="hidden lg:block">
            <BuyPanel
              course={toCardData(course)}
              includes={course.includes}
              language={course.language}
              lastUpdated={course.lastUpdated}
              previewLessonId={previewLesson?.id ?? null}
              enrolled={Boolean(enrollment)}
            />
          </div>
        </div>

        {/* related */}
        {related.length > 0 ? (
          <div className="mt-20 border-t border-line pt-12">
            <div className="flex flex-wrap items-end justify-between gap-3">
              <div>
                <p className="text-[11px] font-semibold tracking-[0.2em] text-pine-700 uppercase">Pairs well with</p>
                <h2 className="mt-2 font-display text-[clamp(1.6rem,3vw,2.3rem)] leading-tight">
                  Learners who bought this also took
                </h2>
              </div>
              <Link
                href="/courses"
                className="group inline-flex items-center gap-2 text-sm font-semibold text-pine-700 transition hover:text-pine-800"
              >
                Full catalogue
                <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" aria-hidden />
              </Link>
            </div>
            <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {related.map((item, index) => (
                <Reveal key={item.id} delay={index * 70}>
                  <CourseCard course={toCardData(item)} />
                </Reveal>
              ))}
            </div>
          </div>
        ) : null}
      </section>
    </>
  );
}
