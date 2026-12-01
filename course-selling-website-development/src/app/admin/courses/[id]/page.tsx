import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { asc } from "drizzle-orm";
import { db } from "@/db";
import { categories, instructors } from "@/db/schema";
import { AdminLogin } from "@/components/admin/AdminLogin";
import { CourseForm, type CourseFormInitial } from "@/components/admin/CourseForm";
import { curriculumToText } from "@/lib/curriculum";
import { ensureSeeded, getCourseForEditing } from "@/lib/data";
import { config } from "@/lib/config";
import { isAdmin } from "@/lib/session";

export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "Edit course" };

export default async function EditCoursePage({ params }: { params: Promise<{ id: string }> }) {
  if (!(await isAdmin())) return <AdminLogin adminEmail={config.adminEmail} adminPassword={config.adminPassword} />;

  const { id } = await params;
  const courseId = Number(id);
  if (!Number.isFinite(courseId)) notFound();

  await ensureSeeded();
  const detail = await getCourseForEditing(courseId);
  if (!detail) notFound();

  const [categoryRows, instructorRows] = await Promise.all([
    db.select().from(categories).orderBy(asc(categories.position)),
    db.select().from(instructors).orderBy(asc(instructors.name)),
  ]);

  const initial: CourseFormInitial = {
    id: detail.course.id,
    title: detail.course.title,
    slug: detail.course.slug,
    subtitle: detail.course.subtitle,
    description: detail.course.description,
    categoryId: detail.course.categoryId,
    instructorId: detail.course.instructorId,
    priceCents: detail.course.priceCents,
    listPriceCents: detail.course.listPriceCents,
    level: detail.course.level,
    language: detail.course.language,
    lastUpdated: detail.course.lastUpdated,
    thumbnailUrl: detail.course.thumbnailUrl,
    tags: detail.course.tags,
    outcomes: detail.course.outcomes,
    requirements: detail.course.requirements,
    includes: detail.course.includes,
    published: detail.course.published,
    featured: detail.course.featured,
    bestseller: detail.course.bestseller,
    curriculumText: curriculumToText(detail.curriculum),
    categoryName: detail.course.category.name,
    instructorName: detail.course.instructor.name,
  };

  return (
    <section className="mx-auto max-w-[86rem] px-4 py-10 sm:px-6 lg:px-8">
      <header className="mb-8 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="font-mono text-[11px] tracking-[0.2em] text-pine-700 uppercase">
            Catalogue / {detail.course.slug}
          </p>
          <h1 className="mt-2 max-w-2xl font-display text-[clamp(1.7rem,3.6vw,2.5rem)] leading-tight">
            {detail.course.title}
          </h1>
          <p className="mt-2 text-sm text-ink-muted">
            {detail.curriculum.length} sections ·{" "}
            {detail.curriculum.reduce((sum, section) => sum + section.lessons.length, 0)} lessons ·{" "}
            {detail.course.published ? "live in the catalogue" : "draft, hidden from the catalogue"}
          </p>
        </div>
        <a
          href={`/courses/${detail.course.slug}`}
          className="inline-flex items-center gap-1.5 rounded-full border border-line bg-surface px-4 py-2.5 text-sm font-semibold transition hover:border-ink"
        >
          View storefront page
        </a>
      </header>

      <CourseForm
        mode="edit"
        courseId={detail.course.id}
        categories={categoryRows.map((row) => ({ id: row.id, name: row.name }))}
        instructors={instructorRows.map((row) => ({ id: row.id, name: row.name }))}
        initial={initial}
      />
    </section>
  );
}
