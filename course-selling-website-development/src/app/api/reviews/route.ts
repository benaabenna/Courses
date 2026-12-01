import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import { addReview } from "@/lib/data";
import { courses, enrollments, reviews } from "@/db/schema";
import { enforceRateLimit } from "@/lib/rate-limit";
import { clampText, csrfGuard, normalizeEmail, readJsonBody } from "@/lib/security";
import { isEmail } from "@/lib/session";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const blocked = csrfGuard(request) ?? enforceRateLimit(request, "review");
  if (blocked) return blocked;

  const parsed = await readJsonBody<Record<string, unknown>>(request);
  if (!parsed) return Response.json({ ok: false, errors: ["Malformed or oversized request."] }, { status: 400 });

  const body = parsed as {
    courseId?: number;
    email?: string;
    authorName?: string;
    rating?: number;
    title?: string;
    body?: string;
  };

  const courseId = Number(body.courseId);
  const email = normalizeEmail(body.email);
  const authorName = clampText(body.authorName, 80);
  const rating = Number(body.rating);
  const title = clampText(body.title, 140);
  const text = clampText(body.body, 2000);

  const errors: string[] = [];
  if (!Number.isFinite(courseId)) errors.push("Missing course.");
  if (!isEmail(email)) errors.push("Enter the email you used to enrol.");
  if (authorName.length < 2) errors.push("Add the name to show with your review.");
  if (!Number.isInteger(rating) || rating < 1 || rating > 5) errors.push("Pick a star rating between 1 and 5.");
  if (title.length < 4) errors.push("Give your review a short headline.");
  if (text.length < 25) errors.push("Reviews need at least 25 characters — tell us what changed.");
  if (errors.length) return Response.json({ ok: false, errors }, { status: 400 });

  const [course] = await db.select({ id: courses.id }).from(courses).where(eq(courses.id, courseId)).limit(1);
  if (!course) return Response.json({ ok: false, errors: ["That course no longer exists."] }, { status: 404 });

  const [existing] = await db
    .select({ id: reviews.id })
    .from(reviews)
    .where(and(eq(reviews.courseId, courseId), eq(reviews.email, email)))
    .limit(1);
  if (existing) {
    return Response.json(
      { ok: false, errors: ["You have already reviewed this course with that email."] },
      { status: 409 },
    );
  }

  const [enrolled] = await db
    .select({ id: enrollments.id })
    .from(enrollments)
    .where(and(eq(enrollments.courseId, courseId), eq(enrollments.email, email)))
    .limit(1);

  const review = await addReview({ courseId, email, authorName, rating, title, body: text });
  return Response.json({ ok: true, review, verified: Boolean(enrolled) });
}
