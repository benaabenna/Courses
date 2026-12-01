import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { BadgeCheck, GraduationCap, ShieldCheck } from "lucide-react";
import { db } from "@/db";
import { enrollments, lessons, lessonProgress, courses } from "@/db/schema";
import { eq, and } from "drizzle-orm";
import { config } from "@/lib/config";
import { formatDate } from "@/lib/format";
import { getLearnerEmail } from "@/lib/session";
import { Pill, Reveal, Thumb } from "@/components/ui";
import { PrintButton } from "@/components/PrintButton";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}): Promise<Metadata> {
  const { slug } = await params;
  const query = await searchParams;
  const email = await getLearnerEmail();
  const [course] = await db
    .select()
    .from(courses)
    .where(eq(courses.slug, slug))
    .limit(1);
  if (!course) return { title: "Certificate not found" };
  return {
    title: `Certificate of completion — ${course.title}`,
    robots: { index: false },
    openGraph: {
      title: `Certificate of completion — ${course.title}`,
      description: "Inkwell Academy",
    },
  };
}

export default async function CertificatePage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { slug } = await params;
  const query = await searchParams;
  const email = await getLearnerEmail();
  if (!email) notFound();

  const [course] = await db
    .select()
    .from(courses)
    .where(eq(courses.slug, slug))
    .limit(1);
  if (!course) notFound();

  const [enrollment] = await db
    .select()
    .from(enrollments)
    .where(and(eq(enrollments.courseId, course.id), eq(enrollments.email, email)))
    .limit(1);
  if (!enrollment) notFound();

  const allLessons = await db.select().from(lessons).where(eq(lessons.courseId, course.id));
  const completed = await db
    .select({ lessonId: lessonProgress.lessonId })
    .from(lessonProgress)
    .where(eq(lessonProgress.enrollmentId, enrollment.id));

  const completedIds = new Set(completed.map((row) => row.lessonId));
  const progressPct =
    allLessons.length === 0 ? 0 : Math.round((completedIds.size / allLessons.length) * 100);
  if (progressPct < 100) notFound();

  const lessonCount = allLessons.length;
  const totalMinutes = allLessons.reduce((sum, lesson) => sum + lesson.minutes, 0);

  return (
    <>
      <section className="border-b border-line bg-surface/70">
        <div className="mx-auto flex max-w-[86rem] items-center gap-4 px-4 py-4 sm:px-6 lg:px-8">
          <Link
            href={`/learn/${course.slug}`}
            className="inline-flex items-center gap-1.5 rounded-full border border-line px-3 py-1.5 text-xs font-semibold text-ink-soft transition hover:border-ink"
          >
            ← Back to course
          </Link>
          <span className="ml-auto hidden items-center gap-1.5 text-xs text-ink-muted sm:flex">
            <GraduationCap className="h-3.5 w-3.5" aria-hidden />
            Certificate of completion
          </span>
        </div>
      </section>

      <section className="mx-auto max-w-[86rem] px-4 py-12 sm:px-6 lg:px-8">
      <div className="grid lg:grid-cols-[1.15fr_0.85fr] gap-10">
        {/* certificate */}
        <article
          className="relative overflow-hidden rounded-3xl border border-line bg-paper shadow-[0_24px_60px_rgba(0,0,0,0.12)] p-8 lg:p-12 noise"
          style={{
            backgroundImage:
              "linear-gradient(90deg, #f6f5f0 0%, #ffffff 35%, #ffffff 100%), url('data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='160' height='160'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.85' numOctaves='3'/%3E%3C/filter%3E%3Crect width='160' height='160' filter='url(%23n)' opacity='0.55'/%3E%3C/svg%3E')",
          }}
        >
          <div className="grid-paper pointer-events-none absolute inset-0 opacity-40" />
          <div className="relative z-10">
            <div className="flex items-center justify-between mb-6">
              <div className="flex items-center gap-2">
                <ShieldCheck className="h-5 w-5 text-pine-700" aria-hidden />
                <span className="text-[11px] font-semibold tracking-[0.18em] text-pine-700 uppercase">
                  Inkwell Academy
                </span>
              </div>
              <div className="text-right">
                <span className="block text-[11px] font-semibold tracking-[0.18em] text-ink-muted uppercase">
                  Certificate of completion
                </span>
                <span className="font-mono text-xs text-ink-muted">
                  {slug}
                </span>
              </div>
            </div>

            <h1 className="mt-4 max-w-md font-display text-[clamp(1.8rem,3.2vw,2.6rem)] leading-[1.05] text-balance">
              This certificate is awarded to
            </h1>
            <h2 className="mt-2 text-[clamp(2rem,4.2vw,3.2rem)] font-display font-semibold leading-none text-pine-700">
              {enrollment.name || email.split("@")[0]}
            </h2>
            <p className="mt-6 text-sm leading-relaxed text-ink-soft">
              for successfully completing all <strong>{lessonCount}</strong> lessons of{" "}
              <em>{course.title}</em> — {formatDuration(totalMinutes)} of instruction, including quizzes,
              exercises and the final capstone.
            </p>

            <div className="mt-10 grid grid-cols-2 gap-6 border-t border-line pt-6">
              <div>
                <p className="text-[11px] font-semibold tracking-[0.16em] text-ink-muted uppercase">
                  Issued
                </p>
                <p className="mt-1 font-display text-lg text-ink">{formatDate(enrollment.createdAt)}</p>
              </div>
              <div className="text-right">
                <p className="text-[11px] font-semibold tracking-[0.16em] text-ink-muted uppercase">
                  Verification
                </p>
                <p className="mt-1 font-mono text-xs text-ink-soft">
                  inkwell.academy/certificate/{course.slug}
                </p>
              </div>
            </div>

            <div className="mt-10 flex justify-between items-end">
              <div>
                <p className="text-[10px] font-semibold tracking-[0.16em] text-ink-muted uppercase">
                  Director of Studies
                </p>
                <p className="mt-1 font-display text-sm text-ink">Inkwell Academy</p>
              </div>
              <div className="flex items-center gap-2 text-xs text-ink-muted">
                <BadgeCheck className="h-3 w-3" aria-hidden />
                Lifetime access · 30-day refund policy
              </div>
            </div>
          </div>
        </article>

        {/* actions */}
        <aside className="space-y-4">
          <div className="rounded-2xl border border-line bg-surface p-5">
            <p className="font-display text-xl">Your certificate</p>
            <p className="mt-2 text-sm leading-relaxed text-ink-muted">
              All {lessonCount} lessons complete — {Math.round(totalMinutes / 60)} hours of material.
              The certificate is permanent and can be verified by anyone using the link below.
            </p>
            <ul className="mt-5 space-y-3 text-sm">
              {[
                "Print or save as PDF using your browser",
                "Add the verification link to your résumé or LinkedIn",
                "Access never expires — lifetime ownership",
              ].map((item) => (
                <li key={item} className="flex items-start gap-2">
                  <BadgeCheck className="mt-0.5 h-4 w-4 shrink-0 text-pine-600" aria-hidden />
                  {item}
                </li>
              ))}
            </ul>
            <PrintButton label="Print / save as PDF" />
          </div>

          <div className="rounded-2xl border border-line bg-surface p-5">
            <p className="font-display text-lg">Share your achievement</p>
            <p className="mt-2 text-sm leading-relaxed text-ink-muted">
              Let people know you finished {course.title}. Use the verification link so
              employers and collaborators can confirm it.
            </p>
            <div className="mt-4 space-y-2">
              <button
                type="button"
                className="inline-flex w-full items-center justify-center gap-2 rounded-full border border-line px-4 py-2.5 text-sm font-semibold transition hover:border-ink"
              >
                <CopyIcon className="h-3.5 w-3.5" aria-hidden />
                Copy verification link
              </button>
              <a
                href={`https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(
                  `${config.storeUrl}/learn/certificate/${course.slug}`,
                )}`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex w-full items-center justify-center gap-2 rounded-full border border-line px-4 py-2.5 text-sm font-semibold transition hover:border-ink"
              >
                <LinkedInIcon className="h-3.5 w-3.5" aria-hidden />
                Share on LinkedIn
              </a>
            </div>
          </div>
        </aside>
      </div>

      {/* print-only verification footer */}
      <div className="print-only mt-8 flex items-center justify-between border-t border-line pt-4 text-[10px] text-ink-muted">
        <span>Inkwell Academy · Certificate of completion · {course.title}</span>
        <span>Verify at inkwell.academy/certificate/{course.slug}</span>
      </div>
    </section>
    </>
  );
}

function formatDuration(totalMinutes: number) {
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  if (hours === 0) return `${minutes}m`;
  if (minutes === 0) return `${hours}h`;
  return `${hours}h ${minutes}m`;
}

function PrintIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden>
      <polyline points="6 9 6 2 18 2 18 9" />
      <path d="M6 21H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h5a2 2 0 0 1 2 2" />
      <path d="M17 21h2a2 2 0 0 0 2-2v-5a2 2 0 0 0-2-2h-5" />
      <rect x="7" y="11" width="10" height="8" />
    </svg>
  );
}

function CopyIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden>
      <rect x="9" y="9" width="13" height="13" rx="2" ry="2" />
      <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
    </svg>
  );
}

function LinkedInIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden>
      <path d="M16 8a6 6 0 0 1 6 6v7h-4v-7a2 2 0 0 0-2-2 2 2 0 0 0-2 2v7h-4v-7a6 6 0 0 1 6-6z" />
      <rect x="2" y="9" width="4" height="12" />
      <circle cx="4" cy="4" r="2" />
    </svg>
  );
}
