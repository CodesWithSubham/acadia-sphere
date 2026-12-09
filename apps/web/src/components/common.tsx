"use client";

import type { Permission } from "@acadia/permissions";
import {
  Badge,
  Card,
  EmptyState,
  ErrorState,
  Skeleton,
  type Tone,
} from "@acadia/ui";
import type { ReactNode } from "react";
import type { ApiQueryState } from "@/hooks/queries";
import { humanize } from "@/lib/format";
import { useSession } from "@/lib/session";

/** Renders the right thing for each state of a request, so every page handles loading and failure the same way. */
export function Async<T>({
  state,
  children,
  skeleton,
}: {
  state: ApiQueryState<T>;
  children: (data: T) => ReactNode;
  skeleton?: ReactNode;
}) {
  if (state.error)
    return <ErrorState message={state.error.message} onRetry={state.reload} />;
  if (state.loading || state.data === undefined)
    return <>{skeleton ?? <Skeleton className="h-32" />}</>;
  return <>{children(state.data)}</>;
}

export function CardSkeleton({ rows = 3 }: { rows?: number }) {
  return (
    <Card className="space-y-3 p-5" aria-busy="true" aria-label="Loading">
      {Array.from({ length: rows }, (_, i) => (
        <Skeleton key={i} className="h-5" />
      ))}
    </Card>
  );
}

/** The API refuses anyway; this just gives a clear message instead of a page of errors for the wrong role. */
export function Require({
  permission,
  children,
}: {
  permission: Permission | Permission[];
  children: ReactNode;
}) {
  const { can } = useSession();
  const perms = Array.isArray(permission) ? permission : [permission];
  if (!can(...perms)) {
    return (
      <Card>
        <EmptyState title="This page isn’t part of your role">
          Ask an administrator if you think you should have access.
        </EmptyState>
      </Card>
    );
  }
  return <>{children}</>;
}

const STATUS_TONE: Record<string, Tone> = {
  // documents & jobs
  ready: "ok",
  completed: "ok",
  uploaded: "neutral",
  queued: "neutral",
  processing: "sea",
  active: "sea",
  retrying: "warn",
  failed: "danger",
  deleting: "warn",
  // assessments
  draft: "warn",
  published: "ok",
  generating: "sea",
  archived: "neutral",
  // grievances
  submitted: "sea",
  pending_review: "warn",
  approved: "brand",
  reclassified: "brand",
  assigned: "brand",
  in_progress: "sea",
  resolved: "ok",
  rejected: "danger",
  closed: "neutral",
  // clusters
  suggested: "warn",
  // attendance and results
  safe: "ok",
  watch: "warn",
  shortage: "danger",
  passed: "ok",
  // risk & priority
  high: "danger",
  medium: "warn",
  low: "sea",
  none: "ok",
};

export function StatusBadge({
  status,
  label,
}: {
  status: string;
  label?: string;
}) {
  return (
    <Badge tone={STATUS_TONE[status] ?? "neutral"}>
      {label ?? humanize(status)}
    </Badge>
  );
}

/** A labelled line of text with the answer next to it: used in detail panels. */
export function Detail({
  label,
  children,
}: {
  label: ReactNode;
  children: ReactNode;
}) {
  return (
    <div className="min-w-0">
      <dt className="text-[13px] text-ink-3">{label}</dt>
      <dd className="mt-0.5 wrap-break-word text-sm text-ink">{children}</dd>
    </div>
  );
}
