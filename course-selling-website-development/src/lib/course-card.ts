export type CourseCardData = {
  id: number;
  slug: string;
  title: string;
  subtitle: string;
  priceCents: number;
  listPriceCents: number | null;
  level: string;
  ratingAvg: number;
  ratingCount: number;
  thumbnailUrl: string | null;
  bestseller: boolean;
  featured: boolean;
  tags: string[];
  categoryName: string;
  instructorName: string;
  lessonCount: number;
  totalMinutes: number;
  studentCount: number;
};

/**
 * Flattens a course row (with its category and instructor relations plus
 * aggregated stats) into the plain, serialisable shape the client card and
 * buy panel expect. Lives outside the client module so server components can
 * call it while rendering.
 */
export function toCardData(course: {
  id: number;
  slug: string;
  title: string;
  subtitle: string;
  priceCents: number;
  listPriceCents: number | null;
  level: string;
  ratingAvg: number;
  ratingCount: number;
  thumbnailUrl: string | null;
  bestseller: boolean;
  featured: boolean;
  tags: string[];
  category: { name: string };
  instructor: { name: string };
  lessonCount: number;
  totalMinutes: number;
  studentCount: number;
}): CourseCardData {
  return {
    id: course.id,
    slug: course.slug,
    title: course.title,
    subtitle: course.subtitle,
    priceCents: course.priceCents,
    listPriceCents: course.listPriceCents,
    level: course.level,
    ratingAvg: course.ratingAvg,
    ratingCount: course.ratingCount,
    thumbnailUrl: course.thumbnailUrl,
    bestseller: course.bestseller,
    featured: course.featured,
    tags: course.tags,
    categoryName: course.category.name,
    instructorName: course.instructor.name,
    lessonCount: course.lessonCount,
    totalMinutes: course.totalMinutes,
    studentCount: course.studentCount,
  };
}
