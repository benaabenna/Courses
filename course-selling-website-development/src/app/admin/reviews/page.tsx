import type { Metadata } from "next";
import { Star } from "lucide-react";
import { AdminLogin } from "@/components/admin/AdminLogin";
import { ReviewsTable, type AdminReview } from "@/components/admin/ReviewsTable";
import { listAllReviews } from "@/lib/data";
import { config } from "@/lib/config";
import { isAdmin } from "@/lib/session";

export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "Reviews" };

export default async function AdminReviewsPage() {
  if (!(await isAdmin())) return <AdminLogin adminEmail={config.adminEmail} adminPassword={config.adminPassword} />;

  const rows = await listAllReviews();
  const reviews: AdminReview[] = rows.map(({ review, course }) => ({
    id: review.id,
    authorName: review.authorName,
    email: review.email,
    rating: review.rating,
    title: review.title,
    body: review.body,
    helpful: review.helpful,
    createdAt: review.createdAt.toISOString(),
    courseTitle: course.title,
    courseSlug: course.slug,
  }));

  const lowRated = reviews.filter((review) => review.rating <= 3).length;

  return (
    <section className="mx-auto max-w-[86rem] px-4 py-10 sm:px-6 lg:px-8">
      <header className="mb-8">
        <p className="flex items-center gap-2 font-mono text-[11px] tracking-[0.2em] text-pine-700 uppercase">
          <Star className="h-3.5 w-3.5" aria-hidden />
          Moderation
        </p>
        <h1 className="mt-2 font-display text-[clamp(1.9rem,4vw,2.8rem)] leading-tight">Reviews</h1>
        <p className="mt-2 max-w-2xl text-sm leading-relaxed text-ink-muted">
          {reviews.length} reviews on the platform, {lowRated} at three stars or below. Removing a review recalculates
          that course&apos;s average rating immediately.
        </p>
      </header>

      <ReviewsTable reviews={reviews} />
    </section>
  );
}
