import { format, formatDistanceToNow } from "date-fns";

export const fmtDate = (v: string | Date | null | undefined) => (v ? format(new Date(v), "d MMM yyyy") : "—");
export const fmtDateTime = (v: string | Date | null | undefined) => (v ? format(new Date(v), "d MMM, h:mm a") : "—");

export function timeAgo(v: string | Date | null | undefined): string {
  if (!v) return "—";
  return formatDistanceToNow(new Date(v), { addSuffix: true });
}

export const fmtNum = (n: number | null | undefined, digits = 0) =>
  n === null || n === undefined || Number.isNaN(n)
    ? "—"
    : n.toLocaleString("en-IN", { minimumFractionDigits: digits, maximumFractionDigits: digits });

export const fmtPct = (n: number | null | undefined, digits = 0) =>
  n === null || n === undefined || Number.isNaN(n)
    ? "—"
    : `${n.toLocaleString("en-IN", { minimumFractionDigits: digits, maximumFractionDigits: digits })}%`;

export const fmtBytes = (b: number) =>
  b < 1024 ? `${b} B` : b < 1024 * 1024 ? `${(b / 1024).toFixed(0)} KB` : `${(b / 1024 / 1024).toFixed(1)} MB`;

/** "in_progress" -> "In progress" */
export const humanize = (s: string) => {
  const t = s.replace(/_/g, " ");
  return t.charAt(0).toUpperCase() + t.slice(1);
};
