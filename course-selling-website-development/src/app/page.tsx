import {
  ArrowRight,
  ArrowUpRight,
  BrainCircuit,
  Briefcase,
  Camera,
  Certificate,
  Code2,
  Compass,
  GitPullRequestDraft,
  Megaphone,
  PenTool,
  Quote,
  RefreshCcw,
  ShieldCheck,
  Users,
  type LucideIcon,
} from "lucide-react";
import { CourseCard } from "@/components/CourseCard";
import { toCardData } from "@/lib/course-card";
import { Faq, HeroSearch, HeroSpotlight, ScrambleWord } from "@/components/home/HeroBits";
import { CountUp, Pill, Reveal, Stars, Thumb } from "@/components/ui";
import {
  getFeaturedCourses,
  getSiteStats,
  getSpotlightReviews,
  listCategories,
  listInstructors,
} from "@/lib/data";
import { formatCompactNumber, formatDuration, initials } from "@/lib/format";
import Link from "next/link";

export const dynamic = "force-dynamic";

const CATEGORY_ICONS: Record<string, LucideIcon> = {
  Code2,
  BrainCircuit,
  PenTool,
  Briefcase,
  Megaphone,
  Camera,
  Compass,
};

const STEPS = [
  {
    icon: GitPullRequestDraft,
    title: "Built by someone still doing the job",
    body: "Every instructor here ships the work they teach. Courses are recorded against real projects — not a toy repo written the night before.",
    meta: "8 practitioners · 15 courses",
  },
  {
    icon: Users,
    title: "Cohort-reviewed before it goes on sale",
    body: "Each course runs with a pilot cohort first. We rewrite the sections where people get stuck, then publish the version that worked.",
    meta: "Average 3 revision passes",
  },
  {
    icon: RefreshCcw,
    title: "Revised every quarter, free forever",
    body: "Buy once and the updates are yours. When a framework changes or a technique gets better, the affected lessons are re-recorded.",
    meta: "41 lessons updated this quarter",
  },
  {
    icon: Certificate,
    title: "Proof you can point at",
    body: "Finish the curriculum and you get a certificate with a verification link, plus the source files, templates and checklists from every module.",
    meta: "Shareable, verifiable",
  },
];

const FAQS = [
  {
    q: "How long do I have access to a course?",
    a: "Forever. One purchase includes every future update to that course, plus the downloadable source files, templates and checklists used in the lessons.",
  },
  {
    q: "What if the course is not right for me?",
    a: "Refund within 30 days, no questions and no forms — reply to your receipt or flip the order to refunded from the studio dashboard and access is revoked automatically.",
  },
  {
    q: "Do I get a certificate?",
    a: "Yes. Completing 100% of a course's lessons unlocks a certificate with a verification link you can put on a résumé or LinkedIn profile.",
  },
  {
    q: "Can I buy for my team?",
    a: "Use the code TEAM40 at checkout for 40% off three or more seats. Every seat is enrolled under its own learner email so progress stays personal.",
  },
  {
    q: "Are the lessons downloadable or streamed?",
    a: "Streamed in the browser at up to 2× speed, with transcripts and downloadable resources attached to each lesson. Mobile-friendly, no plugin required.",
  },
];

