import type { Metadata } from "next";
import Link from "next/link";
import {
  ArrowUpRight,
  Banknote,
  GraduationCap,
  Package,
  Plus,
  Receipt,
  Star,
  Users,
} from "lucide-react";
import { AdminLogin } from "@/components/admin/AdminLogin";
import { CategoryChart, RevenueChart, TopCoursesChart } from "@/components/admin/DashboardCharts";
import { Pill, Reveal, Stars, Thumb } from "@/components/ui";
import { getAdminOverview, listCategories } from "@/lib/data";
import { config } from "@/lib/config";
import { isAdmin } from "@/lib/session";
import { formatDate, formatMoney, formatMoneyExact, formatRelativeDate, initials } from "@/lib/format";

export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "Dashboard" };

export default async function AdminDashboard() {
  if (!(await isAdmin())) {
    return <AdminLogin adminEmail={config.adminEmail} adminPassword={config.adminPassword} />;
  }

  const [overview, categories] = await Promise.all([getAdminOverview(), listCategories()]);
  const categoryNameById = new Map(categories.map((category) => [category.id, category]));

  const last30 = overview.days.reduce((sum, day) => sum + day.revenue, 0) * 100;
  const topCourses = overview.topCourses.map((row) => ({
    name: row.course.title,
    revenue: row.revenue / 100,
    units: row.units,
    completion: row.completion,
  }));
  const categoryRevenue = overview.categoryRevenue
    .map((row) => ({
      name: categoryNameById.get(row.categoryId)?.name ?? "Other",
      revenue: row.revenue / 100,
      color: categoryNameById.get(row.categoryId)?.accent ?? "#0d6b4f",
    }))
    .sort((a, b) => b.revenue - a.revenue);

  const kpis = [
    {
      label: "Revenue · last 30 days",
      value: formatMoney(last30),
      detail: `${formatMoney(overview.revenueCents)} lifetime`,
      icon: Banknote,
      tone: "pine" as const,
    },
    {
      label: "Orders",
      value: String(overview.orderCount),
      detail: `${formatMoney(overview.avgOrderValue)} average order`,
      icon: Receipt,
      tone: "neutral" as const,
    },
    {
      label: "Learners",
      value: String(overview.studentCount),
      detail: `${overview.enrollmentCount} enrolments`,
      icon: Users,
      tone: "neutral" as const,
    },
    {
      label: "Catalogue",
      value: `${overview.publishedCount}/${overview.courseCount}`,
      detail: `${overview.lessonCount} lessons published`,
      icon: Package,
      tone: "neutral" as const,
    },
    {
      label: "Average rating",
      value: (overview.avgRating / 10).toFixed(1),
      detail: `${overview.reviewCount} reviews`,
      icon: Star,
      tone: "amber" as const,
    },
    {
      label: "Refunds",
      value: formatMoney(overview.refundCents),
      detail: "access revoked automatically",
      icon: GraduationCap,
      tone: "clay" as const,
    },
  ];

  return (
    <>
      <section className="border-b border-line bg-surface/70">
        <div className="grid-paper-light mx-auto max-w-[86rem] px-4 py-10 sm:px-6 lg:px-8">
          <div className="flex flex-wrap items-end justify-between gap-5">
            <div>
              <p className="font-mono text-[11px] tracking-[0.2em] text-pine-700 uppercase">
                {new Intl.DateTimeFormat("en-US", { weekday: "long", month: "long", day: "numeric" }).format(new Date())}
              </p>
              <h1 className="mt-2 font-display text-[clamp(2rem,4.4vw,3rem)] leading-[1.04]">
                Studio dashboard
              </h1>
              <p className="mt-3 max-w-xl text-sm leading-relaxed text-ink-muted">
                Everything below is read live from the database: orders written at checkout, enrolments created with
                them, lesson progress from the player, and reviews posted on course pages.
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <Link
                href="/admin/courses/new"
                className="inline-flex items-center gap-1.5 rounded-full bg-pine-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-pine-700"
              >
                <Plus className="h-4 w-4" aria-hidden />
                New course
              </Link>
              <Link
                href="/admin/orders"
                className="inline-flex items-center gap-1.5 rounded-full border border-line bg-surface px-4 py-2.5 text-sm font-semibold transition hover:border-ink"
              >
                <Receipt className="h-4 w-4" aria-hidden />
                Orders
              </Link>
            </div>
          </div>

          <dl className="mt-8 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {kpis.map((kpi, index) => (
              <Reveal key={kpi.label} delay={index * 50}>
                <div className="card-lift h-full rounded-2xl border border-line bg-surface p-5">
                  <dt className="flex items-center justify-between text-[11px] font-semibold tracking-[0.14em] text-ink-muted uppercase">
                    {kpi.label}
                    <span
                      className={`grid h-8 w-8 place-items-center rounded-lg ${
                        kpi.tone === "pine"
                          ? "bg-pine-50 text-pine-700"
                          : kpi.tone === "amber"
                            ? "bg-[#fdf4e6] text-amber-brand"
                            : kpi.tone === "clay"
                              ? "bg-[#fbeeea] text-clay"
                              : "bg-paper text-ink-muted"
                      }`}
                    >
                      <kpi.icon className="h-4 w-4" aria-hidden />
                    </span>
                  </dt>
                  <dd className="mt-3 font-display text-[2.1rem] leading-none">{kpi.value}</dd>
                  <dd className="mt-2 text-xs text-ink-muted">{kpi.detail}</dd>
                </div>
              </Reveal>
            ))}
          </dl>
        </div>
      </section>

      <section className="mx-auto max-w-[86rem] space-y-6 px-4 py-10 sm:px-6 lg:px-8">
        <div className="grid gap-6 lg:grid-cols-[1.5fr_1fr]">
          <RevenueChart data={overview.days} />
          <CategoryChart data={categoryRevenue} />
        </div>

        <TopCoursesChart data={topCourses} />

        <div className="grid gap-6 lg:grid-cols-[1.3fr_0.7fr]">
          {/* top courses table */}
          <div className="rounded-2xl border border-line bg-surface">
            <div className="flex items-center justify-between border-b border-line px-5 py-4">
              <h2 className="font-display text-lg">Course performance</h2>
              <Link
                href="/admin/courses"
                className="group inline-flex items-center gap-1 text-xs font-semibold text-pine-700 transition hover:text-pine-800"
              >
                Manage catalogue
                <ArrowUpRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" aria-hidden />
              </Link>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[40rem] text-left text-sm">
                <thead className="border-b border-line bg-paper/60 text-[11px] tracking-wide text-ink-muted uppercase">
                  <tr>
                    <th className="px-5 py-2.5 font-semibold">Course</th>
                    <th className="px-3 py-2.5 font-semibold">Units</th>
                    <th className="px-3 py-2.5 font-semibold">Revenue</th>
                    <th className="px-3 py-2.5 font-semibold">Avg completion</th>
                    <th className="px-5 py-2.5 font-semibold">Rating</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {overview.topCourses.map((row) => (
                    <tr key={row.course.id} className="transition-colors hover:bg-paper/40">
                      <td className="px-5 py-3">
                        <div className="flex items-center gap-3">
                          <Thumb
                            src={row.course.thumbnailUrl}
                            alt=""
                            monogram={initials(row.course.title)}
                            className="h-9 w-14 shrink-0 rounded-md"
                          />
                          <div className="min-w-0">
                            <Link href={`/courses/${row.course.slug}`} className="block truncate text-sm font-semibold hover:text-pine-700">
                              {row.course.title}
                            </Link>
                            <span className="text-[11px] text-ink-muted">
                              {categoryNameById.get(row.course.categoryId)?.name}
                              {row.course.published ? "" : " · draft"}
                            </span>
                          </div>
                        </div>
                      </td>
                      <td className="px-3 py-3 text-xs">{row.units}</td>
                      <td className="px-3 py-3 font-display text-base">{formatMoney(row.revenue)}</td>
                      <td className="px-3 py-3">
                        <div className="flex items-center gap-2">
                          <span className="h-1.5 w-20 overflow-hidden rounded-full bg-line">
                            <span
                              className="block h-full rounded-full bg-pine-600 transition-[width] duration-700"
                              style={{ width: `${row.completion}%` }}
                            />
                          </span>
                          <span className="text-xs text-ink-muted">{row.completion}%</span>
                        </div>
                      </td>
                      <td className="px-5 py-3">
                        <span className="flex items-center gap-1.5 text-xs">
                          <Stars value={row.course.ratingAvg} />
                          {(row.course.ratingAvg / 10).toFixed(1)}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* recent activity */}
          <div className="space-y-6">
            <div className="rounded-2xl border border-line bg-surface">
              <div className="flex items-center justify-between border-b border-line px-5 py-4">
                <h2 className="font-display text-lg">Recent orders</h2>
                <Link href="/admin/orders" className="text-xs font-semibold text-pine-700 hover:text-pine-800">
                  All orders
                </Link>
              </div>
              <ul className="divide-y divide-line">
                {overview.recentOrders.slice(0, 6).map((order) => (
                  <li key={order.id} className="flex items-center gap-3 px-5 py-3">
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium">{order.customerName}</p>
                      <p className="font-mono text-[11px] text-ink-muted">
                        {order.code} · {formatRelativeDate(order.createdAt)}
                      </p>
                    </div>
                    <span className="shrink-0 text-sm font-semibold">{formatMoneyExact(order.totalCents)}</span>
                    {order.status === "refunded" ? <Pill tone="clay">Refunded</Pill> : <Pill tone="pine">Paid</Pill>}
                  </li>
                ))}
              </ul>
            </div>

            <div className="rounded-2xl border border-line bg-surface">
              <div className="flex items-center justify-between border-b border-line px-5 py-4">
                <h2 className="font-display text-lg">Latest reviews</h2>
                <Link href="/admin/reviews" className="text-xs font-semibold text-pine-700 hover:text-pine-800">
                  Moderate
                </Link>
              </div>
              <ul className="divide-y divide-line">
                {overview.recentReviews.map((review) => (
                  <li key={review.id} className="px-5 py-3">
                    <div className="flex items-center gap-2">
                      <Stars value={review.rating * 10} />
                      <span className="truncate text-xs font-semibold">{review.authorName}</span>
                      <span className="ml-auto shrink-0 text-[11px] text-ink-muted">
                        {formatRelativeDate(review.createdAt)}
                      </span>
                    </div>
                    <p className="mt-1 truncate text-sm">{review.title}</p>
                  </li>
                ))}
              </ul>
            </div>

            <div className="rounded-2xl border border-line bg-paper/70 p-5 text-xs leading-relaxed text-ink-muted">
              <p className="font-semibold text-ink-soft">How this demo is wired</p>
              <p className="mt-2">
                Checkout writes an order, order items and enrolments in one request; refunds delete the enrolments
                attached to that order. Lesson progress is stored per enrolment and recomputed into the completion
                percentages above. Reviews recalculate the course rating immediately.
              </p>
              <p className="mt-2">
                Seeded on first run: {overview.courseCount} courses, {overview.lessonCount} lessons,{" "}
                {overview.orderCount} orders. Last order {overview.recentOrders[0] ? formatDate(overview.recentOrders[0].createdAt) : "—"}.
              </p>
            </div>
          </div>
        </div>

      </section>
    </>
  );
}
