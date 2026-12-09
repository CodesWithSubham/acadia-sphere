"use client";

import type { GrievanceCategory, Priority } from "@acadia/types";
import { BarList, Card, CardBody, CardHeader, LineChart, Stat } from "@acadia/ui";
import Link from "next/link";
import { Async, CardSkeleton, StatusBadge } from "@/components/common";
import { useGrievanceOverviewQuery } from "@/hooks/queries";
import { fmtNum } from "@/lib/format";
import { CATEGORY_LABEL, CLUSTER_STATUS_LABEL, PRIORITY_LABEL, statusLabel, useIssuesBase } from "./shared";

interface Overview {
  total: number;
  open: number;
  byStatus: Record<string, number>;
  byCategory: Record<string, number>;
  byPriority: Record<string, number>;
  trend: { date: string; count: number }[];
  awaitingReview: number;
  needsManualClassification: number;
  averageResolutionHours: number | null;
  resolvedCount: number;
  topLocations: { location: string; count: number }[];
  clusters: { byStatus: Record<string, number>; top: { id: string; title: string; status: keyof typeof CLUSTER_STATUS_LABEL; memberCount: number; category: GrievanceCategory | null }[]; unclusteredGrievances: number };
}

const PRIORITY_COLOR: Record<Priority, string> = { high: "var(--danger)", medium: "var(--chart-3)", low: "var(--chart-2)" };
const title = (s: string) => s.replace(/\b\w/g, (c) => c.toUpperCase());

/** Institution-wide counts from the grievance records. Nothing here is predicted. */
export function OverviewPanel() {
  const issuesBase = useIssuesBase();
  const o = useGrievanceOverviewQuery<Overview>();
  return (
    <Async state={o} skeleton={<CardSkeleton rows={6} />}>
      {(d) => {
        const cats = Object.entries(d.byCategory).sort((a, b) => b[1] - a[1]);
        const prios = (["high", "medium", "low"] as Priority[]).map((p) => ({ label: PRIORITY_LABEL[p], value: d.byPriority[p] ?? 0, color: PRIORITY_COLOR[p] }));
        const statuses = Object.entries(d.byStatus).sort((a, b) => b[1] - a[1]);
        return (
          <div className="space-y-5">
            <Card className="grid gap-5 p-5 sm:grid-cols-2 lg:grid-cols-5">
              <Stat label="All grievances" value={fmtNum(d.total)} />
              <Stat label="Still open" value={fmtNum(d.open)} />
              <Stat label="Waiting for your review" value={fmtNum(d.awaitingReview)} tone={d.awaitingReview > 0 ? "warn" : "ok"} />
              <Stat label="Average time to resolve" value={d.averageResolutionHours === null ? "—" : d.averageResolutionHours < 1 ? `${Math.max(1, Math.round(d.averageResolutionHours * 60))} min` : `${fmtNum(d.averageResolutionHours, 1)} h`} hint={d.resolvedCount > 0 ? `Across ${d.resolvedCount} resolved` : "Nothing resolved yet"} />
              <Stat label="Need manual classification" value={fmtNum(d.needsManualClassification)} tone={d.needsManualClassification > 0 ? "danger" : "ok"} hint={d.needsManualClassification > 0 ? "AI triage didn’t complete" : undefined} />
            </Card>

            <Card>
              <CardHeader title="New grievances, last 30 days" />
              <CardBody>
                <LineChart label="Grievances raised per day over the last 30 days" yMin={0} integerTicks format={(n) => String(Math.round(n))} series={[{ name: "Raised", points: d.trend.map((t) => ({ x: t.date.slice(5), y: t.count })) }]} />
              </CardBody>
            </Card>

            <div className="grid gap-5 lg:grid-cols-2">
              <Card>
                <CardHeader title="By category" />
                <CardBody>{cats.length === 0 ? <p className="text-sm text-ink-3">Nothing yet.</p> : <BarList items={cats.map(([k, n]) => ({ label: CATEGORY_LABEL[k as GrievanceCategory] ?? title(k.replace(/_/g, " ")), value: n }))} />}</CardBody>
              </Card>
              <Card>
                <CardHeader title="By priority" description="As set by AI triage or by an administrator." />
                <CardBody>
                  <BarList items={prios} />
                </CardBody>
              </Card>
              <Card>
                <CardHeader title="By status" />
                <CardBody>{statuses.length === 0 ? <p className="text-sm text-ink-3">Nothing yet.</p> : <BarList items={statuses.map(([k, n]) => ({ label: statusLabel(k), value: n, color: "var(--chart-5)" }))} />}</CardBody>
              </Card>
              <Card>
                <CardHeader title="Places mentioned most" description="From the location people typed." />
                <CardBody>{d.topLocations.length === 0 ? <p className="text-sm text-ink-3">No locations given yet.</p> : <BarList items={d.topLocations.map((l) => ({ label: title(l.location), value: l.count, color: "var(--chart-2)" }))} />}</CardBody>
              </Card>
            </div>

            <Card>
              <CardHeader
                title="Recurring issues"
                description={`${d.clusters.unclusteredGrievances} analysed grievance${d.clusters.unclusteredGrievances === 1 ? " isn’t" : "s aren’t"} part of any issue yet.`}
                actions={
                  <Link href={issuesBase} className="text-sm font-medium text-brand-text hover:underline">
                    Open all issues
                  </Link>
                }
              />
              {d.clusters.top.length === 0 ? (
                <CardBody>
                  <p className="text-sm text-ink-3">No recurring issues found yet. Run clustering from the Recurring issues tab once there are enough grievances.</p>
                </CardBody>
              ) : (
                <ul className="divide-y divide-line">
                  {d.clusters.top.map((c) => (
                    <li key={c.id} className="flex flex-wrap items-center justify-between gap-3 px-5 py-3">
                      <div className="min-w-0">
                        <Link href={`${issuesBase}/${c.id}`} className="font-medium text-ink hover:underline">
                          {c.title}
                        </Link>
                        <div className="mt-0.5 text-[13px] text-ink-3">{c.category ? CATEGORY_LABEL[c.category] : "Uncategorised"}</div>
                      </div>
                      <div className="flex items-center gap-3 text-sm">
                        <StatusBadge status={c.status} label={CLUSTER_STATUS_LABEL[c.status]} />
                        <span className="tabular-nums text-ink-2">{c.memberCount} complaints</span>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </Card>
          </div>
        );
      }}
    </Async>
  );
}
