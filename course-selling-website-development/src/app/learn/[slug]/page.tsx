import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, GraduationCap, Info } from "lucide-react";
import { LessonStage } from "@/components/learn/LessonStage";
import { LearnerSignIn } from "@/components/learn/LearnerSignIn";
import { getLearningCourse } from "@/lib/data";
import { getLearnerEmail } from "@/lib/session";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const data = await getLearningCourse(slug, (await getLearnerEmail()) ?? "");
  if (!data) return { title: "Course not found" };
  return {
    title: `Learn: ${data.course.title}`,
    robots: { index: false },
  };
}

export default async function LearnCoursePage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { slug } = await params;
  const query = await searchParams;
  const email = await getLearnerEmail();
  const data = await getLearningCourse(slug, email ?? "");
  if (!data) notFound();

  const { course, curriculum, enrollment, completed } = data;
  const flat = curriculum.flatMap((section) => section.lessons);
  const lessonParam = Number(Array.isArray(query.lesson) ? query.lesson[0] : query.lesson);
  const currentLessonId =
    flat.find((lesson) => lesson.id === lessonParam)?.id ??
    flat.find((lesson) => !completed.has(lesson.id))?.id ??
    flat[0]?.id ??
    0;

  const sections = curriculum.map((section) => ({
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
  }));

  return (
    <>
      <div className="border-b border-line bg-surface/70">
        <div className="mx-auto flex max-w-[86rem] flex-wrap items-center gap-4 px-4 py-4 sm:px-6 lg:px-8">
          <Link
            href="/learn"
            className="inline-flex items-center gap-1.5 rounded-full border border-line px-3 py-1.5 text-xs font-semibold text-ink-soft transition hover:border-ink"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden />
            My learning
          </Link>
          <nav aria-label="Breadcrumb" className="text-xs text-ink-muted">
            <Link href="/courses" className="hover:text-pine-700">
              Catalogue
            </Link>
            <span className="mx-1.5" aria-hidden>
              /
            </span>
            <Link href={`/courses/${course.slug}`} className="hover:text-pine-700">
              {course.title}
            </Link>
          </nav>
          <span className="ml-auto hidden items-center gap-1.5 text-xs text-ink-muted sm:flex">
            <GraduationCap className="h-3.5 w-3.5" aria-hidden />
            {enrollment ? `Enrolled as ${enrollment.email}` : "Preview mode"}
          </span>
        </div>
      </div>

      <section className="mx-auto max-w-[86rem] px-4 py-8 sm:px-6 lg:px-8">
        <LessonStage
          courseSlug={course.slug}
          courseTitle={course.title}
          thumbnailUrl={course.thumbnailUrl}
          sections={sections}
          currentLessonId={currentLessonId}
          enrollmentId={enrollment?.id ?? null}
          completedIds={[...completed]}
          learnerName={enrollment?.name || email || "Learner"}
        />

        {!enrollment ? (
          <div className="mt-6 grid gap-4 rounded-2xl border border-amber-brand/30 bg-[#fdf4e6] p-5 lg:grid-cols-[1fr_auto] lg:items-center">
            <div>
              <p className="flex items-center gap-2 text-sm font-semibold text-amber-brand">
                <Info className="h-4 w-4" aria-hidden />
                {email ? "You are not enrolled in this course yet" : "Sign in to unlock the full course"}
              </p>
              <p className="mt-1 text-sm leading-relaxed text-ink-soft">
                {email
                  ? `Nothing is enrolled for ${email} on this course. Free preview lessons are still playable — enrol to save progress, unlock exercises and earn the certificate.`
                  : "The opening lesson above is free. Sign in with your enrolment email to unlock the rest and save progress."}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <Link
                href={`/courses/${course.slug}`}
                className="inline-flex items-center rounded-full bg-ink px-4 py-2.5 text-sm font-semibold text-paper transition hover:bg-pine-700"
              >
                {email ? "Enrol in this course" : "View course & pricing"}
              </Link>
              {!email ? (
                <div className="w-full max-w-xs lg:w-auto">
                  <LearnerSignIn compact />
                </div>
              ) : null}
            </div>
          </div>
        ) : null}
      </section>
    </>
  );
}
