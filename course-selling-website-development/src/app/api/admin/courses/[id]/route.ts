import { eq } from "drizzle-orm";
import { db } from "@/db";
import { courses } from "@/db/schema";
import { writeCurriculum } from "@/lib/curriculum";
import { parseCoursePayload } from "@/lib/course-payload";
import { isAdmin } from "@/lib/session";
import { enforceRateLimit } from "@/lib/rate-limit";
import { csrfGuard, readJsonBody } from "@/lib/security";

export const dynamic = "force-dynamic";

export async function PATCH(request: Request, context: { params: Promise<{ id: string }> }) {
  const blocked = csrfGuard(request) ?? enforceRateLimit(request, "adminWrite");
  if (blocked) return blocked;

  if (!(await isAdmin())) {
    return Response.json({ ok: false, error: "Admin access required." }, { status: 401 });
  }
  const { id } = await context.params;
  const courseId = Number(id);
  const [existing] = await db.select().from(courses).where(eq(courses.id, courseId)).limit(1);
  if (!existing) return Response.json({ ok: false, errors: ["Course not found."] }, { status: 404 });

  const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;
  const { data, errors } = parseCoursePayload(body);
  if (errors.length) return Response.json({ ok: false, errors }, { status: 400 });

  const [clash] = await db.select({ id: courses.id }).from(courses).where(eq(courses.slug, data.slug)).limit(1);
  if (clash && clash.id !== courseId) {
    return Response.json({ ok: false, errors: [`Another course already uses the slug “${data.slug}”.`] }, { status: 409 });
  }

  const [updated] = await db.update(courses).set(data).where(eq(courses.id, courseId)).returning();

  const curriculumText = String(body.curriculumText ?? "").trim();
  const lessonCount = curriculumText ? await writeCurriculum(courseId, curriculumText) : null;

  return Response.json({ ok: true, course: updated, lessonCount });
}

export async function DELETE(request: Request, context: { params: Promise<{ id: string }> }) {
  const blocked = csrfGuard(request) ?? enforceRateLimit(request, "adminWrite");
  if (blocked) return blocked;

  if (!(await isAdmin())) {
    return Response.json({ ok: false, error: "Admin access required." }, { status: 401 });
  }
  const { id } = await context.params;
  const courseId = Number(id);
  const [existing] = await db.select().from(courses).where(eq(courses.id, courseId)).limit(1);
  if (!existing) return Response.json({ ok: false, error: "Course not found." }, { status: 404 });

  await db.delete(courses).where(eq(courses.id, courseId));
  return Response.json({ ok: true, deleted: existing.title });
}
