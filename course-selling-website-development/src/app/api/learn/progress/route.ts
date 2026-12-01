import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import { toggleLessonProgress } from "@/lib/data";
import { enrollments } from "@/db/schema";
import { enforceRateLimit } from "@/lib/rate-limit";
import { csrfGuard, readJsonBody } from "@/lib/security";
import { getLearnerEmail } from "@/lib/session";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const blocked = csrfGuard(request) ?? enforceRateLimit(request, "progress");
  if (blocked) return blocked;

  const parsed = await readJsonBody<{ enrollmentId?: number; lessonId?: number; completed?: boolean }>(request);
  if (!parsed) return Response.json({ ok: false, error: "Malformed request." }, { status: 400 });
  const body = parsed;

  const enrollmentId = Number(body.enrollmentId);
  const lessonId = Number(body.lessonId);
  const email = await getLearnerEmail();

  if (!Number.isFinite(enrollmentId) || !Number.isFinite(lessonId)) {
    return Response.json({ ok: false, error: "Missing enrollment or lesson." }, { status: 400 });
  }
  if (!email) {
    return Response.json({ ok: false, error: "Sign in with your learner email first." }, { status: 401 });
  }

  const [enrollment] = await db
    .select()
    .from(enrollments)
    .where(and(eq(enrollments.id, enrollmentId), eq(enrollments.email, email)))
    .limit(1);
  if (!enrollment) {
    return Response.json({ ok: false, error: "That enrolment belongs to another learner." }, { status: 403 });
  }

  const result = await toggleLessonProgress(enrollmentId, lessonId, Boolean(body.completed));
  return Response.json({
    ok: true,
    ...result,
    progressPct: result.total ? Math.round((result.completed / result.total) * 100) : 0,
  });
}
