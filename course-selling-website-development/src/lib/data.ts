import { and, asc, desc, eq, inArray, sql } from "drizzle-orm";
import { db } from "@/db";
import { seedDatabase, syncCatalog } from "@/db/seed";
import { notifyOrderPaid } from "@/lib/email";
import { computeCartPricing } from "@/lib/pricing";
import {
  categories,
  coupons,
  courses,
  enrollments,
  instructors,
  lessons,
  lessonProgress,
  orderItems,
  orders,
  reviews,
  sections,
  type Category,
  type Course,
  type Instructor,
  type Lesson,
  type Review,
  type Section,
} from "@/db/schema";

/* ------------------------------------------------------------------ */
/* seeding guard                                                       */
/* ------------------------------------------------------------------ */

const globalForSeed = globalThis as typeof globalThis & {
  __inkwellSeed?: Promise<{ seeded: boolean; courses: number }>;
};

export function ensureSeeded() {
  if (!globalForSeed.__inkwellSeed) {
    globalForSeed.__inkwellSeed = (async () => {
      try {
        const result = await seedDatabase();
        if (!result.seeded) {
          // catalogue already present: apply new prices and add new courses
          await syncCatalog();
        }
        await markSectionOpenersPreviewable();
        return result;
      } catch (error) {
        console.error("[inkwell] seed failed", error);
        return { seeded: false, courses: 0 };
      }
    })();
  }
  return globalForSeed.__inkwellSeed;
}

/** The first lesson of every section is free to watch, so previews are visible. */
async function markSectionOpenersPreviewable() {
  await db.execute(sql`
    update lessons
    set is_preview = true
    where id in (
      select distinct on (section_id) id
      from lessons
      order by section_id, position
    )
  `);
}

/* ------------------------------------------------------------------ */
/* shared shapes                                                       */
/* ------------------------------------------------------------------ */

export type CourseWithRelations = Course & {
  category: Category;
  instructor: Instructor;
};

export type CourseCard = CourseWithRelations & {
  lessonCount: number;
  totalMinutes: number;
  studentCount: number;
  reviewCount: number;
  sectionCount: number;
};

export type CourseFilters = {
  q?: string;
  category?: string;
  level?: string;
  instructor?: string;
  maxPrice?: number;
  minRating?: number;
  sort?: string;
  featured?: boolean;
  page?: number;
  pageSize?: number;
};

/* ------------------------------------------------------------------ */
/* stats                                                               */
/* ------------------------------------------------------------------ */

async function getStatsMaps() {
  await ensureSeeded();
  const lessonRows = await db
    .select({
      courseId: lessons.courseId,
      count: sql<number>`count(*)::int`,
      minutes: sql<number>`coalesce(sum(${lessons.minutes}), 0)::int`,
    })
    .from(lessons)
    .groupBy(lessons.courseId);

  const sectionRows = await db
    .select({ courseId: sections.courseId, count: sql<number>`count(*)::int` })
    .from(sections)
    .groupBy(sections.courseId);

  const studentRows = await db
    .select({ courseId: enrollments.courseId, count: sql<number>`count(*)::int` })
    .from(enrollments)
    .groupBy(enrollments.courseId);

  const reviewRows = await db
    .select({ courseId: reviews.courseId, count: sql<number>`count(*)::int` })
    .from(reviews)
    .groupBy(reviews.courseId);

  const toMap = (rows: { courseId: number; count: number; minutes?: number }[]) =>
    new Map(rows.map((row) => [row.courseId, row]));

  return {
    lessons: toMap(lessonRows),
    sections: toMap(sectionRows),
    students: toMap(studentRows),
    reviews: toMap(reviewRows),
  };
}

function decorate(course: CourseWithRelations, stats: Awaited<ReturnType<typeof getStatsMaps>>): CourseCard {
  return {
    ...course,
    lessonCount: stats.lessons.get(course.id)?.count ?? 0,
    totalMinutes: stats.lessons.get(course.id)?.minutes ?? 0,
    sectionCount: stats.sections.get(course.id)?.count ?? 0,
    studentCount: stats.students.get(course.id)?.count ?? 0,
    reviewCount: stats.reviews.get(course.id)?.count ?? 0,
  };
}

