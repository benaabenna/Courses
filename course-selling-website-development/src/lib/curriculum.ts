import { eq } from "drizzle-orm";
import { db } from "@/db";
import { lessons, sections } from "@/db/schema";
import { parseCurriculumText } from "@/lib/course-payload";

/**
 * Replaces a course curriculum from the compact text format used in the
 * admin editor. Blocks separated by a blank line are sections; the first
 * line of a block is the section title and a line starting with `//` is
 * the section summary. Lesson lines are `!Title|minutes` where the flag
 * marks preview (!), quiz (#), exercise (@) or reading (%).
 */
export async function writeCurriculum(courseId: number, text: string) {
  const parsed = parseCurriculumText(text);

  const existing = await db.select({ id: sections.id }).from(sections).where(eq(sections.courseId, courseId));
  for (const section of existing) {
    await db.delete(sections).where(eq(sections.id, section.id));
  }
  if (parsed.length === 0) return 0;

  let position = 0;
  for (const block of parsed) {
    const [sectionRow] = await db
      .insert(sections)
      .values({ courseId, title: block.title, summary: block.summary, position })
      .returning();
    for (const lesson of block.lessons) {
      position += 1;
      await db.insert(lessons).values({
        courseId,
        sectionId: sectionRow.id,
        title: lesson.title,
        kind: lesson.kind,
        minutes: lesson.minutes,
        position,
        isPreview: lesson.isPreview,
        notes: "Notes and downloadable resources for this lesson can be attached later.",
      });
    }
  }
  return position;
}

export function curriculumToText(curriculum: { title: string; summary: string; lessons: { title: string; minutes: number; kind: string; isPreview: boolean }[] }[]) {
  return curriculum
    .map((section) => {
      const header = [section.title, section.summary ? `// ${section.summary}` : null]
        .filter(Boolean)
        .join("\n");
      const body = section.lessons.map((lesson) => {
        const flag = lesson.isPreview ? "!" : lesson.kind === "quiz" ? "#" : lesson.kind === "exercise" ? "@" : lesson.kind === "article" ? "%" : "";
        return `${flag}${lesson.title}|${lesson.minutes}`;
      });
      return [header, ...body].join("\n");
    })
    .join("\n\n");
}
