"use client";

import type {
  ClusterStatus,
  GrievanceCategory,
  GrievanceStatus,
  Priority,
} from "@acadia/types";
import { Badge, type Tone } from "@acadia/ui";
import { humanize } from "@/lib/format";
import { roleHome } from "@/lib/roles";
import { useSession } from "@/lib/session";

export interface Person {
  id: string;
  name: string;
  rollNumber: string | null;
  email: string;
}

/** One complaint as the signed-in role sees it. Students and faculty get less than administrators. */
export interface GrievanceRow {
  id: string;
  referenceId: string;
  description: string;
  location: string | null;
  status: GrievanceStatus;
  hasAttachment: boolean;
  assignedDepartment: string | null;
  createdAt: string;
  updatedAt: string;
  resolvedAt: string | null;
  category: GrievanceCategory | null;
  // staff only
  priority?: Priority | null;
  summary?: string | null;
  // administrators only
  keywords?: string[];
  aiStatus?: "pending" | "completed" | "failed" | "overridden";
  aiConfidence?: number | null;
  suggestedRouting?: string | null;
  assignedTo?: Person | null;
  submittedBy?: Person;
  clusterId?: string | null;
}

export interface ClusterRow {
  id: string;
  title: string;
  summary: string | null;
  insights: string[];
  status: ClusterStatus;
  category: GrievanceCategory | null;
  location: string | null;
  memberCount: number;
  priorityDistribution: { high: number; medium: number; low: number };
  firstReportedAt: string | null;
  latestReportedAt: string | null;
  exemplarGrievanceId: string | null;
  cohesion: number | null;
  assignedDepartment: string | null;
  decidedAt: string | null;
  decisionNote: string | null;
  aiGenerated: { model: string | null; promptVersion: string | null };
}

export const CATEGORY_LABEL: Record<GrievanceCategory, string> = {
  hostel: "Hostel",
  mess: "Mess",
  academic: "Academic",
  transport: "Transport",
  finance: "Finance",
  infrastructure: "Infrastructure",
  it_network: "IT and network",
  other: "Other",
};

export const STATUS_LABEL: Partial<Record<GrievanceStatus, string>> = {
  submitted: "Submitted",
  pending_review: "Waiting for review",
  approved: "Approved",
  reclassified: "Reclassified",
  assigned: "Assigned",
  in_progress: "In progress",
  resolved: "Resolved",
  rejected: "Rejected",
  closed: "Closed",
};
export const statusLabel = (s: string) =>
  STATUS_LABEL[s as GrievanceStatus] ?? humanize(s);

/** Plain description of what moving to each status does, shown beside the action. */
export const ACTION_LABEL: Partial<Record<GrievanceStatus, string>> = {
  pending_review: "Send back for review",
  approved: "Approve classification",
  reclassified: "Reclassify",
  assigned: "Assign",
  in_progress: "Mark in progress",
  resolved: "Mark resolved",
  rejected: "Reject",
  closed: "Confirm resolved",
};

/** These changes must come with a written reason. The API enforces it too; this just asks up front. */
export const needsNote = (from: GrievanceStatus, to: GrievanceStatus) =>
  to === "rejected" || (from === "resolved" && to === "in_progress");

export const PRIORITY_TONE: Record<Priority, Tone> = {
  high: "danger",
  medium: "warn",
  low: "sea",
};
export const PRIORITY_LABEL: Record<Priority, string> = {
  high: "High",
  medium: "Medium",
  low: "Low",
};

export function PriorityBadge({
  value,
}: {
  value: Priority | null | undefined;
}) {
  if (!value) return <span className="text-ink-3">—</span>;
  return <Badge tone={PRIORITY_TONE[value]}>{PRIORITY_LABEL[value]}</Badge>;
}

export const CLUSTER_STATUS_LABEL: Record<ClusterStatus, string> = {
  suggested: "Suggested by AI",
  approved: "Approved",
  in_progress: "In progress",
  resolved: "Resolved",
  rejected: "Rejected",
};
export const CLUSTER_TONE: Record<ClusterStatus, Tone> = {
  suggested: "warn",
  approved: "brand",
  in_progress: "sea",
  resolved: "ok",
  rejected: "neutral",
};

export function useGrievancesBase(): string {
  const { user } = useSession();
  return `${roleHome(user.role)}/grievances`;
}

export function useIssuesBase(): string {
  const { user } = useSession();
  return `${roleHome(user.role)}/issues`;
}

export const snippet = (s: string, n = 140) =>
  s.length <= n ? s : `${s.slice(0, n - 1).trimEnd()}…`;
