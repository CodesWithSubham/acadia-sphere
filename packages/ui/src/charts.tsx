import type { ReactNode } from "react";
import { cn } from "cn";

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

/** Plain SVG line chart. The figures are also in a screen-reader table, so nothing is conveyed by the picture alone. */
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
  /** For counts: put gridlines only on whole numbers so labels never repeat. */ integerTicks?: boolean;
}) {
  const W = 560;
  const H = height;
  const pad = { l: 40, r: 16, t: 14, b: 28 };
  const xs = series[0]?.points.map((p) => p.x) ?? [];
  const values = series
    .flatMap((s) => s.points.map((p) => p.y))
    .filter((v): v is number => v !== null);
  if (xs.length === 0 || values.length === 0)
    return <p className="text-sm text-ink-3">Nothing to plot yet.</p>;
  const lo =
    yMin ?? Math.min(...values, ...(thresholds?.map((t) => t.value) ?? []));
  const hi =
    yMax ?? Math.max(...values, ...(thresholds?.map((t) => t.value) ?? []));
  const span = hi - lo || 1;
  const x = (i: number) =>
    pad.l +
    (xs.length === 1
      ? (W - pad.l - pad.r) / 2
      : (i * (W - pad.l - pad.r)) / (xs.length - 1));
  const y = (v: number) => pad.t + (1 - (v - lo) / span) * (H - pad.t - pad.b);
  const ticks = (() => {
    if (!integerTicks) return [0, 0.25, 0.5, 0.75, 1].map((f) => lo + f * span);
    const top = Math.ceil(hi);
    const bottom = Math.floor(lo);
    const step = Math.max(1, Math.ceil((top - bottom) / 4));
    const out: number[] = [];
    for (let v = bottom; v <= top; v += step) out.push(v);
    return out;
  })();
  // Thin the x labels so they never run into each other, whatever the number of points.
  const labelEvery = Math.max(1, Math.ceil(xs.length / 8));
  const dense = xs.length > 16;

  return (
    <figure>
      <svg
        viewBox={`0 0 ${W} ${H}`}
        role="img"
        aria-label={label}
        className="h-auto w-full"
      >
        {ticks.map((t) => (
          <g key={t}>
            <line
              x1={pad.l}
              x2={W - pad.r}
              y1={y(t)}
              y2={y(t)}
              stroke="var(--line)"
              strokeWidth={1}
            />
            <text
              x={pad.l - 8}
              y={y(t) + 4}
              textAnchor="end"
              fontSize={12}
              fill="var(--ink-3)"
              className="tabular-nums"
            >
              {format(Math.round(t * 100) / 100)}
            </text>
          </g>
        ))}
        {thresholds?.map((t) => (
          <g key={t.label}>
            <line
              x1={pad.l}
              x2={W - pad.r}
              y1={y(t.value)}
              y2={y(t.value)}
              stroke="var(--danger)"
              strokeWidth={1.25}
              strokeDasharray="5 4"
            />
            <text
              x={W - pad.r}
              y={y(t.value) - 5}
              textAnchor="end"
              fontSize={12}
              fill="var(--danger-text)"
            >
              {t.label}
            </text>
          </g>
        ))}
        {xs.map((label, i) =>
          i % labelEvery === 0 ? (
            <text
              key={label + i}
              x={x(i)}
              y={H - 8}
              textAnchor="middle"
              fontSize={12}
              fill="var(--ink-3)"
            >
              {label}
            </text>
          ) : null,
        )}
        {series.map((s, si) => {
          const color = s.color ?? CHART_COLORS[si % CHART_COLORS.length];
          const segments: string[] = [];
          let current = "";
          s.points.forEach((p, i) => {
            if (p.y === null) {
              if (current) segments.push(current);
              current = "";
            } else
              current += `${current ? "L" : "M"}${x(i).toFixed(1)},${y(p.y).toFixed(1)}`;
          });
          if (current) segments.push(current);
          return (
            <g key={s.name}>
              {segments.map((d) => (
                <path
                  key={d}
                  d={d}
                  fill="none"
                  stroke={color}
                  strokeWidth={2.25}
                  strokeLinejoin="round"
                  strokeLinecap="round"
                />
              ))}
              {s.points.map((p, i) =>
                p.y === null ? null : (
                  <circle
                    key={i}
                    cx={x(i)}
                    cy={y(p.y)}
                    r={dense ? 2 : 3.5}
                    fill={dense ? color : "var(--surface)"}
                    stroke={color}
                    strokeWidth={dense ? 1 : 2}
                  />
                ),
              )}
            </g>
          );
        })}
      </svg>
      {series.length > 1 ? (
        <figcaption className="mt-2 flex flex-wrap gap-4 text-xs text-ink-2">
          {series.map((s, si) => (
            <span key={s.name} className="inline-flex items-center gap-1.5">
              <span
                aria-hidden
                className="inline-block h-0.5 w-4 rounded"
                style={{
                  background: s.color ?? CHART_COLORS[si % CHART_COLORS.length],
                }}
              />
              {s.name}
            </span>
          ))}
        </figcaption>
      ) : null}
      {/* The wrapper is the visually hidden box: a table ignores `width: 1px` and would otherwise widen the page. */}
      <div className="sr-only">
        <table>
          <caption>{label}</caption>
          <thead>
            <tr>
              <th scope="col">Period</th>
              {series.map((s) => (
                <th key={s.name} scope="col">
                  {s.name}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {xs.map((label, i) => (
              <tr key={label + i}>
                <th scope="row">{label}</th>
                {series.map((s) => (
                  <td key={s.name}>
                    {s.points[i]?.y === null || s.points[i]?.y === undefined
                      ? "no data"
                      : format(s.points[i]!.y as number)}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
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
export function BarList({
  items,
  max,
  className,
}: {
  items: BarItem[];
  max?: number;
  className?: string;
}) {
  const top = max ?? Math.max(1, ...items.map((i) => i.value));
  return (
    <ul className={cn("flex flex-col gap-3", className)}>
      {items.map((it, i) => (
        <li
          key={i}
          className="grid grid-cols-[minmax(0,10rem)_1fr_auto] items-center gap-3 text-sm sm:grid-cols-[minmax(0,13rem)_1fr_auto]"
        >
          <span
            className="truncate text-ink"
            title={typeof it.label === "string" ? it.label : undefined}
          >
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
          <span className="min-w-10 text-right tabular-nums text-ink-2">
            {it.display ?? it.value}
          </span>
          {it.note ? (
            <span className="col-span-3 -mt-2 text-xs text-ink-3">
              {it.note}
            </span>
          ) : null}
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
  const top = Math.max(1, ...items.map((i) => i.value));
  return (
    <figure>
      <div
        role="img"
        aria-label={label}
        className="flex items-end gap-2"
        style={{ height }}
      >
        {items.map((it) => (
          <div
            key={it.label}
            className="flex h-full min-w-0 flex-1 flex-col justify-end gap-1"
          >
            <span className="text-center text-xs tabular-nums text-ink-2">
              {it.value}
            </span>
            <span
              className="block w-full rounded-t-sm"
              style={{
                height: `${(it.value / top) * 100}%`,
                minHeight: it.value > 0 ? 3 : 0,
                background: color,
              }}
            />
          </div>
        ))}
      </div>
      <div className="mt-1.5 flex gap-2">
        {items.map((it) => (
          <span
            key={it.label}
            className="min-w-0 flex-1 truncate text-center text-xs text-ink-3"
            title={it.label}
          >
            {it.label}
          </span>
        ))}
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
        `${i ? "L" : "M"}${((i * (width - 4)) / (values.length - 1) + 2).toFixed(1)},${(height - 3 - ((v - lo) / span) * (height - 6)).toFixed(1)}`,
    )
    .join("");
  return (
    <svg
      role="img"
      aria-label={label}
      width={width}
      height={height}
      viewBox={`0 0 ${width} ${height}`}
    >
      <path
        d={d}
        fill="none"
        stroke="var(--chart-1)"
        strokeWidth={2}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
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
export function OrbitRings({
  rings,
  size = 220,
}: {
  rings: OrbitRing[];
  size?: number;
}) {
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
          const f =
            r.fraction === null ? 0 : Math.max(0, Math.min(1, r.fraction));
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
      <ul className="flex min-w-48 flex-1 flex-col gap-3">
        {rings.map((r, i) => (
          <li key={r.label} className="flex items-start gap-3">
            <span
              aria-hidden
              className="mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full"
              style={{
                background: r.color ?? CHART_COLORS[i % CHART_COLORS.length],
              }}
            />
            <div className="min-w-0">
              <div className="flex items-baseline gap-2">
                <span className="font-display text-xl font-semibold tabular-nums text-ink">
                  {r.display}
                </span>
                <span className="text-[13px] text-ink-2">{r.label}</span>
              </div>
              {r.detail ? (
                <p className="text-xs text-ink-3">{r.detail}</p>
              ) : null}
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
