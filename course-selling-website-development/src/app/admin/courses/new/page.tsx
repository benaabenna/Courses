import type { Metadata } from "next";
import { AdminLogin } from "@/components/admin/AdminLogin";
import { CourseForm } from "@/components/admin/CourseForm";
import { ensureSeeded } from "@/lib/data";
import { config } from "@/lib/config";
import { isAdmin } from "@/lib/session";
import { db } from "@/db";
import { categories, instructors } from "@/db/schema";
import { asc } from "drizzle-orm";

export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "New course" };

export default async function NewCoursePage() {
  if (!(await isAdmin())) return <AdminLogin adminEmail={config.adminEmail} adminPassword={config.adminPassword} />;

  await ensureSeeded();
  const [categoryRows, instructorRows] = await Promise.all([
    db.select().from(categories).orderBy(asc(categories.position)),
    db.select().from(instructors).orderBy(asc(instructors.name)),
  ]);

  return (
    <section className="mx-auto max-w-[86rem] px-4 py-10 sm:px-6 lg:px-8">
      <header className="mb-8">
        <p className="font-mono text-[11px] tracking-[0.2em] text-pine-700 uppercase">Catalogue / new</p>
        <h1 className="mt-2 font-display text-[clamp(1.9rem,4vw,2.8rem)] leading-tight">Create a course</h1>
        <p className="mt-2 max-w-2xl text-sm leading-relaxed text-ink-muted">
          Fill in the basics, price it, then paste the curriculum in the compact format. The preview on the right
          shows exactly how the card will look in the catalogue.
        </p>
      </header>

      <CourseForm
        mode="create"
        categories={categoryRows.map((row) => ({ id: row.id, name: row.name }))}
        instructors={instructorRows.map((row) => ({ id: row.id, name: row.name }))}
      />
    </section>
  );
}
