"use client";

import { useMemo, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft, Check, Eye, Loader2, Save, Sparkles, Trophy } from "lucide-react";
import { pushToast } from "@/components/CartProvider";
import { ErrorNote, Pill, Thumb } from "@/components/ui";
import { formatMoney, initials, levelLabel } from "@/lib/format";

export type CourseFormInitial = {
  id: number;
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
  curriculumText: string;
  categoryName: string;
  instructorName: string;
};

const CURRICULUM_HELP = `Section title
// optional one-line summary for the section
Lesson title|18
!Free preview lesson|7
%Reading: the reference sheet|9
@Exercise: build the thing|25
#Quiz: check yourself|10`;

export function CourseForm({
  mode,
  courseId,
  categories,
  instructors,
  initial,
}: {
  mode: "create" | "edit";
  courseId?: number;
  categories: { id: number; name: string }[];
  instructors: { id: number; name: string }[];
  initial?: CourseFormInitial;
}) {
  const router = useRouter();
  const [title, setTitle] = useState(initial?.title ?? "");
  const [slug, setSlug] = useState(initial?.slug ?? "");
  const [subtitle, setSubtitle] = useState(initial?.subtitle ?? "");
  const [description, setDescription] = useState(initial?.description ?? "");
  const [categoryId, setCategoryId] = useState<number>(initial?.categoryId ?? categories[0]?.id ?? 0);
  const [instructorId, setInstructorId] = useState<number>(initial?.instructorId ?? instructors[0]?.id ?? 0);
  const [price, setPrice] = useState(String((initial?.priceCents ?? 8900) / 100));
  const [listPrice, setListPrice] = useState(initial?.listPriceCents ? String(initial.listPriceCents / 100) : "");
  const [level, setLevel] = useState(initial?.level ?? "beginner");
  const [language, setLanguage] = useState(initial?.language ?? "English");
  const [lastUpdated, setLastUpdated] = useState(initial?.lastUpdated ?? "February 2026");
  const [thumbnailUrl, setThumbnailUrl] = useState(initial?.thumbnailUrl ?? "");
  const [tags, setTags] = useState((initial?.tags ?? []).join(", "));
  const [outcomes, setOutcomes] = useState((initial?.outcomes ?? []).join("\n"));
  const [requirements, setRequirements] = useState((initial?.requirements ?? []).join("\n"));
  const [includes, setIncludes] = useState((initial?.includes ?? []).join("\n"));
  const [published, setPublished] = useState(initial?.published ?? true);
  const [featured, setFeatured] = useState(initial?.featured ?? false);
  const [bestseller, setBestseller] = useState(initial?.bestseller ?? false);
  const [curriculumText, setCurriculumText] = useState(initial?.curriculumText ?? "");
  const [errors, setErrors] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);
  const [previewThumb, setPreviewThumb] = useState(true);

  const slugPreview = useMemo(() => {
    const source = slug.trim() || title.trim();
    return source
      .toLowerCase()
      .replace(/[^a-z0-9\s-]/g, "")
      .replace(/\s+/g, "-")
      .replace(/-+/g, "-");
  }, [slug, title]);

  const curriculumStats = useMemo(() => {
    const blocks = curriculumText.split(/\n\s*\n/).filter((block) => block.trim());
    const lessonLines = blocks.flatMap((block) =>
      block
        .split("\n")
        .map((line) => line.trim())
        .filter((line) => line && !line.startsWith("//"))
        .slice(1),
    );
    const minutes = lessonLines.reduce((sum, line) => {
      const value = Number(line.split("|")[1]);
      return sum + (Number.isFinite(value) ? value : 10);
    }, 0);
    return { sections: blocks.length, lessons: lessonLines.length, minutes };
  }, [curriculumText]);

  const category = categories.find((item) => item.id === categoryId);
  const instructor = instructors.find((item) => item.id === instructorId);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setErrors([]);
    setSaving(true);

    const payload = {
      title,
      slug: slugPreview,
      subtitle,
      description,
      categoryId,
      instructorId,
      priceCents: Math.round(Number(price || 0) * 100),
      listPriceCents: listPrice ? Math.round(Number(listPrice) * 100) : 0,
      level,
      language,
      lastUpdated,
      thumbnailUrl,
      tags,
      outcomes,
      requirements,
      includes,
      published,
      featured,
      bestseller,
      curriculumText,
    };

    try {
      const res = await fetch(mode === "create" ? "/api/admin/courses" : `/api/admin/courses/${courseId}`, {
        method: mode === "create" ? "POST" : "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = (await res.json()) as { ok: boolean; errors?: string[]; error?: string; lessonCount?: number | null };
      if (!data.ok) {
        setErrors(data.errors ?? [data.error ?? "Could not save the course."]);
        setSaving(false);
        return;
      }
      pushToast({
        tone: "success",
        title: mode === "create" ? "Course created" : "Course updated",
        message:
          typeof data.lessonCount === "number"
            ? `${title} · curriculum rebuilt with ${data.lessonCount} lessons`
            : title,
      });
      router.push("/admin/courses");
      router.refresh();
    } catch {
      setErrors(["Network error while saving. Nothing was written."]);
      setSaving(false);
    }
  };

  return (
    <form onSubmit={submit} className="grid gap-8 lg:grid-cols-[1.35fr_0.65fr]">
      <div className="space-y-6">
        <section className="rounded-2xl border border-line bg-surface p-6">
          <h2 className="font-display text-xl">Basics</h2>
          <div className="mt-5 space-y-4">
            <TextInput label="Course title" value={title} onChange={setTitle} placeholder="TypeScript for Production Apps" />
            <div className="grid gap-4 sm:grid-cols-2">
              <TextInput
                label="Slug"
                value={slugPreview}
                onChange={setSlug}
                placeholder="auto-generated from the title"
                mono
              />
              <SelectInput
                label="Faculty"
                value={String(categoryId)}
                onChange={(value) => setCategoryId(Number(value))}
                options={categories.map((item) => ({ value: String(item.id), label: item.name }))}
              />
            </div>
            <TextInput
              label="One-line subtitle"
              value={subtitle}
              onChange={setSubtitle}
              placeholder="Model your domain so the compiler catches the bug, not your users."
            />
            <TextAreaInput
              label="Description"
              value={description}
              onChange={setDescription}
              rows={6}
              placeholder="What the course covers, how it is taught and what someone finishes able to do. At least 40 characters."
            />
            <div className="grid gap-4 sm:grid-cols-3">
              <SelectInput
                label="Instructor"
                value={String(instructorId)}
                onChange={(value) => setInstructorId(Number(value))}
                options={instructors.map((item) => ({ value: String(item.id), label: item.name }))}
              />
              <SelectInput
                label="Level"
                value={level}
                onChange={setLevel}
                options={[
                  { value: "beginner", label: "Beginner" },
                  { value: "intermediate", label: "Intermediate" },
                  { value: "advanced", label: "Advanced" },
                  { value: "all", label: "All levels" },
                ]}
              />
              <TextInput label="Language" value={language} onChange={setLanguage} placeholder="English" />
            </div>
          </div>
        </section>

        <section className="rounded-2xl border border-line bg-surface p-6">
          <h2 className="font-display text-xl">Pricing & placement</h2>
          <div className="mt-5 grid gap-4 sm:grid-cols-3">
            <TextInput label="Price (USD)" value={price} onChange={setPrice} placeholder="94" mono inputMode="decimal" />
            <TextInput
              label="Compare-at price"
              value={listPrice}
              onChange={setListPrice}
              placeholder="189"
              mono
              inputMode="decimal"
            />
            <TextInput label="Last updated" value={lastUpdated} onChange={setLastUpdated} placeholder="February 2026" />
          </div>
          <TextInput
            label="Thumbnail URL"
            value={thumbnailUrl}
            onChange={(value) => {
              setThumbnailUrl(value);
              setPreviewThumb(true);
            }}
            placeholder="https://images.pexels.com/photos/…"
            mono
            className="mt-4"
          />
          <div className="mt-4 flex flex-wrap gap-2">
            <Toggle label="Published" checked={published} onChange={setPublished} icon={<Eye className="h-3.5 w-3.5" aria-hidden />} />
            <Toggle label="Featured" checked={featured} onChange={setFeatured} icon={<Sparkles className="h-3.5 w-3.5" aria-hidden />} />
            <Toggle label="Bestseller" checked={bestseller} onChange={setBestseller} icon={<Trophy className="h-3.5 w-3.5" aria-hidden />} />
          </div>
        </section>

        <section className="rounded-2xl border border-line bg-surface p-6">
          <h2 className="font-display text-xl">Curriculum</h2>
          <p className="mt-2 text-xs leading-relaxed text-ink-muted">
            Blank line separates sections. First line of a block is the section title; a line starting with{" "}
            <code className="font-mono text-pine-700">{"//"}</code> is the section summary. Lesson flags:{" "}
            <code className="font-mono text-pine-700">!</code> free preview,{" "}
            <code className="font-mono text-pine-700">%</code> reading,{" "}
            <code className="font-mono text-pine-700">@</code> exercise,{" "}
            <code className="font-mono text-pine-700">#</code> quiz. Saving rebuilds the curriculum for this course.
          </p>
          <textarea
            value={curriculumText}
            onChange={(event) => setCurriculumText(event.target.value)}
            rows={14}
            spellCheck={false}
            placeholder={CURRICULUM_HELP}
            className="mt-4 w-full resize-y rounded-xl border border-line bg-paper/40 p-3 font-mono text-[13px] leading-relaxed outline-none transition focus:border-pine-600 focus:bg-surface"
            aria-label="Curriculum"
          />
          <p className="mt-2 text-xs text-ink-muted">
            {curriculumStats.sections} sections · {curriculumStats.lessons} lessons ·{" "}
            {Math.floor(curriculumStats.minutes / 60)}h {curriculumStats.minutes % 60}m of runtime
          </p>
        </section>

        <section className="rounded-2xl border border-line bg-surface p-6">
          <h2 className="font-display text-xl">Marketing copy</h2>
          <div className="mt-5 grid gap-4 sm:grid-cols-2">
            <TextAreaInput label="Tags (comma separated)" value={tags} onChange={setTags} rows={2} placeholder="TypeScript, Testing, Node.js" />
            <TextAreaInput
              label="What learners will do (one per line)"
              value={outcomes}
              onChange={setOutcomes}
              rows={6}
              placeholder={"Design domain models with branded types\nWrite generics that stay readable"}
            />
            <TextAreaInput
              label="Requirements (one per line)"
              value={requirements}
              onChange={setRequirements}
              rows={4}
              placeholder={"Comfortable writing JavaScript\nNo prior type theory required"}
            />
            <TextAreaInput
              label="What is included (one per line)"
              value={includes}
              onChange={setIncludes}
              rows={4}
              placeholder={"14.5 hours of video\nDownloadable templates\nCertificate of completion"}
            />
          </div>
        </section>

        {errors.length > 0 ? (
          <div className="space-y-1.5">
            {errors.map((error) => (
              <ErrorNote key={error}>{error}</ErrorNote>
            ))}
          </div>
        ) : null}

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 rounded-full bg-pine-600 px-5 py-3 text-sm font-semibold text-white transition hover:bg-pine-700 disabled:opacity-60"
          >
            {saving ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : <Save className="h-4 w-4" aria-hidden />}
            {saving ? "Saving…" : mode === "create" ? "Create course" : "Save changes"}
          </button>
          <button
            type="button"
            onClick={() => router.push("/admin/courses")}
            className="inline-flex items-center gap-2 rounded-full border border-line px-5 py-3 text-sm font-semibold transition hover:border-ink"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden />
            Back to courses
          </button>
        </div>
      </div>

      {/* live preview */}
      <aside className="lg:sticky lg:top-28 lg:self-start">
        <div className="rounded-2xl border border-line bg-surface p-5">
          <p className="text-[11px] font-semibold tracking-[0.18em] text-ink-muted uppercase">Live catalogue preview</p>
          <article className="mt-4 overflow-hidden rounded-2xl border border-line">
            <Thumb
              src={previewThumb ? thumbnailUrl : null}
              alt={title || "Course thumbnail"}
              monogram={initials(title || "Course")}
              className="aspect-[16/10] w-full"
            />
            <div className="p-4">
              <div className="flex flex-wrap gap-1.5">
                {category ? <Pill tone="pine">{category.name}</Pill> : null}
                <Pill>{levelLabel(level)}</Pill>
                {bestseller ? <Pill tone="amber">Bestseller</Pill> : null}
              </div>
              <h3 className="mt-2 font-display text-lg leading-snug">{title || "Untitled course"}</h3>
              <p className="mt-1 line-clamp-2 text-[13px] text-ink-muted">
                {subtitle || "Your one-line subtitle appears here."}
              </p>
              <p className="mt-2 text-xs text-ink-muted">by {instructor?.name ?? "—"}</p>
              <div className="mt-3 flex items-baseline gap-2 border-t border-line pt-3">
                <span className="font-display text-2xl">{formatMoney(Math.round(Number(price || 0) * 100))}</span>
                {listPrice ? (
                  <span className="text-sm text-ink-muted line-through">
                    {formatMoney(Math.round(Number(listPrice) * 100))}
                  </span>
                ) : null}
                <span className="ml-auto inline-flex items-center gap-1 text-xs text-ink-muted">
                  <Check className="h-3.5 w-3.5 text-pine-600" aria-hidden />
                  {published ? "Live" : "Draft"}
                </span>
              </div>
            </div>
          </article>

          <dl className="mt-4 space-y-1.5 text-xs text-ink-muted">
            <div className="flex justify-between">
              <dt>Slug</dt>
              <dd className="truncate font-mono">/{slugPreview || "—"}</dd>
            </div>
            <div className="flex justify-between">
              <dt>Sections / lessons</dt>
              <dd>
                {curriculumStats.sections} / {curriculumStats.lessons}
              </dd>
            </div>
            <div className="flex justify-between">
              <dt>Runtime</dt>
              <dd>
                {Math.floor(curriculumStats.minutes / 60)}h {curriculumStats.minutes % 60}m
              </dd>
            </div>
            <div className="flex justify-between">
              <dt>Outcomes</dt>
              <dd>{outcomes.split("\n").filter(Boolean).length}</dd>
            </div>
          </dl>
        </div>
      </aside>
    </form>
  );
}

