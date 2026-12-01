import { eq } from "drizzle-orm";
import { db } from "@/db";
import { courses } from "@/db/schema";
import { writeCurriculum } from "@/lib/curriculum";
import { parseCoursePayload } from "@/lib/course-payload";
import { isAdmin } from "@/lib/session";
import { enforceRateLimit } from "@/lib/rate-limit";
import { csrfGuard, readJsonBody } from "@/lib/security";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const blocked = csrfGuard(request) ?? enforceRateLimit(request, "adminWrite");
  if (blocked) return blocked;

  if (!(await isAdmin())) {
    return Response.json({ ok: false, error: "Admin access required." }, { status: 401 });
  }
  const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;
  const { data, errors } = parseCoursePayload(body);
  if (errors.length) return Response.json({ ok: false, errors }, { status: 400 });

  const [slugClash] = await db.select({ id: courses.id }).from(courses).where(eq(courses.slug, data.slug)).limit(1);
  if (slugClash) {
    return Response.json({ ok: false, errors: [`A course already uses the slug “${data.slug}”.`] }, { status: 409 });
  }

  const [course] = await db.insert(courses).values(data).returning();
  const lessonCount = await writeCurriculum(course.id, String(body.curriculumText ?? ""));

  return Response.json({ ok: true, course, lessonCount });
}
