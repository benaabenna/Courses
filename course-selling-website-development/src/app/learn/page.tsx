import type { Metadata } from "next";
import Link from "next/link";
import {
  ArrowRight,
  Award,
  BookOpen,
  Clock,
  Flame,
  GraduationCap,
  Sparkles,
} from "lucide-react";
import { CourseCard } from "@/components/CourseCard";
import { toCardData } from "@/lib/course-card";
import { DemoLearnerButton, LearnerSignIn } from "@/components/learn/LearnerSignIn";
import { EmptyState, ProgressRing, Reveal, Thumb } from "@/components/ui";
import { getEnrollments, getFeaturedCourses } from "@/lib/data";
import { formatDuration, formatRelativeDate, initials } from "@/lib/format";
import { getLearnerEmail } from "@/lib/session";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "My learning",
  description: "Your Inkwell Academy library — enrolled courses, lesson progress, streaks and certificates.",
};

export default async function LearnPage() {
  const email = await getLearnerEmail();
  const [enrollments, featured] = await Promise.all([
    email ? getEnrollments(email) : Promise.resolve([]),
    getFeaturedCourses(3),
  ]);

  const totalLessons = enrollments.reduce((sum, item) => sum + item.lessonCount, 0);
  const completedLessons = enrollments.reduce((sum, item) => sum + item.completedLessons, 0);
  const completedCourses = enrollments.filter((item) => item.progressPct === 100).length;
  const minutesWatched = Math.round((completedLessons / Math.max(1, totalLessons)) * enrollments.reduce((sum, item) => sum + item.totalMinutes, 0));
  const inProgress = [...enrollments]
    .filter((item) => item.progressPct > 0 && item.progressPct < 100)
    .sort((a, b) => b.progressPct - a.progressPct)[0];
  const learnerName = enrollments[0]?.enrollment.name || "Learner";
  const enrolledIds = new Set(enrollments.map((item) => item.course.id));
  const recommendations = featured.filter((course) => !enrolledIds.has(course.id)).slice(0, 3);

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
            <span className="text-ink-soft">My learning</span>
          </nav>
          <div className="mt-4 flex flex-wrap items-end justify-between gap-6">
            <div>
              <h1 className="font-display text-[clamp(2.1rem,4.6vw,3.2rem)] leading-[1.03]">
                {email ? (
                  <>
                    Welcome back, <span className="text-pine-700">{learnerName.split(" ")[0]}</span>.
                  </>
                ) : (
                  <>
                    Your library, <span className="text-pine-700">one email away.</span>
                  </>
                )}
              </h1>
              <p className="mt-3 max-w-xl text-sm leading-relaxed text-ink-muted">
                {email
                  ? "Pick up the last lesson you opened, track progress per course and collect certificates as you finish."
                  : "Enrolments are keyed to the email you used at checkout. Sign in to see progress, or explore with the demo learner."}
              </p>
            </div>
            {email && enrollments.length > 0 ? (
              <dl className="grid grid-cols-2 gap-x-8 gap-y-4 sm:grid-cols-4">
                {[
                  { label: "Courses", value: String(enrollments.length), icon: BookOpen },
                  { label: "Lessons done", value: `${completedLessons}/${totalLessons}`, icon: GraduationCap },
                  { label: "Time learned", value: formatDuration(minutesWatched), icon: Clock },
                  { label: "Certificates", value: String(completedCourses), icon: Award },
                ].map((stat) => (
                  <div key={stat.label}>
                    <dt className="flex items-center gap-1.5 text-[10px] font-semibold tracking-[0.16em] text-ink-muted uppercase">
                      <stat.icon className="h-3.5 w-3.5" aria-hidden />
                      {stat.label}
                    </dt>
                    <dd className="mt-1 font-display text-2xl">{stat.value}</dd>
                  </div>
                ))}
              </dl>
            ) : null}
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-[86rem] px-4 py-10 sm:px-6 lg:px-8">
        {!email ? (
          <div className="grid gap-10 lg:grid-cols-[1fr_1fr] lg:items-start">
            <LearnerSignIn />
            <div className="rounded-2xl border border-line bg-surface p-6">
              <h2 className="flex items-center gap-2 font-display text-xl">
                <Sparkles className="h-4 w-4 text-amber-brand" aria-hidden />
                Start with something short
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-ink-muted">
                These are the three courses students finish most often. Each one is under fifteen hours and includes
                exercises, resources and a certificate.
              </p>
              <div className="mt-5 space-y-4">
                {featured.map((course) => (
                  <Link
                    key={course.id}
                    href={`/courses/${course.slug}`}
                    className="card-lift flex items-center gap-4 rounded-xl border border-line bg-paper/50 p-3"
                  >
                    <Thumb
                      src={course.thumbnailUrl}
                      alt=""
                      monogram={initials(course.title)}
                      className="h-14 w-20 shrink-0 rounded-lg"
                    />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-semibold">{course.title}</p>
                      <p className="mt-0.5 text-xs text-ink-muted">
                        {formatDuration(course.totalMinutes)} · {course.lessonCount} lessons · $
                        {(course.priceCents / 100).toFixed(0)}
                      </p>
                    </div>
                    <ArrowRight className="h-4 w-4 shrink-0 text-ink-muted" aria-hidden />
                  </Link>
                ))}
              </div>
            </div>
          </div>
        ) : enrollments.length === 0 ? (
          <div className="space-y-10">
            <LearnerSignIn compact currentEmail={email} />
            <EmptyState
              icon={<GraduationCap className="h-5 w-5" aria-hidden />}
              title="No enrolments on this address yet"
              message={`Nothing is enrolled under ${email}. Buy a course and it will appear here instantly, or switch to the demo learner to see how progress tracking works.`}
              action={
                <>
                  <Link
                    href="/courses"
                    className="rounded-full bg-ink px-4 py-2 text-sm font-semibold text-paper transition hover:bg-pine-700"
                  >
                    Browse the catalogue
                  </Link>
                  <DemoLearnerButton />
                </>
              }
            />
          </div>
        ) : (
          <div className="space-y-10">
            <LearnerSignIn compact currentEmail={email} />

            {inProgress ? (
              <Reveal>
                <div className="noise relative overflow-hidden rounded-3xl border border-line bg-ink text-paper">
                  <div className="grid-paper pointer-events-none absolute inset-0 opacity-60" />
                  <div className="relative grid gap-6 p-7 lg:grid-cols-[auto_1fr_auto] lg:items-center">
                    <ProgressRing percent={inProgress.progressPct} size={96} stroke={7}>
                      <span className="font-display text-lg">{inProgress.progressPct}%</span>
                    </ProgressRing>
                    <div className="min-w-0">
                      <p className="flex items-center gap-2 text-[11px] font-semibold tracking-[0.18em] text-pine-200 uppercase">
                        <Flame className="h-3.5 w-3.5" aria-hidden />
                        Continue where you left off
                      </p>
                      <h2 className="mt-2 font-display text-[clamp(1.5rem,3vw,2.2rem)] leading-tight">
                        {inProgress.course.title}
                      </h2>
                      <p className="mt-2 text-sm text-pine-100/75">
                        {inProgress.completedLessons} of {inProgress.lessonCount} lessons done
                        {inProgress.lastActivity ? ` · last studied ${formatRelativeDate(inProgress.lastActivity)}` : ""}
                      </p>
                    </div>
                    <Link
                      href={`/learn/${inProgress.course.slug}`}
                      className="group inline-flex items-center justify-center gap-2 rounded-full bg-pine-500 px-5 py-3 text-sm font-semibold text-white transition hover:bg-pine-400"
                    >
                      Resume course
                      <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" aria-hidden />
                    </Link>
                  </div>
                </div>
              </Reveal>
            ) : null}

            <div>
              <h2 className="font-display text-2xl">Your courses</h2>
              <ul className="mt-5 grid gap-5 md:grid-cols-2 xl:grid-cols-3">
                {enrollments.map((item, index) => (
                  <Reveal key={item.enrollment.id} delay={index * 60} as="li">
                    <article className="card-lift flex h-full flex-col overflow-hidden rounded-2xl border border-line bg-surface">
                      <Link href={`/learn/${item.course.slug}`} className="relative block aspect-[16/9] overflow-hidden">
                        <Thumb
                          src={item.course.thumbnailUrl}
                          alt=""
                          monogram={initials(item.course.title)}
                          className="h-full w-full"
                          imgClassName="transition-transform duration-700 hover:scale-105"
                        />
                        <span className="absolute inset-x-0 bottom-0 h-1 bg-white/20">
                          <span
                            className="block h-full bg-pine-300 transition-[width] duration-700"
                            style={{ width: `${item.progressPct}%` }}
                          />
                        </span>
                        {item.progressPct === 100 ? (
                          <span className="absolute left-3 top-3 inline-flex items-center gap-1 rounded-full bg-amber-brand px-2.5 py-1 text-[10px] font-bold tracking-wide text-white uppercase">
                            <Award className="h-3 w-3" aria-hidden />
                            Completed
                          </span>
                        ) : null}
                      </Link>
                      <div className="flex flex-1 flex-col p-4">
                        <p className="text-[11px] font-semibold tracking-wide text-pine-700 uppercase">
                          {item.course.category.name}
                        </p>
                        <h3 className="mt-1 font-display text-lg leading-snug">
                          <Link href={`/learn/${item.course.slug}`} className="rule-underline">
                            {item.course.title}
                          </Link>
                        </h3>
                        <p className="mt-2 text-xs text-ink-muted">
                          {item.completedLessons}/{item.lessonCount} lessons · {formatDuration(item.totalMinutes)}
                          {item.lastActivity ? ` · ${formatRelativeDate(item.lastActivity)}` : " · not started"}
                        </p>
                        <div className="mt-4 flex items-center justify-between border-t border-line pt-3">
                          <ProgressRing percent={item.progressPct} size={44} stroke={4} />
                          {item.progressPct === 100 ? (
                            <Link
                              href={`/learn/certificate/${item.course.slug}`}
                              className="inline-flex items-center gap-1.5 rounded-full bg-amber-brand px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-amber-brand/90"
                            >
                              <GraduationCap className="h-3.5 w-3.5" aria-hidden />
                              View certificate
                            </Link>
                          ) : (
                            <Link
                              href={`/learn/${item.course.slug}`}
                              className="inline-flex items-center gap-1.5 rounded-full bg-ink px-3.5 py-2 text-xs font-semibold text-paper transition hover:bg-pine-700"
                            >
                              {item.progressPct === 0 ? "Start course" : item.progressPct === 100 ? "Review course" : "Continue"}
                              <ArrowRight className="h-3.5 w-3.5" aria-hidden />
                            </Link>
                          )}
                        </div>
                      </div>
                    </article>
                  </Reveal>
                ))}
              </ul>
            </div>

            {recommendations.length > 0 ? (
              <div className="border-t border-line pt-10">
                <div className="flex flex-wrap items-end justify-between gap-3">
                  <h2 className="font-display text-2xl">Next in your faculty</h2>
                  <Link
                    href="/courses"
                    className="group inline-flex items-center gap-2 text-sm font-semibold text-pine-700 transition hover:text-pine-800"
                  >
                    Full catalogue
                    <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" aria-hidden />
                  </Link>
                </div>
                <div className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
                  {recommendations.map((course, index) => (
                    <Reveal key={course.id} delay={index * 70}>
                      <CourseCard course={toCardData(course)} />
                    </Reveal>
                  ))}
                </div>
              </div>
            ) : null}
          </div>
        )}
      </section>
    </>
  );
}