async function fetchCourseRows() {
  await ensureSeeded();
  return db
    .select({ course: courses, category: categories, instructor: instructors })
    .from(courses)
    .innerJoin(categories, eq(categories.id, courses.categoryId))
    .innerJoin(instructors, eq(instructors.id, courses.instructorId))
    .where(eq(courses.published, true));
}

/* ------------------------------------------------------------------ */
/* catalog                                                             */
/* ------------------------------------------------------------------ */

export async function searchCourses(filters: CourseFilters) {
  const rows = await fetchCourseRows();
  const stats = await getStatsMaps();
  let items = rows
    .map((row) => decorate({ ...row.course, category: row.category, instructor: row.instructor }, stats))
    .filter((course) => course.published);

  const query = filters.q?.trim().toLowerCase();
  if (query) {
    items = items.filter((course) =>
      [course.title, course.subtitle, course.description, course.instructor.name, ...course.tags]
        .join(" ")
        .toLowerCase()
        .includes(query),
    );
  }
  if (filters.category && filters.category !== "all") {
    items = items.filter((course) => course.category.slug === filters.category);
  }
  if (filters.level && filters.level !== "all") {
    items = items.filter((course) => course.level === filters.level);
  }
  if (filters.instructor && filters.instructor !== "all") {
    items = items.filter((course) => course.instructor.slug === filters.instructor);
  }
  const maxPrice = filters.maxPrice;
  if (typeof maxPrice === "number" && maxPrice > 0) {
    items = items.filter((course) => course.priceCents <= maxPrice * 100);
  }
  const minRating = filters.minRating;
  if (typeof minRating === "number" && minRating > 0) {
    items = items.filter((course) => course.ratingAvg >= minRating * 10);
  }
  if (filters.featured) {
    items = items.filter((course) => course.featured);
  }

  const sort = filters.sort ?? "popular";
  const sorters: Record<string, (a: CourseCard, b: CourseCard) => number> = {
    popular: (a, b) => b.studentCount - a.studentCount || b.ratingAvg - a.ratingAvg,
    rating: (a, b) => b.ratingAvg - a.ratingAvg || b.reviewCount - a.reviewCount,
    newest: (a, b) => b.createdAt.getTime() - a.createdAt.getTime(),
    "price-asc": (a, b) => a.priceCents - b.priceCents,
    "price-desc": (a, b) => b.priceCents - a.priceCents,
    title: (a, b) => a.title.localeCompare(b.title),
  };
  items = [...items].sort(sorters[sort] ?? sorters.popular);

  const pageSize = filters.pageSize ?? 9;
  const page = Math.max(1, filters.page ?? 1);
  const total = items.length;
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const paged = items.slice((page - 1) * pageSize, page * pageSize);

  return { items: paged, all: items, total, page, pageSize, totalPages };
}

export async function getFeaturedCourses(limit = 6) {
  const rows = await fetchCourseRows();
  const stats = await getStatsMaps();
  return rows
    .map((row) => decorate({ ...row.course, category: row.category, instructor: row.instructor }, stats))
    .sort((a, b) => Number(b.featured) - Number(a.featured) || b.studentCount - a.studentCount)
    .slice(0, limit);
}

export async function getCourseBySlug(slug: string) {
  await ensureSeeded();
  const rows = await db
    .select({ course: courses, category: categories, instructor: instructors })
    .from(courses)
    .innerJoin(categories, eq(categories.id, courses.categoryId))
    .innerJoin(instructors, eq(instructors.id, courses.instructorId))
    .where(eq(courses.slug, slug))
    .limit(1);

  const row = rows[0];
  if (!row) return null;

  const stats = await getStatsMaps();
  const course = decorate({ ...row.course, category: row.category, instructor: row.instructor }, stats);

  const sectionRows = await db
    .select()
    .from(sections)
    .where(eq(sections.courseId, course.id))
    .orderBy(asc(sections.position));
  const lessonRows = await db
    .select()
    .from(lessons)
    .where(eq(lessons.courseId, course.id))
    .orderBy(asc(lessons.position));

  const curriculum = sectionRows.map((section) => ({
    ...section,
    lessons: lessonRows.filter((lesson) => lesson.sectionId === section.id),
  }));

  const reviewRows = await db
    .select()
    .from(reviews)
    .where(eq(reviews.courseId, course.id))
    .orderBy(desc(reviews.createdAt));

  const enrolledEmails = await db
    .select({ email: enrollments.email })
    .from(enrollments)
    .where(eq(enrollments.courseId, course.id));
  const enrolledSet = new Set(enrolledEmails.map((row) => row.email));

  const distribution = [5, 4, 3, 2, 1].map((star) => ({
    star,
    count: reviewRows.filter((review) => review.rating === star).length,
  }));

  const related = await getRelatedCourses(course, 3);

  return {
    course,
    curriculum,
    reviews: reviewRows.map((review) => ({ ...review, verified: enrolledSet.has(review.email) })),
    distribution,
    related,
  };
}

