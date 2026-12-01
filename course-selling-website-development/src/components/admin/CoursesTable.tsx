"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Eye,
  EyeOff,
  Loader2,
  Pencil,
  Plus,
  Search,
  Sparkles,
  Star,
  Trash2,
  Trophy,
} from "lucide-react";
import { pushToast } from "@/components/CartProvider";
import { EmptyState, Pill, Thumb } from "@/components/ui";
import { formatDuration, formatMoneyExact, initials } from "@/lib/format";

export type AdminCourse = {
  id: number;
  slug: string;
  title: string;
  priceCents: number;
  listPriceCents: number | null;
  published: boolean;
  featured: boolean;
  bestseller: boolean;
  ratingAvg: number;
  ratingCount: number;
  studentCount: number;
  lessonCount: number;
  totalMinutes: number;
  thumbnailUrl: string | null;
  categoryName: string;
  instructorName: string;
  createdAt: string;
};

export function CoursesTable({ courses }: { courses: AdminCourse[] }) {
  const router = useRouter();
  const [rows, setRows] = useState(courses);
  const [term, setTerm] = useState("");
  const [only, setOnly] = useState<"all" | "published" | "draft" | "featured">("all");
  const [busyId, setBusyId] = useState<number | null>(null);
  const [confirmId, setConfirmId] = useState<number | null>(null);

  const filtered = useMemo(() => {
    const query = term.trim().toLowerCase();
    return rows.filter((course) => {
      if (only === "published" && !course.published) return false;
      if (only === "draft" && course.published) return false;
      if (only === "featured" && !course.featured) return false;
      if (!query) return true;
      return [course.title, course.slug, course.categoryName, course.instructorName].join(" ").toLowerCase().includes(query);
    });
  }, [rows, term, only]);

  const patchFlags = async (course: AdminCourse, patch: Record<string, boolean>) => {
    setBusyId(course.id);
    try {
      const res = await fetch(`/api/admin/courses/${course.id}/flags`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(patch),
      });
      const data = (await res.json()) as { ok: boolean; error?: string };
      if (!data.ok) throw new Error(data.error ?? "Update failed");
      setRows((prev) => prev.map((row) => (row.id === course.id ? { ...row, ...patch } : row)));
      const [key, value] = Object.entries(patch)[0];
      pushToast({
        tone: "success",
        title: value ? `${label(key)} on` : `${label(key)} off`,
        message: course.title,
      });
    } catch (error) {
      pushToast({
        tone: "error",
        title: "Could not update the course",
        message: error instanceof Error ? error.message : "Please try again.",
      });
    } finally {
      setBusyId(null);
    }
  };

  const remove = async (course: AdminCourse) => {
    setBusyId(course.id);
    try {
      const res = await fetch(`/api/admin/courses/${course.id}`, { method: "DELETE" });
      const data = (await res.json()) as { ok: boolean; error?: string };
      if (!data.ok) throw new Error(data.error ?? "Delete failed");
      setRows((prev) => prev.filter((row) => row.id !== course.id));
      setConfirmId(null);
      pushToast({ tone: "info", title: "Course deleted", message: `${course.title} and its curriculum were removed.` });
    } catch (error) {
      pushToast({
        tone: "error",
        title: "Could not delete the course",
        message: error instanceof Error ? error.message : "Please try again.",
      });
    } finally {
      setBusyId(null);
    }
  };

  const revenue = rows.reduce((sum, course) => sum + course.priceCents * course.studentCount, 0);

  return (
    <div className="rounded-2xl border border-line bg-surface">
      <div className="flex flex-wrap items-center gap-3 border-b border-line p-4">
        <div className="flex flex-1 items-center gap-2 rounded-xl border border-line bg-paper/50 px-3 py-2 sm:max-w-xs">
          <Search className="h-4 w-4 shrink-0 text-ink-muted" aria-hidden />
          <input
            value={term}
            onChange={(event) => setTerm(event.target.value)}
            placeholder="Search courses"
            className="w-full bg-transparent text-sm outline-none placeholder:text-ink-muted/70"
            aria-label="Search courses"
          />
        </div>

        <div className="flex rounded-full border border-line p-0.5">
          {(["all", "published", "draft", "featured"] as const).map((option) => (
            <button
              key={option}
              type="button"
              onClick={() => setOnly(option)}
              className={`rounded-full px-3 py-1.5 text-xs font-semibold capitalize transition ${
                only === option ? "bg-ink text-paper" : "text-ink-muted hover:text-ink"
              }`}
              aria-pressed={only === option}
            >
              {option}
            </button>
          ))}
        </div>

        <p className="text-xs text-ink-muted">
          Lifetime value <strong className="font-display text-base text-pine-700">{formatMoneyExact(revenue)}</strong>
        </p>

        <button
          type="button"
          onClick={() => router.push("/admin/courses/new")}
          className="ml-auto inline-flex items-center gap-1.5 rounded-full bg-pine-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-pine-700"
        >
          <Plus className="h-4 w-4" aria-hidden />
          New course
        </button>
      </div>

      {filtered.length === 0 ? (
        <div className="p-6">
          <EmptyState
            icon={<Search className="h-5 w-5" aria-hidden />}
            title="No courses match"
            message="Adjust the search term or status filter. Draft courses stay hidden from the catalogue until you publish them."
            action={
              <button
                type="button"
                onClick={() => {
                  setTerm("");
                  setOnly("all");
                }}
                className="rounded-full bg-ink px-4 py-2 text-sm font-semibold text-paper transition hover:bg-pine-700"
              >
                Reset filters
              </button>
            }
          />
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[58rem] text-left text-sm">
            <thead className="border-b border-line bg-paper/60 text-[11px] tracking-wide text-ink-muted uppercase">
              <tr>
                <th className="px-4 py-3 font-semibold">Course</th>
                <th className="px-4 py-3 font-semibold">Faculty</th>
                <th className="px-4 py-3 font-semibold">Price</th>
                <th className="px-4 py-3 font-semibold">Length</th>
                <th className="px-4 py-3 font-semibold">Rating</th>
                <th className="px-4 py-3 font-semibold">Learners</th>
                <th className="px-4 py-3 text-right font-semibold">Manage</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {filtered.map((course) => (
                <tr key={course.id} className="align-middle transition-colors hover:bg-paper/40">
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-3">
                      <Thumb
                        src={course.thumbnailUrl}
                        alt=""
                        monogram={initials(course.title)}
                        className="h-11 w-16 shrink-0 rounded-lg"
                      />
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <a href={`/courses/${course.slug}`} className="truncate font-semibold hover:text-pine-700">
                            {course.title}
                          </a>
                          {course.published ? (
                            <Pill tone="pine">Live</Pill>
                          ) : (
                            <Pill tone="neutral">Draft</Pill>
                          )}
                          {course.featured ? (
                            <Pill tone="dark">
                              <Sparkles className="h-3 w-3" aria-hidden />
                              Featured
                            </Pill>
                          ) : null}
                          {course.bestseller ? (
                            <Pill tone="amber">
                              <Trophy className="h-3 w-3" aria-hidden />
                              Bestseller
                            </Pill>
                          ) : null}
                        </div>
                        <p className="mt-0.5 truncate font-mono text-[11px] text-ink-muted">/{course.slug}</p>
                      </div>
                    </div>
                  </td>
                  <td className="px-4 py-3">
                    <p className="text-xs">{course.categoryName}</p>
                    <p className="text-[11px] text-ink-muted">{course.instructorName}</p>
                  </td>
                  <td className="px-4 py-3">
                    <p className="font-display text-base">{formatMoneyExact(course.priceCents)}</p>
                    {course.listPriceCents ? (
                      <p className="text-[11px] text-ink-muted line-through">{formatMoneyExact(course.listPriceCents)}</p>
                    ) : null}
                  </td>
                  <td className="px-4 py-3 text-xs text-ink-soft">
                    {formatDuration(course.totalMinutes)}
                    <span className="block text-[11px] text-ink-muted">{course.lessonCount} lessons</span>
                  </td>
                  <td className="px-4 py-3">
                    <span className="flex items-center gap-1 text-xs">
                      <Star className="h-3.5 w-3.5 fill-amber-brand text-amber-brand" aria-hidden />
                      {(course.ratingAvg / 10).toFixed(1)}
                      <span className="text-ink-muted">({course.ratingCount})</span>
                    </span>
                  </td>
                  <td className="px-4 py-3 text-xs">{course.studentCount}</td>
                  <td className="px-4 py-3">
                    <div className="flex items-center justify-end gap-1.5">
                      <IconAction
                        label={course.published ? "Unpublish" : "Publish"}
                        busy={busyId === course.id}
                        onClick={() => patchFlags(course, { published: !course.published })}
                      >
                        {course.published ? <EyeOff className="h-3.5 w-3.5" aria-hidden /> : <Eye className="h-3.5 w-3.5" aria-hidden />}
                      </IconAction>
                      <IconAction
                        label={course.featured ? "Remove from featured" : "Feature on the home page"}
                        busy={false}
                        onClick={() => patchFlags(course, { featured: !course.featured })}
                      >
                        <Sparkles className={`h-3.5 w-3.5 ${course.featured ? "text-amber-brand" : ""}`} aria-hidden />
                      </IconAction>
                      <a
                        href={`/admin/courses/${course.id}`}
                        className="inline-flex items-center gap-1.5 rounded-full border border-line px-3 py-1.5 text-xs font-semibold text-ink-soft transition hover:border-pine-600 hover:text-pine-700"
                      >
                        <Pencil className="h-3.5 w-3.5" aria-hidden />
                        Edit
                      </a>
                      {confirmId === course.id ? (
                        <span className="flex items-center gap-1.5">
                          <button
                            type="button"
                            disabled={busyId === course.id}
                            onClick={() => remove(course)}
                            className="rounded-full bg-clay px-3 py-1.5 text-xs font-semibold text-white transition hover:opacity-90 disabled:opacity-60"
                          >
                            {busyId === course.id ? "..." : "Confirm"}
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmId(null)}
                            className="rounded-full border border-line px-2.5 py-1.5 text-xs text-ink-muted transition hover:border-ink hover:text-ink"
                          >
                            Keep
                          </button>
                        </span>
                      ) : (
                        <IconAction label={`Delete ${course.title}`} busy={false} danger onClick={() => setConfirmId(course.id)}>
                          <Trash2 className="h-3.5 w-3.5" aria-hidden />
                        </IconAction>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

function label(key: string) {
  const map: Record<string, string> = { published: "Published", featured: "Featured", bestseller: "Bestseller" };
  return map[key] ?? key;
}

function IconAction({
  children,
  label,
  onClick,
  busy,
  danger,
}: {
  children: React.ReactNode;
  label: string;
  onClick: () => void;
  busy?: boolean;
  danger?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      title={label}
      aria-label={label}
      disabled={busy}
      className={`grid h-8 w-8 place-items-center rounded-full border transition disabled:opacity-50 ${
        danger
          ? "border-line text-ink-muted hover:border-clay hover:text-clay"
          : "border-line text-ink-muted hover:border-pine-600 hover:text-pine-700"
      }`}
    >
      {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden /> : children}
    </button>
  );
}