function TextInput({
  label,
  value,
  onChange,
  placeholder,
  mono,
  inputMode,
  className = "",
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  mono?: boolean;
  inputMode?: "text" | "decimal";
  className?: string;
}) {
  const id = `input-${label.replace(/\W+/g, "-").toLowerCase()}`;
  return (
    <label htmlFor={id} className={`block text-xs font-semibold text-ink-soft ${className}`}>
      {label}
      <input
        id={id}
        value={value}
        inputMode={inputMode}
        onChange={(event) => onChange(event.target.value)}
        placeholder={placeholder}
        className={`mt-1 w-full rounded-xl border border-line bg-paper/40 px-3 py-2.5 text-sm font-normal outline-none transition focus:border-pine-600 focus:bg-surface ${
          mono ? "font-mono" : ""
        }`}
      />
    </label>
  );
}

function TextAreaInput({
  label,
  value,
  onChange,
  rows = 4,
  placeholder,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  rows?: number;
  placeholder?: string;
}) {
  const id = `textarea-${label.replace(/\W+/g, "-").toLowerCase()}`;
  return (
    <label htmlFor={id} className="block text-xs font-semibold text-ink-soft">
      {label}
      <textarea
        id={id}
        value={value}
        rows={rows}
        onChange={(event) => onChange(event.target.value)}
        placeholder={placeholder}
        className="mt-1 w-full resize-y rounded-xl border border-line bg-paper/40 px-3 py-2.5 text-sm font-normal outline-none transition focus:border-pine-600 focus:bg-surface"
      />
    </label>
  );
}