async function getRelatedCourses(course: CourseWithRelations, limit = 3) {
  const rows = await fetchCourseRows();
  const stats = await getStatsMaps();
  return rows
    .filter((row) => row.course.id !== course.id)
    .map((row) => decorate({ ...row.course, category: row.category, instructor: row.instructor }, stats))
    .sort((a, b) => {
      const score = (c: CourseCard) =>
        (c.categoryId === course.categoryId ? 2 : 0) +
        (c.instructorId === course.instructorId ? 1 : 0) +
        c.tags.filter((tag) => course.tags.includes(tag)).length;
      return score(b) - score(a) || b.studentCount - a.studentCount;
    })
    .slice(0, limit);
}

export async function getCoursesByIds(ids: number[]) {
  if (ids.length === 0) return [] as CourseCard[];
  await ensureSeeded();
  const rows = await db
    .select({ course: courses, category: categories, instructor: instructors })
    .from(courses)
    .innerJoin(categories, eq(categories.id, courses.categoryId))
    .innerJoin(instructors, eq(instructors.id, courses.instructorId))
    .where(inArray(courses.id, ids));
  const stats = await getStatsMaps();
  const byId = new Map(
    rows.map((row) => [
      row.course.id,
      decorate({ ...row.course, category: row.category, instructor: row.instructor }, stats),
    ]),
  );
  // preserve cart order
  return ids.map((id) => byId.get(id)).filter((c): c is CourseCard => Boolean(c));
}

/* ------------------------------------------------------------------ */
/* taxonomy                                                            */
/* ------------------------------------------------------------------ */

export async function listCategories() {
  await ensureSeeded();
  const rows = await db.select().from(categories).orderBy(asc(categories.position), asc(categories.id));
  const counts = await db
    .select({ categoryId: courses.categoryId, count: sql<number>`count(*)::int` })
    .from(courses)
    .where(eq(courses.published, true))
    .groupBy(courses.categoryId);
  const countMap = new Map(counts.map((row) => [row.categoryId, row.count]));
  return rows.map((row) => ({ ...row, courseCount: countMap.get(row.id) ?? 0 }));
}

export async function listInstructors() {
  await ensureSeeded();
  const rows = await db.select().from(instructors).orderBy(asc(instructors.name));
  const courseRows = await db
    .select({ instructorId: courses.instructorId, count: sql<number>`count(*)::int` })
    .from(courses)
    .groupBy(courses.instructorId);
  const studentRows = await db
    .select({ courseId: enrollments.courseId, count: sql<number>`count(*)::int` })
    .from(enrollments)
    .groupBy(enrollments.courseId);
  const courseCounts = new Map(courseRows.map((row) => [row.instructorId, row.count]));
  const allCourses = await db.select().from(courses);
  const studentsByInstructor = new Map<number, number>();
  for (const course of allCourses) {
    studentsByInstructor.set(
      course.instructorId,
      (studentsByInstructor.get(course.instructorId) ?? 0) + (studentRows.find((r) => r.courseId === course.id)?.count ?? 0),
    );
  }
  return rows.map((row) => ({
    ...row,
    courseCount: courseCounts.get(row.id) ?? 0,
    studentCount: studentsByInstructor.get(row.id) ?? 0,
  }));
}

