"use client";

import { useState } from "react";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { formatMoney } from "@/lib/format";

type DayPoint = { date: string; revenue: number; orders: number };
type CoursePoint = { name: string; revenue: number; units: number; completion: number };
type CategoryPoint = { name: string; revenue: number; color: string };

const CHART_COLORS = ["#0d6b4f", "#c2761b", "#5b3a63", "#b4462f", "#1f5f74", "#3f5b32", "#8a5a2b"];

function tooltipStyle() {
  return {
    background: "#ffffff",
    border: "1px solid #e2e0d6",
    borderRadius: "0.75rem",
    fontSize: "12px",
    color: "#161a18",
    boxShadow: "0 12px 30px -18px rgba(22,26,24,0.35)",
  } as const;
}

export function RevenueChart({ data }: { data: DayPoint[] }) {
  const [range, setRange] = useState<7 | 14 | 30>(30);
  const points = data.slice(-range);

  return (
    <div className="rounded-2xl border border-line bg-surface p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-lg">Revenue, last {range} days</h2>
          <p className="mt-0.5 text-xs text-ink-muted">
            Paid orders only ·{" "}
            <strong className="text-pine-700">
              {formatMoney(points.reduce((sum, point) => sum + point.revenue * 100, 0))}
            </strong>{" "}
            in this window
          </p>
        </div>
        <div className="flex rounded-full border border-line p-0.5">
          {([7, 14, 30] as const).map((option) => (
            <button
              key={option}
              type="button"
              onClick={() => setRange(option)}
              className={`rounded-full px-3 py-1.5 text-xs font-semibold transition ${
                range === option ? "bg-ink text-paper" : "text-ink-muted hover:text-ink"
              }`}
              aria-pressed={range === option}
            >
              {option}d
            </button>
          ))}
        </div>
      </div>

      <div className="mt-5 h-64">
        {points.every((point) => point.revenue === 0) ? (
          <ChartEmpty label="No paid orders in this window yet." />
        ) : (
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={points} margin={{ top: 6, right: 8, left: -18, bottom: 0 }}>
              <defs>
                <linearGradient id="revenueFill" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#0d6b4f" stopOpacity={0.35} />
                  <stop offset="100%" stopColor="#0d6b4f" stopOpacity={0.02} />
                </linearGradient>
              </defs>
              <CartesianGrid stroke="#e2e0d6" strokeDasharray="3 6" vertical={false} />
              <XAxis
                dataKey="date"
                tickFormatter={(value: string) =>
                  new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric" }).format(new Date(value))
                }
                tick={{ fontSize: 11, fill: "#5f6b64" }}
                axisLine={false}
                tickLine={false}
                minTickGap={22}
              />
              <YAxis
                tick={{ fontSize: 11, fill: "#5f6b64" }}
                axisLine={false}
                tickLine={false}
                tickFormatter={(value: number) => `$${Math.round(value)}`}
              />
              <Tooltip
                contentStyle={tooltipStyle()}
                formatter={(value, name) => [
                  formatMoney(Number(value ?? 0) * 100),
                  String(name ?? "revenue") === "revenue" ? "Revenue" : String(name ?? ""),
                ]}
                labelFormatter={(label) =>
                  new Intl.DateTimeFormat("en-US", { weekday: "short", month: "short", day: "numeric" }).format(
                    new Date(String(label)),
                  )
                }
              />
              <Area
                type="monotone"
                dataKey="revenue"
                stroke="#0d6b4f"
                strokeWidth={2}
                fill="url(#revenueFill)"
                animationDuration={900}
              />
            </AreaChart>
          </ResponsiveContainer>
        )}
      </div>
    </div>
  );
}

export function TopCoursesChart({ data }: { data: CoursePoint[] }) {
  return (
    <div className="rounded-2xl border border-line bg-surface p-5">
      <h2 className="font-display text-lg">Revenue by course</h2>
      <p className="mt-0.5 text-xs text-ink-muted">Top eight sellers with completion rate overlay</p>
      <div className="mt-5 h-72">
        {data.length === 0 || data.every((item) => item.revenue === 0) ? (
          <ChartEmpty label="No sales recorded yet." />
        ) : (
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={data} layout="vertical" margin={{ top: 4, right: 16, left: 8, bottom: 0 }}>
              <CartesianGrid stroke="#e2e0d6" strokeDasharray="3 6" horizontal={false} />
              <XAxis
                type="number"
                tick={{ fontSize: 11, fill: "#5f6b64" }}
                axisLine={false}
                tickLine={false}
                tickFormatter={(value: number) => `$${Math.round(value)}`}
              />
              <YAxis
                type="category"
                dataKey="name"
                width={140}
                tick={{ fontSize: 11, fill: "#2b322e" }}
                axisLine={false}
                tickLine={false}
                tickFormatter={(value: string) => (value.length > 24 ? `${value.slice(0, 23)}…` : value)}
              />
              <Tooltip
                contentStyle={tooltipStyle()}
                cursor={{ fill: "rgba(13,107,79,0.06)" }}
                formatter={(value, name) => {
                  const key = String(name ?? "");
                  if (key === "revenue") return [formatMoney(Number(value ?? 0) * 100), "Revenue"];
                  if (key === "completion") return [`${value ?? 0}%`, "Avg completion"];
                  return [String(value ?? ""), key === "units" ? "Units sold" : key];
                }}
              />
              <Legend wrapperStyle={{ fontSize: 11 }} />
              <Bar dataKey="revenue" name="revenue" fill="#0d6b4f" radius={[0, 6, 6, 0]} animationDuration={800} />
              <Bar dataKey="completion" name="completion" fill="#c2761b" radius={[0, 6, 6, 0]} animationDuration={800} />
            </BarChart>
          </ResponsiveContainer>
        )}
      </div>
    </div>
  );
}

export function CategoryChart({ data }: { data: CategoryPoint[] }) {
  const filtered = data.filter((item) => item.revenue > 0);
  return (
    <div className="rounded-2xl border border-line bg-surface p-5">
      <h2 className="font-display text-lg">Revenue mix by faculty</h2>
      <p className="mt-0.5 text-xs text-ink-muted">Where the money actually comes from</p>
      <div className="mt-3 h-64">
        {filtered.length === 0 ? (
          <ChartEmpty label="No revenue to split yet." />
        ) : (
          <ResponsiveContainer width="100%" height="100%">
            <PieChart>
              <Pie
                data={filtered}
                dataKey="revenue"
                nameKey="name"
                innerRadius={52}
                outerRadius={84}
                paddingAngle={2}
                animationDuration={800}
              >
                {filtered.map((entry, index) => (
                  <Cell key={entry.name} fill={entry.color || CHART_COLORS[index % CHART_COLORS.length]} />
                ))}
              </Pie>
              <Tooltip
                contentStyle={tooltipStyle()}
                formatter={(value) => [formatMoney(Number(value ?? 0) * 100), "Revenue"]}
              />
              <Legend wrapperStyle={{ fontSize: 11 }} />
            </PieChart>
          </ResponsiveContainer>
        )}
      </div>
    </div>
  );
}

function ChartEmpty({ label }: { label: string }) {
  return (
    <div className="grid h-full place-items-center rounded-xl border border-dashed border-line-strong bg-paper/50 text-center">
      <p className="max-w-[16rem] text-xs text-ink-muted">{label}</p>
    </div>
  );
}