function SelectInput({
  label,
  value,
  onChange,
  options,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  options: { value: string; label: string }[];
}) {
  const id = `select-${label.replace(/\W+/g, "-").toLowerCase()}`;
  return (
    <label htmlFor={id} className="block text-xs font-semibold text-ink-soft">
      {label}
      <select
        id={id}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className="mt-1 w-full rounded-xl border border-line bg-paper/40 px-3 py-2.5 text-sm font-normal outline-none transition focus:border-pine-600 focus:bg-surface"
      >
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    </label>
  );
}

function Toggle({
  label,
  checked,
  onChange,
  icon,
}: {
  label: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
  icon: React.ReactNode;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      onClick={() => onChange(!checked)}
      className={`inline-flex items-center gap-2 rounded-full border px-3.5 py-2 text-xs font-semibold transition ${
        checked ? "border-pine-600 bg-pine-50 text-pine-800" : "border-line text-ink-muted hover:border-ink hover:text-ink"
      }`}
    >
      {icon}
      {label}
      <span
        className={`ml-1 h-3.5 w-6 rounded-full p-0.5 transition-colors ${checked ? "bg-pine-600" : "bg-line-strong"}`}
      >
        <span
          className={`block h-2.5 w-2.5 rounded-full bg-white transition-transform ${checked ? "translate-x-2.5" : ""}`}
        />
      </span>
    </button>
  );
}