export async function getInstructorBySlug(slug: string) {
  await ensureSeeded();
  const rows = await db.select().from(instructors).where(eq(instructors.slug, slug)).limit(1);
  const instructor = rows[0];
  if (!instructor) return null;
  const stats = await getStatsMaps();
  const courseRows = await db
    .select({ course: courses, category: categories, instructor: instructors })
    .from(courses)
    .innerJoin(categories, eq(categories.id, courses.categoryId))
    .innerJoin(instructors, eq(instructors.id, courses.instructorId))
    .where(and(eq(courses.instructorId, instructor.id), eq(courses.published, true)));
  const list = courseRows.map((row) =>
    decorate({ ...row.course, category: row.category, instructor: row.instructor }, stats),
  );
  const avgRating = list.length
    ? Math.round(list.reduce((sum, c) => sum + c.ratingAvg, 0) / list.length)
    : 0;
  return {
    instructor,
    courses: list,
    studentCount: list.reduce((sum, c) => sum + c.studentCount, 0),
    reviewCount: list.reduce((sum, c) => sum + c.reviewCount, 0),
    avgRating,
  };
}

/* ------------------------------------------------------------------ */
/* coupons                                                             */
/* ------------------------------------------------------------------ */

export async function findCoupon(code: string) {
  await ensureSeeded();
  const normalized = code.trim().toUpperCase();
  const rows = await db
    .select()
    .from(coupons)
    .where(and(eq(coupons.code, normalized), eq(coupons.active, true)))
    .limit(1);
  return rows[0] ?? null;
}

/* ------------------------------------------------------------------ */
/* checkout + orders                                                   */
/* ------------------------------------------------------------------ */

export type CheckoutLine = { courseId: number; priceCents: number; title: string };

function generateOrderCode() {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  const chunk = (n: number) =>
    Array.from({ length: n }, () => alphabet[Math.floor(Math.random() * alphabet.length)]).join("");
  return `INK-${chunk(4)}-${chunk(4)}`;
}

/** Writes the order + its line items. Enrolments only appear once payment is captured. */
export async function createPendingOrder(input: {
  name: string;
  email: string;
  lines: CheckoutLine[];
  coupon: { code: string; percentOff: number } | null;
  provider: "paypal" | "demo";
  paypalOrderId?: string | null;
}) {
  await ensureSeeded();
  // Totals are always recomputed from database prices; the browser never
  // supplies an amount that reaches the payment provider.
  const pricing = computeCartPricing(
    input.lines.map((line) => line.priceCents),
    input.coupon,
  );

  const [order] = await db
    .insert(orders)
    .values({
      code: generateOrderCode(),
      customerName: input.name,
      customerEmail: input.email.toLowerCase(),
      subtotalCents: pricing.subtotalCents,
      discountCents: pricing.discountCents,
      totalCents: pricing.totalCents,
      couponCode: input.coupon?.code ?? null,
      status: "pending",
      paymentProvider: input.provider,
      paypalOrderId: input.paypalOrderId ?? null,
    })
    .returning();

  for (const line of input.lines) {
    await db
      .insert(orderItems)
      .values({
        orderId: order.id,
        courseId: line.courseId,
        titleSnapshot: line.title,
        priceCents: line.priceCents,
      })
      .onConflictDoNothing();
  }

  return order;
}

export async function getOrderItems(orderId: number) {
  const rows = await db
    .select({ item: orderItems, course: courses })
    .from(orderItems)
    .innerJoin(courses, eq(courses.id, orderItems.courseId))
    .where(eq(orderItems.orderId, orderId));
  return rows.map((row) => ({
    ...row.item,
    courseSlug: row.course.slug,
    courseTitle: row.course.title,
  }));
}

/** Captures payment: flips the order to paid, creates enrolments and sends mail. */
export async function markOrderPaid(
  code: string,
  extra?: { paypalOrderId?: string | null; paypalCaptureId?: string | null; payerEmail?: string | null },
) {
  await ensureSeeded();
  const [order] = await db.select().from(orders).where(eq(orders.code, code)).limit(1);
  if (!order) throw new Error(`Order ${code} not found`);

  const items = await getOrderItems(order.id);
  if (order.status === "paid") return { order, items, alreadyPaid: true };

  const paidAt = new Date();
  const [updated] = await db
    .update(orders)
    .set({
      status: "paid",
      paidAt,
      paypalOrderId: extra?.paypalOrderId ?? order.paypalOrderId,
      paypalCaptureId: extra?.paypalCaptureId ?? null,
      payerEmail: extra?.payerEmail ?? order.payerEmail,
    })
    .where(eq(orders.id, order.id))
    .returning();

  for (const item of items) {
    await db
      .insert(enrollments)
      .values({
        orderId: updated.id,
        courseId: item.courseId,
        email: updated.customerEmail,
        name: updated.customerName,
        createdAt: paidAt,
      })
      .onConflictDoNothing();
  }

  await notifyOrderPaid(updated, items);
  return { order: updated, items, alreadyPaid: false };
}

