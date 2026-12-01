import { slugify } from "@/lib/format";
import { sanitizeUrl } from "@/lib/security";

export type CoursePayload = {
  title: string;
  slug: string;
  subtitle: string;
  description: string;
  categoryId: number;
  instructorId: number;
  priceCents: number;
  listPriceCents: number | null;
  level: string;
  language: string;
  lastUpdated: string;
  thumbnailUrl: string | null;
  tags: string[];
  outcomes: string[];
  requirements: string[];
  includes: string[];
  published: boolean;
  featured: boolean;
  bestseller: boolean;
};

export type ParsedSection = { title: string; summary: string; lessons: { title: string; minutes: number; kind: string; isPreview: boolean }[] };

function splitList(value: unknown): string[] {
  if (Array.isArray(value)) return value.map((item) => String(item).trim()).filter(Boolean);
  if (typeof value === "string") {
    return value
      .split(/\n|,(?![^[]*\])/)
      .map((item) => item.trim())
      .filter(Boolean);
  }
  return [];
}

export function parseCoursePayload(body: Record<string, unknown>): { data: CoursePayload; errors: string[] } {
  const errors: string[] = [];
  const title = String(body.title ?? "").trim().slice(0, 160);
  if (title.length < 6) errors.push("Title needs at least 6 characters.");

  const categoryId = Number(body.categoryId);
  const instructorId = Number(body.instructorId);
  if (!Number.isFinite(categoryId)) errors.push("Pick a category.");
  if (!Number.isFinite(instructorId)) errors.push("Pick an instructor.");

  const priceCents = Math.round(Number(body.priceCents ?? 0));
  if (!Number.isFinite(priceCents) || priceCents < 0) errors.push("Price must be zero or more.");
  const listRaw = Number(body.listPriceCents ?? 0);
  const listPriceCents = Number.isFinite(listRaw) && listRaw > 0 ? Math.round(listRaw) : null;
  if (listPriceCents !== null && listPriceCents <= priceCents) errors.push("Compare-at price must be higher than the price.");

  const level = String(body.level ?? "beginner");
  if (!["beginner", "intermediate", "advanced", "all"].includes(level)) errors.push("Unknown level.");

  const description = String(body.description ?? "").trim().slice(0, 8000);
  if (description.length < 40) errors.push("Description needs at least 40 characters.");

  const rawSlug = String(body.slug ?? "").trim();
  const slug = slugify(rawSlug || title);
  if (!slug) errors.push("Could not build a slug from that title.");

  return {
    errors,
    data: {
      title,
      slug,
      subtitle: String(body.subtitle ?? "").trim().slice(0, 300),
      description,
      categoryId,
      instructorId,
      priceCents,
      listPriceCents,
      level,
      language: String(body.language ?? "English").trim() || "English",
      lastUpdated: String(body.lastUpdated ?? "").trim() || "2026",
      thumbnailUrl: sanitizeUrl(body.thumbnailUrl),
      tags: splitList(body.tags).slice(0, 8).map((t) => t.slice(0, 40)),
      outcomes: splitList(body.outcomes).slice(0, 12).map((t) => t.slice(0, 300)),
      requirements: splitList(body.requirements).slice(0, 8).map((t) => t.slice(0, 300)),
      includes: splitList(body.includes).slice(0, 10).map((t) => t.slice(0, 300)),
      published: body.published !== false && body.published !== "false",
      featured: body.featured === true || body.featured === "true",
      bestseller: body.bestseller === true || body.bestseller === "true",
    },
  };
}

export function parseCurriculumText(text: string): ParsedSection[] {
  const blocks = text
    .slice(0, 40_000)
    .replace(/\r/g, "")
    .split(/\n\s*\n/)
    .map((block) => block.split("\n").map((line) => line.trim()).filter(Boolean))
    .filter((lines) => lines.length > 0)
    .slice(0, 40);

  return blocks.map((lines) => {
    const [title, ...rest] = lines;
    const lessonLines = rest.filter((line) => !line.startsWith("//"));
    const summary = rest.find((line) => line.startsWith("//"))?.replace(/^\/\/\s*/, "") ?? "";
    return {
      title: (title ?? "Section").slice(0, 200),
      summary: summary.slice(0, 400),
      lessons: lessonLines.slice(0, 80).map((line) => {
        let rest2 = line;
        let kind = "video";
        let isPreview = false;
        const flag = rest2[0];
        if (flag === "!" || flag === "#" || flag === "@" || flag === "%") {
          rest2 = rest2.slice(1);
          if (flag === "!") isPreview = true;
          if (flag === "#") kind = "quiz";
          if (flag === "@") kind = "exercise";
          if (flag === "%") kind = "article";
        }
        const [lessonTitle, minutesRaw] = rest2.split("|");
        const minutes = Number(minutesRaw);
        return {
          title: (lessonTitle ?? "Untitled lesson").trim().slice(0, 200),
          minutes: Number.isFinite(minutes) && minutes > 0 ? Math.round(minutes) : 10,
          kind,
          isPreview,
        };
      }),
    };
  });
}