export default async function HomePage() {
  const [stats, categories, featured, instructors, spotlightReviews] = await Promise.all([
    getSiteStats(),
    listCategories(),
    getFeaturedCourses(6),
    listInstructors(),
    getSpotlightReviews(3),
  ]);

  const heroCourse = featured[0];
  const secondaryCourse = featured[1] ?? featured[0];

  return (
    <>
      {/* ---------------------------------------------------------- hero */}
      <section className="noise relative overflow-hidden bg-ink text-paper">
        <div className="grid-paper pointer-events-none absolute inset-0 opacity-70" />
        <div
          className="animate-float-slow pointer-events-none absolute -right-32 -top-24 h-[30rem] w-[30rem] rounded-full opacity-40 blur-3xl"
          style={{ background: "radial-gradient(circle, #17795a 0%, transparent 68%)" }}
        />
        <div
          className="pointer-events-none absolute -bottom-40 left-1/4 h-[26rem] w-[26rem] rounded-full opacity-25 blur-3xl"
          style={{ background: "radial-gradient(circle, #c2761b 0%, transparent 70%)" }}
        />

        <div className="relative mx-auto grid max-w-[86rem] gap-14 px-4 py-16 sm:px-6 lg:grid-cols-[1.05fr_0.95fr] lg:items-center lg:px-8 lg:py-24">
          <div>
            <span className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/5 px-3 py-1.5 text-[11px] font-semibold tracking-[0.18em] uppercase">
              <span className="relative flex h-1.5 w-1.5">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-pine-300 opacity-75" />
                <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-pine-300" />
              </span>
              Spring cohort enrolment open
            </span>

            <h1 className="mt-6 font-display text-[clamp(2.6rem,6.4vw,4.6rem)] font-semibold leading-[0.98]">
              <span className="mask-line">
                <span style={{ animationDelay: "60ms" }}>Courses for</span>
              </span>
              <span className="mask-line">
                <span style={{ animationDelay: "170ms" }}>
                  <ScrambleWord words={["builders", "designers", "analysts", "founders"]} />
                </span>
              </span>
              <span className="mask-line">
                <span style={{ animationDelay: "280ms" }}>who ship on Mondays.</span>
              </span>
            </h1>

            <p className="mt-6 max-w-xl text-[15px] leading-relaxed text-pine-100/80">
              {stats.courseCount} practitioner-built courses across development, data &amp; AI, design, business and craft.
              Buy one, keep it forever, and get every revision we record after you.
            </p>

            <div className="mt-8">
              <HeroSearch categories={categories.map((cat) => ({ slug: cat.slug, name: cat.name }))} />
            </div>

            <dl className="mt-10 grid max-w-xl grid-cols-2 gap-x-6 gap-y-5 sm:grid-cols-4">
              {[
                { label: "Courses", value: stats.courseCount, suffix: "" },
                { label: "Lessons recorded", value: stats.lessonCount, suffix: "" },
                { label: "Learners enrolled", value: stats.studentCount, suffix: "+" },
                { label: "Average rating", value: stats.avgRating / 10, suffix: "", decimals: 1 },
              ].map((stat) => (
                <div key={stat.label}>
                  <dt className="text-[10px] font-semibold tracking-[0.18em] text-pine-200 uppercase">
                    {stat.label}
                  </dt>
                  <dd className="mt-1 font-display text-3xl">
                    <CountUp value={stat.value} decimals={stat.decimals ?? 0} suffix={stat.suffix} />
                  </dd>
                </div>
              ))}
            </dl>
          </div>

          {heroCourse && secondaryCourse ? (
            <Reveal delay={120}>
              <HeroSpotlight course={toCardData(heroCourse)} secondary={toCardData(secondaryCourse)} />
            </Reveal>
          ) : (
            <div className="h-80 rounded-3xl border border-white/10 bg-white/5" />
          )}
        </div>

        {/* marquee of titles */}
        <div className="relative border-t border-white/10 bg-ink/60 py-3">
          <div className="marquee-track flex w-max gap-8 whitespace-nowrap">
            {[...featured, ...featured, ...featured].map((course, index) => (
              <a
                key={`${course.slug}-${index}`}
                href={`/courses/${course.slug}`}
                className="flex items-center gap-3 text-xs tracking-wide text-pine-100/55 transition hover:text-paper"
              >
                <span className="h-1 w-1 rounded-full bg-pine-300" aria-hidden />
                {course.title}
                <span className="text-pine-300/70">{(course.ratingAvg / 10).toFixed(1)}★</span>
              </a>
            ))}
          </div>
        </div>
      </section>

      {/* ---------------------------------------------------- categories */}
      <section className="mx-auto max-w-[86rem] px-4 py-20 sm:px-6 lg:px-8">
        <Reveal>
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="text-[11px] font-semibold tracking-[0.2em] text-pine-700 uppercase">Seven faculties</p>
              <h2 className="mt-2 max-w-xl font-display text-[clamp(1.9rem,3.6vw,2.9rem)] leading-[1.05]">
                Pick the discipline, we have already cut the noise out of it.
              </h2>
            </div>
            <Link
              href="/courses"
              className="group inline-flex items-center gap-2 text-sm font-semibold text-pine-700 transition hover:text-pine-800"
            >
              Browse all {stats.courseCount} courses
              <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" aria-hidden />
            </Link>
          </div>
        </Reveal>

        <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {categories.map((category, index) => {
            const Icon = CATEGORY_ICONS[category.iconName] ?? Compass;
            return (
              <Reveal key={category.slug} delay={index * 60}>
                <a
                  href={`/courses?category=${category.slug}`}
                  className="card-lift group flex h-full flex-col rounded-2xl border border-line bg-surface p-5"
                >
                  <span
                    className="grid h-11 w-11 place-items-center rounded-xl border transition-transform duration-500 group-hover:-rotate-6"
                    style={{ borderColor: `${category.accent}33`, backgroundColor: `${category.accent}12`, color: category.accent }}
                  >
                    <Icon className="h-5 w-5" aria-hidden />
                  </span>
                  <h3 className="mt-4 font-display text-xl">{category.name}</h3>
                  <p className="mt-1.5 flex-1 text-[13px] leading-relaxed text-ink-muted">{category.blurb}</p>
                  <span className="mt-4 flex items-center gap-1.5 text-xs font-semibold text-ink-soft">
                    {category.courseCount} course{category.courseCount === 1 ? "" : "s"}
                    <ArrowUpRight className="h-3.5 w-3.5 transition-transform duration-300 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" aria-hidden />
                  </span>
                </a>
              </Reveal>
            );
          })}

          <Reveal delay={categories.length * 60}>
            <Link
              href="/courses?sort=rating"
              className="card-lift flex h-full flex-col justify-between rounded-2xl border border-ink bg-ink p-5 text-paper"
            >
              <div>
                <span className="grid h-11 w-11 place-items-center rounded-xl border border-white/15 bg-white/5">
                  <ShieldCheck className="h-5 w-5 text-pine-300" aria-hidden />
                </span>
                <h3 className="mt-4 font-display text-xl">Not sure where to start?</h3>
                <p className="mt-1.5 text-[13px] leading-relaxed text-pine-100/75">
                  See the five highest-rated courses of the last quarter, chosen by {formatCompactNumber(stats.studentCount)} learners.
                </p>
              </div>
              <span className="mt-4 inline-flex items-center gap-1.5 text-xs font-semibold text-pine-200">
                Top rated
                <ArrowUpRight className="h-3.5 w-3.5" aria-hidden />
              </span>
            </Link>
          </Reveal>
        </div>
      </section>

      {/* ------------------------------------------------------ featured */}
      <section className="border-y border-line bg-surface/60 py-20">
        <div className="mx-auto max-w-[86rem] px-4 sm:px-6 lg:px-8">
          <Reveal>
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div>
                <p className="text-[11px] font-semibold tracking-[0.2em] text-pine-700 uppercase">This season</p>
                <h2 className="mt-2 font-display text-[clamp(1.9rem,3.6vw,2.9rem)] leading-[1.05]">
                  Courses the current cohort is actually finishing.
                </h2>
              </div>
              <div className="flex flex-wrap gap-2">
                {["All", "Development", "Data & AI", "Design", "Business"].map((label, index) => {
                  const slug = ["all", "development", "data-ai", "design", "business"][index];
                  return (
                    <a
                      key={label}
                      href={slug === "all" ? "/courses" : `/courses?category=${slug}`}
                      className={`rounded-full border px-3.5 py-1.5 text-xs font-semibold transition ${
                        index === 0
                          ? "border-ink bg-ink text-paper"
                          : "border-line bg-surface text-ink-soft hover:border-pine-600 hover:text-pine-700"
                      }`}
                    >
                      {label}
                    </a>
                  );
                })}
              </div>
            </div>
          </Reveal>

          <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {featured.map((course, index) => (
              <Reveal key={course.id} delay={index * 70}>
                <CourseCard course={toCardData(course)} />
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      {/* ------------------------------------------- sticky process list */}
      <section className="mx-auto max-w-[86rem] px-4 py-20 sm:px-6 lg:px-8">
        <div className="grid gap-12 lg:grid-cols-[0.85fr_1.15fr]">
          <div className="lg:sticky lg:top-28 lg:self-start">
            <p className="text-[11px] font-semibold tracking-[0.2em] text-pine-700 uppercase">The method</p>
            <h2 className="mt-2 font-display text-[clamp(1.9rem,3.6vw,2.9rem)] leading-[1.05]">
              Four things we refuse to compromise on.
            </h2>
            <p className="mt-4 max-w-sm text-sm leading-relaxed text-ink-muted">
              A course marketplace is only as good as the worst course on it. These are the rules we use to keep the
              floor high — and the reason our refund rate is under two percent.
            </p>
            <div className="mt-8 rounded-2xl border border-line bg-surface p-5">
              <div className="flex items-center gap-3">
                <Stars value={stats.avgRating} className="scale-125 origin-left" />
                <span className="font-display text-2xl">{(stats.avgRating / 10).toFixed(1)}</span>
              </div>
              <p className="mt-2 text-xs text-ink-muted">
                Across {stats.reviewCount} verified reviews and {stats.courseCount} courses.
              </p>
            </div>
          </div>

          <ol className="space-y-4">
            {STEPS.map((step, index) => (
              <Reveal key={step.title} delay={index * 80}>
                <li className="group relative flex gap-5 rounded-2xl border border-line bg-surface p-6 transition-colors hover:border-pine-600/40">
                  <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-pine-50 text-pine-700 transition-transform duration-500 group-hover:scale-110">
                    <step.icon className="h-5 w-5" aria-hidden />
                  </span>
                  <div>
                    <div className="flex items-baseline gap-3">
                      <span className="font-mono text-xs text-ink-muted">0{index + 1}</span>
                      <h3 className="font-display text-xl leading-snug">{step.title}</h3>
                    </div>
                    <p className="mt-2 text-sm leading-relaxed text-ink-soft">{step.body}</p>
                    <p className="mt-3 text-[11px] font-semibold tracking-wide text-pine-700 uppercase">{step.meta}</p>
                  </div>
                </li>
              </Reveal>
            ))}
          </ol>
        </div>
      </section>

      {/* ---------------------------------------------------- instructors */}
      <section className="border-y border-line bg-ink py-20 text-paper noise relative overflow-hidden">
        <div className="grid-paper pointer-events-none absolute inset-0 opacity-60" />
        <div className="relative mx-auto max-w-[86rem] px-4 sm:px-6 lg:px-8">
          <Reveal>
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div>
                <p className="text-[11px] font-semibold tracking-[0.2em] text-pine-300 uppercase">Who teaches here</p>
                <h2 className="mt-2 max-w-2xl font-display text-[clamp(1.9rem,3.6vw,2.9rem)] leading-[1.05]">
                  {instructors.length} practitioners. No career instructors.
                </h2>
              </div>
              <Link
                href="/instructors"
                className="group inline-flex items-center gap-2 rounded-full border border-white/20 px-4 py-2 text-sm font-semibold transition hover:border-pine-300 hover:text-pine-200"
              >
                Meet the faculty
                <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" aria-hidden />
              </Link>
            </div>
          </Reveal>

          <div className="no-scrollbar mt-10 flex snap-x snap-mandatory gap-4 overflow-x-auto pb-4">
            {instructors.map((instructor, index) => (
              <Reveal key={instructor.id} delay={index * 50} className="shrink-0 snap-start">
                <a
                  href={`/instructors/${instructor.slug}`}
                  className="card-lift group flex w-[17rem] flex-col rounded-2xl border border-white/10 bg-white/[0.04] p-5 transition-colors hover:border-pine-300/40"
                >
                  <Thumb
                    src={instructor.avatarUrl}
                    alt={instructor.name}
                    monogram={initials(instructor.name)}
                    className="h-24 w-24 rounded-2xl"
                    imgClassName="grayscale transition-all duration-700 group-hover:grayscale-0 group-hover:scale-105"
                  />
                  <h3 className="mt-4 font-display text-lg">{instructor.name}</h3>
                  <p className="mt-1 text-xs leading-relaxed text-pine-100/70">{instructor.headline}</p>
                  <dl className="mt-4 flex gap-4 border-t border-white/10 pt-3 text-[11px] text-pine-100/60">
                    <div>
                      <dt className="tracking-wide uppercase">Courses</dt>
                      <dd className="mt-0.5 font-display text-base text-paper">{instructor.courseCount}</dd>
                    </div>
                    <div>
                      <dt className="tracking-wide uppercase">Learners</dt>
                      <dd className="mt-0.5 font-display text-base text-paper">
                        {formatCompactNumber(instructor.studentCount)}
                      </dd>
                    </div>
                    <div>
                      <dt className="tracking-wide uppercase">Teaching</dt>
                      <dd className="mt-0.5 font-display text-base text-paper">{instructor.yearsTeaching}y</dd>
                    </div>
                  </dl>
                </a>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      {/* ---------------------------------------------------- testimonials */}
      <section className="mx-auto max-w-[86rem] px-4 py-20 sm:px-6 lg:px-8">
        <Reveal>
          <p className="text-[11px] font-semibold tracking-[0.2em] text-pine-700 uppercase">From the cohort</p>
          <h2 className="mt-2 max-w-2xl font-display text-[clamp(1.9rem,3.6vw,2.9rem)] leading-[1.05]">
            What people do differently afterwards.
          </h2>
        </Reveal>

        <div className="mt-10 grid gap-5 lg:grid-cols-3">
          {spotlightReviews.map((review, index) => (
            <Reveal key={review.id} delay={index * 90}>
              <figure
                className={`card-lift h-full rounded-2xl border border-line bg-surface p-6 ${
                  index === 1 ? "lg:-translate-y-4 lg:rotate-[-0.8deg]" : index === 2 ? "lg:rotate-[0.6deg]" : "lg:rotate-[-0.4deg]"
                }`}
              >
                <Quote className="h-6 w-6 text-pine-200" aria-hidden />
                <blockquote className="mt-3 font-display text-lg leading-snug">“{review.title}”</blockquote>
                <p className="mt-3 text-sm leading-relaxed text-ink-soft">{review.body}</p>
                <figcaption className="mt-5 flex items-center gap-3 border-t border-line pt-4">
                  <span className="grid h-9 w-9 place-items-center rounded-full bg-pine-800 font-display text-xs text-pine-100">
                    {initials(review.authorName)}
                  </span>
                  <span className="min-w-0">
                    <span className="block truncate text-sm font-semibold">{review.authorName}</span>
                    <a
                      href={`/courses/${review.courseSlug}`}
                      className="block truncate text-xs text-ink-muted underline decoration-dotted hover:text-pine-700"
                    >
                      {review.courseTitle}
                    </a>
                  </span>
                  <span className="ml-auto flex items-center gap-1 text-xs text-ink-muted">
                    <Stars value={review.rating * 10} />
                  </span>
                </figcaption>
              </figure>
            </Reveal>
          ))}
        </div>
      </section>

      {/* ---------------------------------------------------------- passes */}
      <section className="mx-auto max-w-[86rem] px-4 pb-20 sm:px-6 lg:px-8">
        <div className="overflow-hidden rounded-3xl border border-line bg-surface">
          <div className="grid lg:grid-cols-[1fr_1.3fr]">
            <div className="relative overflow-hidden bg-pine-800 p-8 text-paper lg:p-10">
              <div className="grid-paper pointer-events-none absolute inset-0 opacity-50" />
              <div className="relative">
                <Pill tone="dark">Ways to buy</Pill>
                <h2 className="mt-5 font-display text-[clamp(1.8rem,3.2vw,2.6rem)] leading-[1.05]">
                  One course, a bundle, or the whole studio.
                </h2>
                <p className="mt-4 max-w-sm text-sm leading-relaxed text-pine-100/80">
                  No subscription. You own what you buy, at the price you paid, including every update we record
                  after that.
                </p>
                <ul className="mt-7 space-y-2.5 text-sm">
                  {[
                    "30-day refund on everything",
                    "Lifetime access and updates",
                    "Certificates with verification links",
                    "Team seats enrolled individually",
                  ].map((item) => (
                    <li key={item} className="flex items-start gap-2.5 text-pine-100/90">
                      <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-pine-300" aria-hidden />
                      {item}
                    </li>
                  ))}
                </ul>
              </div>
            </div>

            <div className="grid gap-px bg-line sm:grid-cols-3">
              {[
                {
                  name: "Single course",
                  price: "$9–$14",
                  detail: "Any course, full curriculum, resources and certificate — from $9.",
                  code: null,
                  href: "/courses",
                  cta: "Browse courses",
                },
                {
                  name: "Three-course bundle",
                  price: "−25%",
                  detail: "Three courses for about $25 with the code applied at checkout.",
                  code: "STUDY25",
                  href: "/courses?sort=popular",
                  cta: "Build a bundle",
                  highlight: true,
                },
                {
                  name: "Team licence",
                  price: "−40%",
                  detail: "Four seats or more at $6 a course, each enrolled under its own email.",
                  code: "TEAM40",
                  href: "/courses?level=all",
                  cta: "Licence a team",
                },
              ].map((pass) => (
                <div
                  key={pass.name}
                  className={`flex flex-col p-7 ${pass.highlight ? "bg-pine-50" : "bg-surface"}`}
                >
                  <p className="text-[11px] font-semibold tracking-[0.18em] text-ink-muted uppercase">{pass.name}</p>
                  <p className="mt-3 font-display text-3xl">{pass.price}</p>
                  <p className="mt-2 flex-1 text-[13px] leading-relaxed text-ink-muted">{pass.detail}</p>
                  {pass.code ? (
                    <p className="mt-4 inline-flex w-fit items-center gap-2 rounded-lg border border-dashed border-pine-600/40 bg-surface px-2.5 py-1.5 font-mono text-xs font-semibold text-pine-800">
                      {pass.code}
                    </p>
                  ) : (
                    <p className="mt-4 text-xs text-ink-muted">
                      Avg. {formatDuration(Math.round((stats.hours * 60) / Math.max(1, stats.courseCount)))} of lessons
                      per course
                    </p>
                  )}
                  <a
                    href={pass.href}
                    className="mt-5 inline-flex items-center justify-center gap-2 rounded-full border border-ink px-4 py-2.5 text-sm font-semibold transition hover:bg-ink hover:text-paper"
                  >
                    {pass.cta}
                    <ArrowRight className="h-4 w-4" aria-hidden />
                  </a>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* ------------------------------------------------------------- faq */}
      <section className="mx-auto max-w-[86rem] px-4 pb-24 sm:px-6 lg:px-8">
        <div className="grid gap-10 lg:grid-cols-[0.8fr_1.2fr]">
          <div>
            <p className="text-[11px] font-semibold tracking-[0.2em] text-pine-700 uppercase">Before you buy</p>
            <h2 className="mt-2 font-display text-[clamp(1.8rem,3.2vw,2.6rem)] leading-[1.05]">
              The questions we get most.
            </h2>
            <p className="mt-4 max-w-sm text-sm leading-relaxed text-ink-muted">
              Still unsure? Every course page lists the full curriculum, the first lesson free, and the reviews from
              people who finished it.
            </p>
            <Link
              href="/courses"
              className="mt-6 inline-flex items-center gap-2 text-sm font-semibold text-pine-700 hover:text-pine-800"
            >
              Start with the catalogue
              <ArrowRight className="h-4 w-4" aria-hidden />
            </Link>
          </div>
          <Faq items={FAQS} />
        </div>
      </section>
    </>
  );
}