/** Payment was attempted but not completed — access is never granted here. */
export async function markOrderFailed(code: string, reason?: string) {
  const [order] = await db.select().from(orders).where(eq(orders.code, code)).limit(1);
  if (!order) return null;
  if (reason) console.warn(`[inkwell] order ${code} failed: ${reason.slice(0, 200)}`);
  const [updated] = await db
    .update(orders)
    .set({ status: order.status === "paid" ? "paid" : "failed" })
    .where(eq(orders.id, order.id))
    .returning();
  return updated;
}

/** Demo provider: no PSP credentials required, same order/enrolment writes. */
export async function createDemoOrder(input: {
  name: string;
  email: string;
  lines: CheckoutLine[];
  coupon: { code: string; percentOff: number } | null;
}) {
  const order = await createPendingOrder({ ...input, provider: "demo" });
  return markOrderPaid(order.code);
}

export async function getOrderByCode(code: string) {
  await ensureSeeded();
  const rows = await db.select().from(orders).where(eq(orders.code, code)).limit(1);
  const order = rows[0];
  if (!order) return null;
  const items = await db
    .select({ item: orderItems, course: courses })
    .from(orderItems)
    .innerJoin(courses, eq(courses.id, orderItems.courseId))
    .where(eq(orderItems.orderId, order.id));
  return { order, items: items.map((row) => ({ ...row.item, course: row.course })) };
}

/* ------------------------------------------------------------------ */
/* learning                                                            */
/* ------------------------------------------------------------------ */

export async function getEnrollments(email: string) {
  await ensureSeeded();
  const normalized = email.trim().toLowerCase();
  const rows = await db
    .select({ enrollment: enrollments, course: courses, category: categories, instructor: instructors })
    .from(enrollments)
    .innerJoin(courses, eq(courses.id, enrollments.courseId))
    .innerJoin(categories, eq(categories.id, courses.categoryId))
    .innerJoin(instructors, eq(instructors.id, courses.instructorId))
    .where(eq(enrollments.email, normalized))
    .orderBy(desc(enrollments.createdAt));

  if (rows.length === 0) return [];

  const enrollmentIds = rows.map((row) => row.enrollment.id);
  const progressRows = await db
    .select({ enrollmentId: lessonProgress.enrollmentId, count: sql<number>`count(*)::int` })
    .from(lessonProgress)
    .where(inArray(lessonProgress.enrollmentId, enrollmentIds))
    .groupBy(lessonProgress.enrollmentId);
  const lastRows = await db
    .select({
      enrollmentId: lessonProgress.enrollmentId,
      latest: sql<string>`max(${lessonProgress.completedAt})`,
    })
    .from(lessonProgress)
    .where(inArray(lessonProgress.enrollmentId, enrollmentIds))
    .groupBy(lessonProgress.enrollmentId);

  const stats = await getStatsMaps();
  const progressMap = new Map(progressRows.map((row) => [row.enrollmentId, row.count]));
  const lastMap = new Map(lastRows.map((row) => [row.enrollmentId, row.latest]));

  return rows.map((row) => {
    const lessonCount = stats.lessons.get(row.course.id)?.count ?? 0;
    const done = progressMap.get(row.enrollment.id) ?? 0;
    return {
      enrollment: row.enrollment,
      course: { ...row.course, category: row.category, instructor: row.instructor },
      lessonCount,
      totalMinutes: stats.lessons.get(row.course.id)?.minutes ?? 0,
      completedLessons: done,
      progressPct: lessonCount ? Math.round((done / lessonCount) * 100) : 0,
      lastActivity: lastMap.get(row.enrollment.id) ?? null,
    };
  });
}

