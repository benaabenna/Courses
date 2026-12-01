"use client";

import { useMemo, useState } from "react";
import {
  ChevronDown,
  CircleCheck,
  Circle,
  FileText,
  HelpCircle,
  Lock,
  PencilRuler,
  PlayCircle,
} from "lucide-react";
import { pushToast } from "@/components/CartProvider";
import { formatDuration } from "@/lib/format";

export type CurriculumLessonData = {
  id: number;
  title: string;
  kind: string;
  minutes: number;
  isPreview: boolean;
};

export type CurriculumSectionData = {
  id: number;
  title: string;
  summary: string;
  lessons: CurriculumLessonData[];
};

const KIND_ICON: Record<string, typeof PlayCircle> = {
  video: PlayCircle,
  article: FileText,
  quiz: HelpCircle,
  exercise: PencilRuler,
};

export function Curriculum({
  sections,
  courseSlug,
  enrollmentId,
  completedIds = [],
  onProgress,
  defaultOpenCount = 1,
}: {
  sections: CurriculumSectionData[];
  courseSlug: string;
  enrollmentId?: number | null;
  completedIds?: number[];
  onProgress?: (lessonId: number, completed: boolean, progressPct: number) => void;
  defaultOpenCount?: number;
}) {
  const [open, setOpen] = useState<number[]>(() => sections.slice(0, defaultOpenCount).map((s) => s.id));
  const [busy, setBusy] = useState<number | null>(null);
  const completed = useMemo(() => new Set(completedIds), [completedIds]);

  const totalLessons = sections.reduce((sum, section) => sum + section.lessons.length, 0);
  const totalMinutes = sections.reduce(
    (sum, section) => sum + section.lessons.reduce((inner, lesson) => inner + lesson.minutes, 0),
    0,
  );
  const previewCount = sections.reduce(
    (sum, section) => sum + section.lessons.filter((lesson) => lesson.isPreview).length,
    0,
  );

  const toggle = (id: number) =>
    setOpen((prev) => (prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]));

  const markLesson = async (lessonId: number, next: boolean) => {
    if (!enrollmentId) return;
    setBusy(lessonId);
    try {
      const res = await fetch("/api/learn/progress", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ enrollmentId, lessonId, completed: next }),
      });
      const data = (await res.json()) as { ok: boolean; progressPct?: number; error?: string };
      if (!data.ok) throw new Error(data.error ?? "Could not save progress");
      onProgress?.(lessonId, next, data.progressPct ?? 0);
      if (next && (data.progressPct ?? 0) === 100) {
        pushToast({ tone: "success", title: "Course complete", message: "Your certificate is ready to download." });
      }
    } catch (error) {
      pushToast({
        tone: "error",
        title: "Progress not saved",
        message: error instanceof Error ? error.message : "Please try again.",
      });
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className="overflow-hidden rounded-2xl border border-line bg-surface">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line bg-paper/70 px-4 py-3 sm:px-5">
        <p className="text-sm text-ink-soft">
          <strong className="font-semibold">{sections.length} sections</strong>
          <span className="mx-2 text-line-strong">·</span>
          {totalLessons} lessons
          <span className="mx-2 text-line-strong">·</span>
          {formatDuration(totalMinutes)} total
          <span className="mx-2 text-line-strong">·</span>
          <span className="text-pine-700">{previewCount} free previews</span>
        </p>
        <button
          type="button"
          onClick={() => setOpen(open.length === sections.length ? [] : sections.map((section) => section.id))}
          className="text-xs font-semibold text-pine-700 underline decoration-dotted underline-offset-4 transition hover:text-pine-800"
        >
          {open.length === sections.length ? "Collapse all" : "Expand all"}
        </button>
      </div>

      {sections.length === 0 ? (
        <p className="px-5 py-10 text-center text-sm text-ink-muted">
          Curriculum is being recorded — check back shortly.
        </p>
      ) : (
        <ul className="divide-y divide-line">
          {sections.map((section, index) => {
            const isOpen = open.includes(section.id);
            const sectionMinutes = section.lessons.reduce((sum, lesson) => sum + lesson.minutes, 0);
            const doneInSection = section.lessons.filter((lesson) => completed.has(lesson.id)).length;
            return (
              <li key={section.id}>
                <button
                  type="button"
                  onClick={() => toggle(section.id)}
                  aria-expanded={isOpen}
                  className="flex w-full items-center gap-3 px-4 py-3.5 text-left transition-colors hover:bg-pine-50/60 sm:px-5"
                >
                  <span className="font-mono text-xs text-ink-muted">{String(index + 1).padStart(2, "0")}</span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-display text-[1.05rem]">{section.title}</span>
                    {section.summary ? (
                      <span className="mt-0.5 block truncate text-xs text-ink-muted">{section.summary}</span>
                    ) : null}
                  </span>
                  <span className="hidden shrink-0 text-xs text-ink-muted sm:block">
                    {enrollmentId ? `${doneInSection}/${section.lessons.length} · ` : ""}
                    {formatDuration(sectionMinutes)}
                  </span>
                  <ChevronDown
                    className={`h-4 w-4 shrink-0 text-ink-muted transition-transform duration-300 ${
                      isOpen ? "rotate-180" : ""
                    }`}
                    aria-hidden
                  />
                </button>

                <div
                  className={`grid transition-[grid-template-rows] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                    isOpen ? "grid-rows-[1fr]" : "grid-rows-[0fr]"
                  }`}
                >
                  <div className="overflow-hidden">
                    <ul className="border-t border-line bg-paper/40 px-2 py-1.5 sm:px-3">
                      {section.lessons.map((lesson) => {
                        const Icon = KIND_ICON[lesson.kind] ?? PlayCircle;
                        const isDone = completed.has(lesson.id);
                        const canOpen = Boolean(enrollmentId) || lesson.isPreview;
                        return (
                          <li key={lesson.id}>
                            <div className="group flex items-center gap-3 rounded-xl px-2 py-2 transition-colors hover:bg-surface">
                              {enrollmentId ? (
                                <button
                                  type="button"
                                  onClick={() => markLesson(lesson.id, !isDone)}
                                  disabled={busy === lesson.id}
                                  className="shrink-0 rounded-full p-0.5 text-pine-700 transition disabled:opacity-50"
                                  aria-label={isDone ? `Mark ${lesson.title} incomplete` : `Mark ${lesson.title} complete`}
                                  aria-pressed={isDone}
                                >
                                  {isDone ? (
                                    <CircleCheck className="h-5 w-5 fill-pine-50 text-pine-600" aria-hidden />
                                  ) : busy === lesson.id ? (
                                    <Circle className="h-5 w-5 animate-spin border-dashed text-ink-muted" aria-hidden />
                                  ) : (
                                    <Circle className="h-5 w-5 text-line-strong transition group-hover:text-pine-300" aria-hidden />
                                  )}
                                </button>
                              ) : (
                                <Icon
                                  className={`h-4 w-4 shrink-0 ${lesson.isPreview ? "text-pine-600" : "text-ink-muted"}`}
                                  aria-hidden
                                />
                              )}

                              {canOpen ? (
                                <a
                                  href={`/learn/${courseSlug}?lesson=${lesson.id}`}
                                  className="min-w-0 flex-1 truncate text-sm transition-colors hover:text-pine-700"
                                >
                                  {lesson.title}
                                </a>
                              ) : (
                                <span className="min-w-0 flex-1 truncate text-sm text-ink-muted">{lesson.title}</span>
                              )}

                              {lesson.isPreview && !enrollmentId ? (
                                <span className="shrink-0 rounded-full border border-pine-600/25 bg-pine-50 px-2 py-0.5 text-[10px] font-semibold tracking-wide text-pine-800 uppercase">
                                  Free
                                </span>
                              ) : null}
                              {!canOpen ? <Lock className="h-3.5 w-3.5 shrink-0 text-line-strong" aria-hidden /> : null}
                              <span className="w-10 shrink-0 text-right font-mono text-[11px] text-ink-muted">
                                {lesson.minutes}m
                              </span>
                            </div>
                          </li>
                        );
                      })}
                    </ul>
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
