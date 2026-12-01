"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Award,
  Captions,
  ChevronLeft,
  ChevronRight,
  CircleCheck,
  FileText,
  Gauge,
  HelpCircle,
  Loader2,
  Lock,
  Pause,
  PencilRuler,
  Play,
  PlayCircle,
  RotateCcw,
  RotateCw,
} from "lucide-react";
import { pushToast } from "@/components/CartProvider";
import { ProgressRing, Thumb } from "@/components/ui";
import { formatDuration, lessonKindLabel } from "@/lib/format";
import type { CurriculumSectionData } from "@/components/Curriculum";

const KIND_ICON: Record<string, typeof PlayCircle> = {
  video: PlayCircle,
  article: FileText,
  quiz: HelpCircle,
  exercise: PencilRuler,
};

type Lesson = CurriculumSectionData["lessons"][number];

export function LessonStage({
  courseSlug,
  courseTitle,
  thumbnailUrl,
  sections,
  currentLessonId,
  enrollmentId,
  completedIds,
  learnerName,
}: {
  courseSlug: string;
  courseTitle: string;
  thumbnailUrl?: string | null;
  sections: CurriculumSectionData[];
  currentLessonId: number;
  enrollmentId: number | null;
  completedIds: number[];
  learnerName: string;
}) {
  const router = useRouter();
  const flat = useMemo(() => sections.flatMap((section) => section.lessons), [sections]);
  const currentIndex = Math.max(
    0,
    flat.findIndex((lesson) => lesson.id === currentLessonId),
  );
  const lesson = flat[currentIndex] ?? flat[0];

  const [completed, setCompleted] = useState<number[]>(completedIds);
  const [playing, setPlaying] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const [speed, setSpeed] = useState(1);
  const [captions, setCaptions] = useState(true);
  const [saving, setSaving] = useState(false);
  const intervalRef = useRef<number | null>(null);

  const durationSeconds = (lesson?.minutes ?? 8) * 60;
  const isEnrolled = Boolean(enrollmentId);
  const canPlay = isEnrolled || Boolean(lesson?.isPreview);
  const doneCount = completed.length;
  const progressPct = flat.length ? Math.round((doneCount / flat.length) * 100) : 0;

  const go = useCallback(
    (id: number) => {
      setElapsed(0);
      setPlaying(false);
      router.replace(`/learn/${courseSlug}?lesson=${id}`, { scroll: false });
    },
    [courseSlug, router],
  );

  const persist = useCallback(
    async (lessonId: number, next: boolean) => {
      if (!enrollmentId) return next;
      setSaving(true);
      try {
        const res = await fetch("/api/learn/progress", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ enrollmentId, lessonId, completed: next }),
        });
        const data = (await res.json()) as { ok: boolean; error?: string };
        if (!data.ok) throw new Error(data.error ?? "Save failed");
        return true;
      } catch (error) {
        pushToast({
          tone: "error",
          title: "Progress not saved",
          message: error instanceof Error ? error.message : "Please try again.",
        });
        return false;
      } finally {
        setSaving(false);
      }
    },
    [enrollmentId],
  );

  const markComplete = useCallback(
    async (advance = true) => {
      if (!lesson) return;
      const already = completed.includes(lesson.id);
      if (already) return;
      const ok = await persist(lesson.id, true);
      if (!ok) return;
      const nextCompleted = [...completed, lesson.id];
      setCompleted(nextCompleted);
      const pct = flat.length ? Math.round((nextCompleted.length / flat.length) * 100) : 0;
      if (pct === 100) {
        pushToast({ tone: "success", title: "Course complete", message: "Your certificate is unlocked below." });
      } else {
        pushToast({ tone: "success", title: "Lesson complete", message: `${lesson.title} · ${pct}% of the course` });
      }
      if (advance) {
        const next = flat[currentIndex + 1];
        if (next) window.setTimeout(() => go(next.id), 650);
      }
    },
    [completed, currentIndex, flat, go, lesson, persist],
  );

  const unmark = useCallback(async () => {
    if (!lesson) return;
    const ok = await persist(lesson.id, false);
    if (ok) setCompleted((prev) => prev.filter((id) => id !== lesson.id));
  }, [lesson, persist]);

  /* simulated playback */
  useEffect(() => {
    if (!playing) {
      if (intervalRef.current) window.clearInterval(intervalRef.current);
      intervalRef.current = null;
      return;
    }
    intervalRef.current = window.setInterval(() => {
      setElapsed((prev) => Math.min(durationSeconds, prev + speed));
    }, 1000);
    return () => {
      if (intervalRef.current) window.clearInterval(intervalRef.current);
    };
  }, [playing, speed, durationSeconds]);

  // Reaching the end of a lesson completes it. Guarded by a ref so a re-render
  // cannot fire the completion twice for the same lesson.
  const completedFor = useRef<number | null>(null);
  useEffect(() => {
    if (!playing || !canPlay || elapsed < durationSeconds) return;
    if (completedFor.current === lesson?.id) return;
    completedFor.current = lesson?.id ?? null;
    setPlaying(false);
    void markComplete(true);
  }, [elapsed, durationSeconds, playing, canPlay, markComplete, lesson?.id]);

  /* keyboard shortcuts */
  useEffect(() => {
    const handler = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      if (target && ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName)) return;
      if (event.key === "k" || event.key === " ") {
        event.preventDefault();
        if (canPlay) setPlaying((prev) => !prev);
      }
      if (event.key === "ArrowRight") {
        const next = flat[currentIndex + 1];
        if (next) go(next.id);
      }
      if (event.key === "ArrowLeft") {
        const prev = flat[currentIndex - 1];
        if (prev) go(prev.id);
      }
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [canPlay, currentIndex, flat, go]);

  if (!lesson) {
    return (
      <p className="rounded-2xl border border-line bg-surface p-10 text-center text-sm text-ink-muted">
        This course has no lessons yet.
      </p>
    );
  }

  const Icon = KIND_ICON[lesson.kind] ?? PlayCircle;
  const previous = flat[currentIndex - 1];
  const next = flat[currentIndex + 1];
  const isDone = completed.includes(lesson.id);
  const elapsedLabel = formatClock(elapsed);
  const durationLabel = formatClock(durationSeconds);
  const played = durationSeconds ? (elapsed / durationSeconds) * 100 : 0;

  return (
    <div className="grid gap-8 lg:grid-cols-[1.4fr_0.6fr]">
      <div className="min-w-0">
        {/* progress header */}
        <div className="flex flex-wrap items-center gap-4 rounded-2xl border border-line bg-surface px-5 py-4">
          <ProgressRing percent={progressPct} size={56} stroke={5} />
          <div className="min-w-0 flex-1">
            <p className="text-[11px] font-semibold tracking-[0.16em] text-pine-700 uppercase">
              {courseTitle}
            </p>
            <p className="mt-0.5 truncate text-sm text-ink-muted">
              {doneCount} of {flat.length} lessons complete
              {isEnrolled ? "" : " · preview mode"}
            </p>
          </div>
          {progressPct === 100 && isEnrolled ? (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-brand px-3 py-1.5 text-xs font-bold text-white">
              <Award className="h-3.5 w-3.5" aria-hidden />
              Certificate unlocked
            </span>
          ) : null}
          {saving ? (
            <span className="inline-flex items-center gap-1.5 text-xs text-ink-muted">
              <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden />
              Saving…
            </span>
          ) : null}
        </div>

        {/* player */}
        <div className="noise relative mt-5 overflow-hidden rounded-2xl border border-line bg-ink text-paper">
          <div className="grid-paper pointer-events-none absolute inset-0 opacity-50" />
          <div className="relative aspect-video">
            {!canPlay ? (
              <div className="absolute inset-0 grid place-items-center px-6 text-center">
                <div>
                  <span className="mx-auto grid h-14 w-14 place-items-center rounded-2xl border border-white/15 bg-white/5">
                    <Lock className="h-6 w-6 text-pine-200" aria-hidden />
                  </span>
                  <p className="mt-4 font-display text-xl">This lesson is part of the full course</p>
                  <p className="mx-auto mt-2 max-w-sm text-sm text-pine-100/75">
                    Enrol to unlock all {flat.length} lessons, the exercises and your certificate.
                  </p>
                  <a
                    href={`/courses/${courseSlug}`}
                    className="mt-5 inline-flex items-center gap-2 rounded-full bg-pine-500 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-pine-400"
                  >
                    View course &amp; enrol
                  </a>
                </div>
              </div>
            ) : (
              <>
                {thumbnailUrl ? (
                  <Thumb
                    src={thumbnailUrl}
                    alt=""
                    className="absolute inset-0 h-full w-full"
                    imgClassName={`transition duration-700 ${playing ? "scale-105 brightness-50" : "brightness-75"}`}
                  />
                ) : null}
                <div
                  className="absolute inset-0"
                  style={{
                    background: thumbnailUrl
                      ? "linear-gradient(to top, rgba(5,32,26,0.92) 0%, rgba(5,32,26,0.15) 46%, rgba(5,32,26,0.35) 100%)"
                      : "radial-gradient(120% 90% at 20% 10%, rgba(23,121,90,0.55) 0%, rgba(6,44,33,0.95) 55%, #05201a 100%)",
                  }}
                />
                {/* equalizer */}
                <div className="absolute inset-x-0 bottom-16 flex h-24 items-end justify-center gap-1.5 px-8">
                  {Array.from({ length: 34 }).map((_, index) => (
                    <span
                      key={index}
                      className="w-full max-w-2 rounded-t bg-pine-300/50"
                      style={{
                        height: playing
                          ? `${18 + Math.abs(Math.sin((index + elapsed / 6) * 0.7)) * 74}%`
                          : `${12 + Math.abs(Math.sin(index * 0.6)) * 22}%`,
                        transition: "height 240ms linear",
                        opacity: playing ? 0.85 : 0.4,
                      }}
                    />
                  ))}
                </div>

                <div className="pointer-events-none absolute inset-x-0 top-0 z-20 flex items-start justify-between gap-4 p-5">
                  <div className="min-w-0">
                    <p className="flex items-center gap-2 text-[11px] font-semibold tracking-[0.16em] text-pine-200 uppercase">
                      <Icon className="h-3.5 w-3.5" aria-hidden />
                      {lessonKindLabel(lesson.kind)} · lesson {currentIndex + 1} of {flat.length}
                    </p>
                    <h1 className="mt-1.5 font-display text-2xl leading-tight text-balance sm:text-3xl">
                      {lesson.title}
                    </h1>
                  </div>
                  <span className="shrink-0 rounded-full border border-white/15 bg-white/5 px-2.5 py-1 font-mono text-[11px]">
                    {lesson.minutes}:00
                  </span>
                </div>

                <button
                  type="button"
                  onClick={() => setPlaying((prev) => !prev)}
                  className="group absolute inset-0 z-10 grid place-items-center"
                  aria-label={playing ? "Pause lesson" : "Play lesson"}
                >
                  <span
                    className={`grid h-20 w-20 place-items-center rounded-full bg-paper/95 text-ink shadow-lift transition-transform duration-300 ${
                      playing ? "scale-90 opacity-0 group-hover:scale-100 group-hover:opacity-100" : "scale-100"
                    }`}
                  >
                    {playing ? <Pause className="h-7 w-7" aria-hidden /> : <Play className="ml-1 h-7 w-7" aria-hidden />}
                  </span>
                </button>

                {/* controls */}
                <div className="absolute inset-x-0 bottom-0 z-20 bg-gradient-to-t from-ink via-ink/85 to-transparent px-5 pb-4 pt-10">
                  <div className="flex items-center gap-3">
                    <span className="font-mono text-[11px] text-pine-100/80">{elapsedLabel}</span>
                    <span
                      className="group relative h-1.5 flex-1 cursor-pointer overflow-hidden rounded-full bg-white/15"
                      onClick={(event) => {
                        const rect = event.currentTarget.getBoundingClientRect();
                        const ratio = (event.clientX - rect.left) / rect.width;
                        setElapsed(Math.round(durationSeconds * Math.min(1, Math.max(0, ratio))));
                      }}
                    >
                      <span
                        className="absolute inset-y-0 left-0 rounded-full bg-pine-300"
                        style={{ width: `${played}%` }}
                      />
                    </span>
                    <span className="font-mono text-[11px] text-pine-100/80">{durationLabel}</span>
                  </div>

                  <div className="mt-2.5 flex flex-wrap items-center gap-2">
                    <ControlButton label="Back 10 seconds" onClick={() => setElapsed((prev) => Math.max(0, prev - 10))}>
                      <RotateCcw className="h-4 w-4" aria-hidden />
                    </ControlButton>
                    <ControlButton
                      label={playing ? "Pause" : "Play"}
                      onClick={() => setPlaying((prev) => !prev)}
                      primary
                    >
                      {playing ? <Pause className="h-4 w-4" aria-hidden /> : <Play className="h-4 w-4" aria-hidden />}
                    </ControlButton>
                    <ControlButton
                      label="Forward 10 seconds"
                      onClick={() => setElapsed((prev) => Math.min(durationSeconds, prev + 10))}
                    >
                      <RotateCw className="h-4 w-4" aria-hidden />
                    </ControlButton>
                    <button
                      type="button"
                      onClick={() => setSpeed((prev) => (prev >= 2 ? 1 : prev + 0.25))}
                      className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/5 px-3 py-1.5 text-xs font-semibold transition hover:border-pine-300"
                    >
                      <Gauge className="h-3.5 w-3.5" aria-hidden />
                      {speed.toFixed(2).replace(/0$/, "")}×
                    </button>
                    <button
                      type="button"
                      onClick={() => setCaptions((prev) => !prev)}
                      aria-pressed={captions}
                      className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold transition ${
                        captions ? "border-pine-300 bg-pine-500/20 text-paper" : "border-white/15 bg-white/5 text-pine-100/70"
                      }`}
                    >
                      <Captions className="h-3.5 w-3.5" aria-hidden />
                      CC
                    </button>
                    <span className="ml-auto hidden text-[11px] text-pine-100/55 sm:block">
                      Space to play/pause · ← → to change lesson
                    </span>
                  </div>

                  {captions ? (
                    <p className="mt-3 rounded-lg bg-ink/70 px-3 py-2 text-center text-[13px] leading-relaxed text-paper/90">
                      {captionFor(lesson.title, playing, elapsed)}
                    </p>
                  ) : null}
                </div>
              </>
            )}
          </div>
        </div>

        {/* lesson meta + actions */}
        <div className="mt-5 grid gap-4 sm:grid-cols-[1fr_auto] sm:items-center">
          <div className="rounded-2xl border border-line bg-surface p-5">
            <h2 className="font-display text-lg">Lesson notes</h2>
            <p className="mt-2 text-sm leading-relaxed text-ink-soft">
              Work through this lesson with the workbook open. Resources, source files and the reflection prompt for
              “{lesson.title}” are attached to the module page — download them before you start so you can follow
              along without pausing.
            </p>
            <ul className="mt-3 flex flex-wrap gap-2 text-[11px] text-ink-muted">
              <li className="rounded-full border border-line px-2.5 py-1">{lessonKindLabel(lesson.kind)}</li>
              <li className="rounded-full border border-line px-2.5 py-1">{lesson.minutes} minutes</li>
              <li className="rounded-full border border-line px-2.5 py-1">
                {lesson.isPreview ? "Free preview" : isEnrolled ? "Included in your enrolment" : "Locked"}
              </li>
            </ul>
          </div>

          <div className="flex flex-col gap-2">
            {isEnrolled ? (
              isDone ? (
                <button
                  type="button"
                  onClick={unmark}
                  className="inline-flex items-center justify-center gap-2 rounded-full border border-pine-600 bg-pine-50 px-4 py-2.5 text-sm font-semibold text-pine-800 transition hover:bg-pine-100"
                >
                  <CircleCheck className="h-4 w-4" aria-hidden />
                  Completed · undo
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => void markComplete(true)}
                  disabled={saving}
                  className="inline-flex items-center justify-center gap-2 rounded-full bg-pine-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-pine-700 disabled:opacity-60"
                >
                  {saving ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : <CircleCheck className="h-4 w-4" aria-hidden />}
                  Mark complete &amp; continue
                </button>
              )
            ) : (
              <a
                href={`/courses/${courseSlug}`}
                className="inline-flex items-center justify-center gap-2 rounded-full bg-ink px-4 py-2.5 text-sm font-semibold text-paper transition hover:bg-pine-700"
              >
                Enrol to unlock
                <ChevronRight className="h-4 w-4" aria-hidden />
              </a>
            )}

            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => previous && go(previous.id)}
                disabled={!previous}
                className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-full border border-line px-3 py-2.5 text-sm transition hover:border-ink disabled:opacity-40"
              >
                <ChevronLeft className="h-4 w-4" aria-hidden />
                Previous
              </button>
              <button
                type="button"
                onClick={() => next && go(next.id)}
                disabled={!next}
                className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-full border border-line px-3 py-2.5 text-sm transition hover:border-ink disabled:opacity-40"
              >
                Next
                <ChevronRight className="h-4 w-4" aria-hidden />
              </button>
            </div>
          </div>
        </div>

        {/* certificate */}
        {isEnrolled && progressPct === 100 ? (
          <div className="mt-6 overflow-hidden rounded-2xl border border-amber-brand/40 bg-[#fdf4e6]">
            <div className="grid gap-6 p-7 sm:grid-cols-[1fr_auto] sm:items-center">
              <div>
                <p className="text-[11px] font-semibold tracking-[0.2em] text-amber-brand uppercase">
                  Certificate of completion
                </p>
                <h3 className="mt-2 font-display text-3xl">{courseTitle}</h3>
                <p className="mt-2 text-sm text-ink-soft">
                  Awarded to <strong>{learnerName}</strong> for completing all {flat.length} lessons of this course at
                  Inkwell Academy.
                </p>
                <p className="mt-1 font-mono text-[11px] text-ink-muted">
                  Verify at inkwell.academy/certificate/{courseSlug}
                </p>
              </div>
              <div className="flex items-center gap-4">
                <span className="grid h-20 w-20 place-items-center rounded-full border-2 border-amber-brand/50 bg-surface">
                  <Award className="h-9 w-9 text-amber-brand" aria-hidden />
                </span>
                <Link
                  href={`/learn/certificate/${courseSlug}`}
                  className="rounded-full bg-ink px-4 py-2.5 text-sm font-semibold text-paper transition hover:bg-pine-700"
                >
                  View certificate
                </Link>
              </div>
            </div>
          </div>
        ) : null}
      </div>

      {/* curriculum rail */}
      <aside className="lg:sticky lg:top-28 lg:max-h-[calc(100vh-9rem)] lg:self-start lg:overflow-y-auto">
        <div className="rounded-2xl border border-line bg-surface">
          <div className="flex items-center justify-between border-b border-line px-4 py-3">
            <p className="font-display text-base">Course content</p>
            <span className="text-xs text-ink-muted">{progressPct}%</span>
          </div>
          <div className="max-h-[40vh] overflow-y-auto lg:max-h-none">
            {sections.map((section) => (
              <div key={section.id} className="border-b border-line last:border-0">
                <p className="bg-paper/70 px-4 py-2 text-[11px] font-semibold tracking-wide text-ink-muted uppercase">
                  {section.title}
                </p>
                <ul>
                  {section.lessons.map((item) => {
                    const ItemIcon = KIND_ICON[item.kind] ?? PlayCircle;
                    const active = item.id === lesson.id;
                    const itemDone = completed.includes(item.id);
                    const unlocked = isEnrolled || item.isPreview;
                    return (
                      <li key={item.id}>
                        <button
                          type="button"
                          onClick={() => go(item.id)}
                          className={`flex w-full items-center gap-2.5 px-4 py-2.5 text-left text-[13px] transition ${
                            active ? "bg-pine-50 font-semibold text-pine-800" : "hover:bg-paper/70"
                          }`}
                          aria-current={active ? "true" : undefined}
                        >
                          {itemDone ? (
                            <CircleCheck className="h-4 w-4 shrink-0 text-pine-600" aria-hidden />
                          ) : unlocked ? (
                            <ItemIcon className="h-4 w-4 shrink-0 text-ink-muted" aria-hidden />
                          ) : (
                            <Lock className="h-4 w-4 shrink-0 text-line-strong" aria-hidden />
                          )}
                          <span className="min-w-0 flex-1 truncate">{item.title}</span>
                          <span className="shrink-0 font-mono text-[10px] text-ink-muted">{item.minutes}m</span>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </div>
            ))}
          </div>
          <div className="border-t border-line px-4 py-3 text-xs text-ink-muted">
            Total runtime {formatDuration(flat.reduce((sum, item) => sum + item.minutes, 0))}
          </div>
        </div>
      </aside>
    </div>
  );
}

function ControlButton({
  children,
  label,
  onClick,
  primary,
}: {
  children: React.ReactNode;
  label: string;
  onClick: () => void;
  primary?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      title={label}
      className={`grid place-items-center rounded-full transition ${
        primary
          ? "h-10 w-10 bg-paper text-ink hover:bg-pine-300"
          : "h-9 w-9 border border-white/15 bg-white/5 text-paper hover:border-pine-300"
      }`}
    >
      {children}
    </button>
  );
}

function formatClock(seconds: number) {
  const mins = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

function captionFor(title: string, playing: boolean, elapsed: number) {
  const lines = [
    `“${title}” — we start with the problem you are actually trying to solve.`,
    "Watch the same change made twice: once the naive way, once the way that holds up.",
    "Pause here and try it in your own project before the next section.",
    "This is the part people come back to six months later — bookmark it.",
  ];
  if (!playing) return lines[0];
  return lines[Math.floor(elapsed / 45) % lines.length];
}