export async function getLearningCourse(slug: string, email: string) {
  await ensureSeeded();
  const detail = await getCourseBySlug(slug);
  if (!detail) return null;
  const normalized = email.trim().toLowerCase();
  const enrollmentRows = await db
    .select()
    .from(enrollments)
    .where(and(eq(enrollments.courseId, detail.course.id), eq(enrollments.email, normalized)))
    .limit(1);
  const enrollment = enrollmentRows[0] ?? null;

  const progressRows = enrollment
    ? await db
        .select({ lessonId: lessonProgress.lessonId, completedAt: lessonProgress.completedAt })
        .from(lessonProgress)
        .where(eq(lessonProgress.enrollmentId, enrollment.id))
    : [];

  return {
    ...detail,
    enrollment,
    completed: new Set(progressRows.map((row) => row.lessonId)),
    progressPct:
      detail.curriculum.reduce((sum, s) => sum + s.lessons.length, 0) === 0
        ? 0
        : Math.round(
            (progressRows.length /
              detail.curriculum.reduce((sum, s) => sum + s.lessons.length, 0)) *
              100,
          ),
  };
}

export async function toggleLessonProgress(enrollmentId: number, lessonId: number, completed: boolean) {
  await ensureSeeded();
  if (completed) {
    await db
      .insert(lessonProgress)
      .values({ enrollmentId, lessonId })
      .onConflictDoNothing();
  } else {
    await db
      .delete(lessonProgress)
      .where(and(eq(lessonProgress.enrollmentId, enrollmentId), eq(lessonProgress.lessonId, lessonId)));
  }
  const [row] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(lessonProgress)
    .where(eq(lessonProgress.enrollmentId, enrollmentId));
  const [totalRow] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(lessons)
    .where(
      eq(
        lessons.courseId,
        sql`(select ${enrollments.courseId} from ${enrollments} where ${enrollments.id} = ${enrollmentId})`,
      ),
    );
  return { completed: row?.count ?? 0, total: totalRow?.count ?? 0 };
}

/* ------------------------------------------------------------------ */
/* reviews                                                             */
/* ------------------------------------------------------------------ */

export async function addReview(input: {
  courseId: number;
  email: string;
  authorName: string;
  rating: number;
  title: string;
  body: string;
}) {
  await ensureSeeded();
  const [review] = await db.insert(reviews).values(input).returning();
  await refreshCourseRating(input.courseId);
  return review;
}

export async function refreshCourseRating(courseId: number) {
  const [agg] = await db
    .select({ avg: sql<number>`coalesce(round(avg(rating) * 10), 0)::int`, count: sql<number>`count(*)::int` })
    .from(reviews)
    .where(eq(reviews.courseId, courseId));
  await db
    .update(courses)
    .set({ ratingAvg: agg?.avg ?? 0, ratingCount: agg?.count ?? 0 })
    .where(eq(courses.id, courseId));
}

export async function markReviewHelpful(reviewId: number) {
  await db.update(reviews).set({ helpful: sql`${reviews.helpful} + 1` }).where(eq(reviews.id, reviewId));
}

/* ------------------------------------------------------------------ */
/* admin                                                               */
/* ------------------------------------------------------------------ */

