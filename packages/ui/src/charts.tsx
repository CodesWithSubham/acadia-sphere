"use client";

import { cn } from "cn";
import type { ReactNode } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Line,
  LineChart as RechartsLineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

/** Categorical colours come from CSS variables so charts follow the light/dark theme. */
export const CHART_COLORS = [
  "var(--chart-1)",
  "var(--chart-2)",
  "var(--chart-3)",
  "var(--chart-4)",
  "var(--chart-5)",
] as const;

// LineChart
export interface LineSeries {
  name: string;
  /** `y` may be null for a gap (e.g. a semester without data). */
  points: { x: string; y: number | null }[];
  color?: string;
}

/** Recharts line chart with screen-reader fallback table. */
export function LineChart({
  series,
  height = 220,
  yMin,
  yMax,
  format = (n: number) => String(n),
  label,
  thresholds,
  integerTicks,
}: {
  series: LineSeries[];
  height?: number;
  yMin?: number;
  yMax?: number;
  format?: (n: number) => string;
  label: string;
  thresholds?: { value: number; label: string }[];
  integerTicks?: boolean;
}) {
  const xs = series[0]?.points.map((p) => p.x) ?? [];
  const values = series.flatMap((s) => s.points.map((p) => p.y)).filter((v): v is number => v !== null);
  if (xs.length === 0 || values.length === 0) {
    return <p className="text-sm text-ink-3">Nothing to plot yet.</p>;
  }

  const data = xs.map((x, idx) => {
    const row: Record<string, string | number | null> = { x };
    for (const s of series) {
      row[s.name] = s.points[idx]?.y ?? null;
    }
    return row;
  });

  const domain: [number | "auto", number | "auto"] = [yMin ?? "auto", yMax ?? "auto"];

  return (
    <figure>
      <div role="img" aria-label={label} style={{ width: "100%", height }}>
        <ResponsiveContainer width="100%" height="100%">
          <RechartsLineChart data={data} margin={{ top: 10, right: 16, left: 0, bottom: 4 }}>
            <CartesianGrid stroke="var(--line)" strokeDasharray="3 3" vertical={false} />
            <XAxis
              dataKey="x"
              tick={{ fontSize: 12, fill: "var(--ink-3)" }}
              axisLine={{ stroke: "var(--line)" }}
              tickLine={false}
            />
            <YAxis
              domain={domain}
              allowDecimals={!integerTicks}
              tickFormatter={(v) => format(Number(v))}
              tick={{ fontSize: 12, fill: "var(--ink-3)" }}
              axisLine={false}
              tickLine={false}
              width={44}
            />
            <Tooltip
              formatter={(value) => (value == null ? "—" : format(Number(value)))}
              contentStyle={{
                background: "var(--surface)",
                border: "1px solid var(--line-strong)",
                borderRadius: 8,
                fontSize: 12,
              }}
            />
            {thresholds?.map((t) => (
              <ReferenceLine
                key={t.label}
                y={t.value}
                stroke="var(--ink-3)"
                strokeDasharray="4 4"
                label={{ value: t.label, position: "insideTopRight", fill: "var(--ink-3)", fontSize: 11 }}
              />
            ))}
            {series.map((s, si) => (
              <Line
                key={s.name}
                type="monotone"
                dataKey={s.name}
                stroke={s.color ?? CHART_COLORS[si % CHART_COLORS.length]}
                strokeWidth={2.25}
                dot={{ r: 3 }}
                activeDot={{ r: 5 }}
                connectNulls={false}
              />
            ))}
          </RechartsLineChart>
        </ResponsiveContainer>
      </div>
      {series.length > 1 ? (
        <figcaption className="mt-2 flex flex-wrap gap-4 text-xs text-ink-2">
          {series.map((s, si) => (
            <span key={s.name} className="inline-flex items-center gap-1.5">
              <span
                aria-hidden
                className="h-2 w-2 rounded-full"
                style={{ background: s.color ?? CHART_COLORS[si % CHART_COLORS.length] }}
              />
              {s.name}
            </span>
          ))}
        </figcaption>
      ) : null}
      <table className="sr-only">
        <caption>{label}</caption>
        <thead>
          <tr>
            <th>Point</th>
            {series.map((s) => (
              <th key={s.name}>{s.name}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {xs.map((xl, i) => (
            <tr key={xl}>
              <td>{xl}</td>
              {series.map((s) => (
                <td key={s.name}>
                  {s.points[i]?.y !== null && s.points[i]?.y !== undefined ? format(s.points[i]!.y!) : "—"}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </figure>
  );
}

// BarList
export interface BarItem {
  label: ReactNode;
  value: number;
  /** Text shown at the end of the bar (defaults to the value). */
  display?: ReactNode;
  color?: string;
  note?: ReactNode;
}

/** Horizontal bars with the label on the left: reads well for rankings and category counts. */
export function BarList({ items, max, className }: { items: BarItem[]; max?: number; className?: string }) {
  const top = max ?? Math.max(1, ...items.map((i) => i.value));
  return (
    <ul className={cn("flex flex-col gap-3", className)}>
      {items.map((it, i) => (
        <li
          key={i}
          className="grid grid-cols-[minmax(0,10rem)_1fr_auto] items-center gap-3 text-sm sm:grid-cols-[minmax(0,13rem)_1fr_auto]"
        >
          <span className="truncate text-ink" title={typeof it.label === "string" ? it.label : undefined}>
            {it.label}
          </span>
          <span className="h-2.5 overflow-hidden rounded-full bg-surface-2 ring-1 ring-inset ring-line">
            <span
              className="block h-full rounded-full"
              style={{
                width: `${Math.max(2, Math.min(100, (it.value / top) * 100))}%`,
                background: it.color ?? "var(--chart-1)",
              }}
            />
          </span>
          <span className="min-w-10 text-right tabular-nums text-ink-2">{it.display ?? it.value}</span>
          {it.note ? <span className="col-span-3 -mt-2 text-xs text-ink-3">{it.note}</span> : null}
        </li>
      ))}
    </ul>
  );
}

// ColumnChart
export function ColumnChart({
  items,
  height = 160,
  label,
  color = "var(--chart-1)",
}: {
  items: { label: string; value: number }[];
  height?: number;
  label: string;
  color?: string;
}) {
  return (
    <figure>
      <div role="img" aria-label={label} style={{ width: "100%", height }}>
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={items} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
            <XAxis
              dataKey="label"
              tick={{ fontSize: 12, fill: "var(--ink-3)" }}
              axisLine={{ stroke: "var(--line)" }}
              tickLine={false}
            />
            <YAxis hide />
            <Tooltip
              contentStyle={{
                background: "var(--surface)",
                border: "1px solid var(--line-strong)",
                borderRadius: 8,
                fontSize: 12,
              }}
            />
            <Bar dataKey="value" fill={color} radius={[4, 4, 0, 0]} />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </figure>
  );
}

// Sparkline
export function Sparkline({
  values,
  width = 96,
  height = 28,
  label,
}: {
  values: number[];
  width?: number;
  height?: number;
  label: string;
}) {
  if (values.length < 2) return null;
  const lo = Math.min(...values);
  const hi = Math.max(...values);
  const span = hi - lo || 1;
  const d = values
    .map(
      (v, i) =>
        `${i ? "L" : "M"}${((i * (width - 4)) / (values.length - 1) + 2).toFixed(1)},${(
          height -
          3 -
          ((v - lo) / span) * (height - 6)
        ).toFixed(1)}`,
    )
    .join("");
  return (
    <svg role="img" aria-label={label} width={width} height={height} viewBox={`0 0 ${width} ${height}`}>
      <path d={d} fill="none" stroke="var(--chart-1)" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

// OrbitRings
export interface OrbitRing {
  label: string;
  /** 0..1, or null when the figure cannot be computed (the ring stays empty and dashed). */
  fraction: number | null;
  display: string;
  detail?: string;
  color?: string;
}

/**
 * The Semester Digital Twin at a glance: concentric rings, one per measure, each filled to its own scale.
 * It is deliberately not a single "score": every ring keeps its own label, value and caveat.
 */
export function OrbitRings({ rings, size = 220 }: { rings: OrbitRing[]; size?: number }) {
  const c = size / 2;
  const stroke = 12;
  const gap = 7;
  return (
    <div className="flex flex-wrap items-center gap-x-8 gap-y-5">
      <svg
        viewBox={`0 0 ${size} ${size}`}
        width={size}
        height={size}
        role="img"
        aria-label={rings.map((r) => `${r.label}: ${r.display}`).join("; ")}
        className="shrink-0"
      >
        {rings.map((r, i) => {
          const radius = c - stroke / 2 - 2 - i * (stroke + gap);
          const circ = 2 * Math.PI * radius;
          const color = r.color ?? CHART_COLORS[i % CHART_COLORS.length];
          const f = r.fraction === null ? 0 : Math.max(0, Math.min(1, r.fraction));
          return (
            <g key={r.label} transform={`rotate(-90 ${c} ${c})`}>
              <circle
                cx={c}
                cy={c}
                r={radius}
                fill="none"
                stroke="var(--line)"
                strokeWidth={stroke}
                strokeDasharray={r.fraction === null ? "2 6" : undefined}
              />
              {r.fraction !== null ? (
                <circle
                  cx={c}
                  cy={c}
                  r={radius}
                  fill="none"
                  stroke={color}
                  strokeWidth={stroke}
                  strokeLinecap="round"
                  strokeDasharray={`${f * circ} ${circ}`}
                />
              ) : null}
            </g>
          );
        })}
      </svg>
      <ul className="flex min-w-[12rem] flex-1 flex-col gap-3">
        {rings.map((r, i) => (
          <li key={r.label} className="flex items-start gap-3">
            <span
              aria-hidden
              className="mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full"
              style={{ background: r.color ?? CHART_COLORS[i % CHART_COLORS.length] }}
            />
            <div className="min-w-0">
              <div className="flex items-baseline gap-2">
                <span className="font-display text-xl font-semibold tabular-nums text-ink">{r.display}</span>
                <span className="text-[13px] text-ink-2">{r.label}</span>
              </div>
              {r.detail ? <p className="text-xs text-ink-3">{r.detail}</p> : null}
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
