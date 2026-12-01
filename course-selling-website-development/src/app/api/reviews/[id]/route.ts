import { eq } from "drizzle-orm";
import { db } from "@/db";
import { markReviewHelpful, refreshCourseRating } from "@/lib/data";
import { reviews } from "@/db/schema";
import { enforceRateLimit } from "@/lib/rate-limit";
import { csrfGuard } from "@/lib/security";

export const dynamic = "force-dynamic";

export async function POST(_request: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  const reviewId = Number(id);
  if (!Number.isFinite(reviewId)) {
    return Response.json({ ok: false, error: "Bad review id." }, { status: 400 });
  }
  const [review] = await db.select().from(reviews).where(eq(reviews.id, reviewId)).limit(1);
  if (!review) return Response.json({ ok: false, error: "Review not found." }, { status: 404 });

  await markReviewHelpful(reviewId);
  return Response.json({ ok: true, helpful: review.helpful + 1 });
}

export async function DELETE(request: Request, context: { params: Promise<{ id: string }> }) {
  const blocked = csrfGuard(request) ?? enforceRateLimit(request, "adminWrite");
  if (blocked) return blocked;

  const { id } = await context.params;
  const reviewId = Number(id);
  const [review] = await db.select().from(reviews).where(eq(reviews.id, reviewId)).limit(1);
  if (!review) return Response.json({ ok: false, error: "Review not found." }, { status: 404 });
  await db.delete(reviews).where(eq(reviews.id, reviewId));
  await refreshCourseRating(review.courseId);
  return Response.json({ ok: true });
}