export async function getAdminOverview() {
  await ensureSeeded();
  const allOrders = await db.select().from(orders).orderBy(desc(orders.createdAt));
  const allCourses = await db.select().from(courses).orderBy(desc(courses.createdAt));
  const allEnrollments = await db.select().from(enrollments);
  const allReviews = await db.select().from(reviews).orderBy(desc(reviews.createdAt));
  const allLessons = await db.select().from(lessons);
  const paid = allOrders.filter((order) => order.status === "paid");

  const revenueCents = paid.reduce((sum, order) => sum + order.totalCents, 0);
  const refundCents = allOrders
    .filter((order) => order.status === "refunded")
    .reduce((sum, order) => sum + order.totalCents, 0);

  const days: { date: string; revenue: number; orders: number }[] = [];
  for (let i = 29; i >= 0; i -= 1) {
    const day = new Date(Date.now() - i * 86_400_000);
    const key = day.toISOString().slice(0, 10);
    const dayOrders = paid.filter((order) => order.createdAt.toISOString().slice(0, 10) === key);
    days.push({
      date: key,
      revenue: dayOrders.reduce((sum, order) => sum + order.totalCents, 0) / 100,
      orders: dayOrders.length,
    });
  }

  const months: { month: string; revenue: number }[] = [];
  for (let i = 5; i >= 0; i -= 1) {
    const start = new Date();
    start.setMonth(start.getMonth() - i, 1);
    const key = start.toISOString().slice(0, 7);
    const monthOrders = paid.filter((order) => order.createdAt.toISOString().slice(0, 7) === key);
    months.push({
      month: new Intl.DateTimeFormat("en-US", { month: "short" }).format(start),
      revenue: monthOrders.reduce((sum, order) => sum + order.totalCents, 0) / 100,
    });
  }

  const itemRows = await db.select().from(orderItems);
  const paidOrderIds = new Set(paid.map((order) => order.id));
  const salesByCourse = new Map<number, { units: number; revenue: number }>();
  for (const item of itemRows) {
    if (!paidOrderIds.has(item.orderId)) continue;
    const current = salesByCourse.get(item.courseId) ?? { units: 0, revenue: 0 };
    salesByCourse.set(item.courseId, {
      units: current.units + 1,
      revenue: current.revenue + item.priceCents,
    });
  }

  const progressRows = await db
    .select({ courseId: enrollments.courseId, count: sql<number>`count(*)::int` })
    .from(lessonProgress)
    .innerJoin(enrollments, eq(enrollments.id, lessonProgress.enrollmentId))
    .groupBy(enrollments.courseId);
  const lessonsByCourse = new Map<number, number>();
  for (const lesson of allLessons) {
    lessonsByCourse.set(lesson.courseId, (lessonsByCourse.get(lesson.courseId) ?? 0) + 1);
  }

  const topCourses = allCourses
    .map((course) => {
      const sale = salesByCourse.get(course.id) ?? { units: 0, revenue: 0 };
      const enrollCount = allEnrollments.filter((e) => e.courseId === course.id).length;
      const done = progressRows.find((row) => row.courseId === course.id)?.count ?? 0;
      const totalLessons = lessonsByCourse.get(course.id) ?? 0;
      return {
        course,
        units: sale.units,
        revenue: sale.revenue,
        enrollCount,
        completion: enrollCount && totalLessons ? Math.round((done / (enrollCount * totalLessons)) * 100) : 0,
      };
    })
    .sort((a, b) => b.revenue - a.revenue);

  const categoryRevenue = new Map<number, number>();
  for (const row of topCourses) {
    categoryRevenue.set(
      row.course.categoryId,
      (categoryRevenue.get(row.course.categoryId) ?? 0) + row.revenue,
    );
  }

  return {
    revenueCents,
    refundCents,
    orderCount: allOrders.length,
    studentCount: new Set(allEnrollments.map((e) => e.email)).size,
    enrollmentCount: allEnrollments.length,
    courseCount: allCourses.length,
    publishedCount: allCourses.filter((course) => course.published).length,
    lessonCount: allLessons.length,
    reviewCount: allReviews.length,
    avgOrderValue: paid.length ? Math.round(revenueCents / paid.length) : 0,
    avgRating: allReviews.length
      ? Math.round((allReviews.reduce((sum, r) => sum + r.rating, 0) / allReviews.length) * 10)
      : 0,
    days,
    months,
    topCourses: topCourses.slice(0, 8),
    categoryRevenue: [...categoryRevenue.entries()].map(([categoryId, revenue]) => ({ categoryId, revenue })),
    recentOrders: allOrders.slice(0, 12),
    recentReviews: allReviews.slice(0, 6),
  };
}

