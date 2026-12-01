import type { Metadata } from "next";
import Link from "next/link";
import { Package } from "lucide-react";
import { AdminLogin } from "@/components/admin/AdminLogin";
import { CoursesTable, type AdminCourse } from "@/components/admin/CoursesTable";
import { EmptyState } from "@/components/ui";
import { listAllCourses } from "@/lib/data";
import { config } from "@/lib/config";
import { isAdmin } from "@/lib/session";

export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "Courses" };

export default async function AdminCoursesPage() {
  if (!(await isAdmin())) return <AdminLogin adminEmail={config.adminEmail} adminPassword={config.adminPassword} />;

  const courses = await listAllCourses();

  const rows: AdminCourse[] = courses.map((course) => ({
    id: course.id,
    slug: course.slug,
    title: course.title,
    priceCents: course.priceCents,
    listPriceCents: course.listPriceCents,
    published: course.published,
    featured: course.featured,
    bestseller: course.bestseller,
    ratingAvg: course.ratingAvg,
    ratingCount: course.ratingCount,
    studentCount: course.studentCount,
    lessonCount: course.lessonCount,
    totalMinutes: course.totalMinutes,
    thumbnailUrl: course.thumbnailUrl,
    categoryName: course.category.name,
    instructorName: course.instructor.name,
    createdAt: course.createdAt.toISOString(),
  }));

  const live = rows.filter((row) => row.published).length;

  return (
    <section className="mx-auto max-w-[86rem] px-4 py-10 sm:px-6 lg:px-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="flex items-center gap-2 font-mono text-[11px] tracking-[0.2em] text-pine-700 uppercase">
            <Package className="h-3.5 w-3.5" aria-hidden />
            Catalogue management
          </p>
          <h1 className="mt-2 font-display text-[clamp(1.9rem,4vw,2.8rem)] leading-tight">Courses</h1>
          <p className="mt-2 max-w-2xl text-sm leading-relaxed text-ink-muted">
            {rows.length} courses in the database, {live} live in the catalogue. Publish, feature, edit pricing or
            rebuild a curriculum from here — changes are written straight to Postgres.
          </p>
        </div>
        <Link
          href="/courses"
          className="inline-flex items-center gap-1.5 rounded-full border border-line bg-surface px-4 py-2.5 text-sm font-semibold transition hover:border-ink"
        >
          See the storefront
        </Link>
      </div>

      <div className="mt-8">
        {rows.length === 0 ? (
          <EmptyState
            icon={<Package className="h-5 w-5" aria-hidden />}
            title="No courses yet"
            message="Create your first course to see it appear in the catalogue, on the home page and in search."
            action={
              <Link
                href="/admin/courses/new"
                className="rounded-full bg-pine-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-pine-700"
              >
                Create a course
              </Link>
            }
          />
        ) : (
          <CoursesTable courses={rows} />
        )}
      </div>
    </section>
  );
}