export async function getSiteStats() {
  await ensureSeeded();
  const [courseRow] = await db
    .select({
      count: sql<number>`count(*)::int`,
      avgRating: sql<number>`coalesce(round(avg(rating_avg)), 0)::int`,
    })
    .from(courses)
    .where(eq(courses.published, true));
  const [lessonRow] = await db
    .select({ count: sql<number>`count(*)::int`, minutes: sql<number>`coalesce(sum(minutes), 0)::int` })
    .from(lessons);
  const [studentRow] = await db
    .select({ count: sql<number>`count(distinct email)::int` })
    .from(enrollments);
  const [reviewRow] = await db.select({ count: sql<number>`count(*)::int` }).from(reviews);
  const [instructorRow] = await db.select({ count: sql<number>`count(*)::int` }).from(instructors);

  return {
    courseCount: courseRow?.count ?? 0,
    lessonCount: lessonRow?.count ?? 0,
    hours: Math.round((lessonRow?.minutes ?? 0) / 60),
    studentCount: studentRow?.count ?? 0,
    reviewCount: reviewRow?.count ?? 0,
    instructorCount: instructorRow?.count ?? 0,
    avgRating: courseRow?.avgRating ?? 0,
  };
}

export async function getSpotlightReviews(limit = 3) {
  await ensureSeeded();
  const rows = await db
    .select({ review: reviews, course: courses })
    .from(reviews)
    .innerJoin(courses, eq(courses.id, reviews.courseId))
    .orderBy(desc(reviews.helpful))
    .limit(limit);
  return rows.map((row) => ({
    ...row.review,
    courseTitle: row.course.title,
    courseSlug: row.course.slug,
  }));
}

export async function listAllCourses() {
  await ensureSeeded();
  const rows = await db
    .select({ course: courses, category: categories, instructor: instructors })
    .from(courses)
    .innerJoin(categories, eq(categories.id, courses.categoryId))
    .innerJoin(instructors, eq(instructors.id, courses.instructorId))
    .orderBy(desc(courses.createdAt));
  const stats = await getStatsMaps();
  return rows.map((row) => decorate({ ...row.course, category: row.category, instructor: row.instructor }, stats));
}

export async function listAllOrders() {
  await ensureSeeded();
  const rows = await db
    .select({ order: orders, item: orderItems })
    .from(orders)
    .leftJoin(orderItems, eq(orderItems.orderId, orders.id))
    .orderBy(desc(orders.createdAt));
  const grouped = new Map<number, { order: typeof orders.$inferSelect; items: typeof orderItems.$inferSelect[] }>();
  for (const row of rows) {
    const existing = grouped.get(row.order.id);
    if (existing) {
      if (row.item) existing.items.push(row.item);
    } else {
      grouped.set(row.order.id, { order: row.order, items: row.item ? [row.item] : [] });
    }
  }
  return [...grouped.values()];
}

export async function listAllReviews() {
  await ensureSeeded();
  return db
    .select({ review: reviews, course: courses })
    .from(reviews)
    .innerJoin(courses, eq(courses.id, reviews.courseId))
    .orderBy(desc(reviews.createdAt));
}

export async function getCourseForEditing(id: number) {
  await ensureSeeded();
  const rows = await db
    .select({ course: courses, category: categories, instructor: instructors })
    .from(courses)
    .innerJoin(categories, eq(categories.id, courses.categoryId))
    .innerJoin(instructors, eq(instructors.id, courses.instructorId))
    .where(eq(courses.id, id))
    .limit(1);
  const row = rows[0];
  if (!row) return null;
  const sectionRows = await db.select().from(sections).where(eq(sections.courseId, id)).orderBy(asc(sections.position));
  const lessonRows = await db.select().from(lessons).where(eq(lessons.courseId, id)).orderBy(asc(lessons.position));
  return {
    course: { ...row.course, category: row.category, instructor: row.instructor },
    curriculum: sectionRows.map((section) => ({
      ...section,
      lessons: lessonRows.filter((lesson) => lesson.sectionId === section.id),
    })),
  };
}

export async function getFullCurriculum(courseId: number) {
  await ensureSeeded();
  const sectionRows = await db
    .select()
    .from(sections)
    .where(eq(sections.courseId, courseId))
    .orderBy(asc(sections.position));
  const lessonRows = await db
    .select()
    .from(lessons)
    .where(eq(lessons.courseId, courseId))
    .orderBy(asc(lessons.position));
  return sectionRows.map((section) => ({
    ...section,
    lessons: lessonRows.filter((lesson) => lesson.sectionId === section.id),
  }));
}

export type CurriculumGroup = (Section & { lessons: Lesson[] })[];
export type ReviewRow = Review;
