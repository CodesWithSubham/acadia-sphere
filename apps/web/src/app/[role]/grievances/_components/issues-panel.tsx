"use client";

import { CLUSTER_STATUSES } from "@acadia/types";
import { Alert, Badge, Button, Card, Checkbox, EmptyState, Input, Modal, Pagination, Select, useToast } from "@acadia/ui";
import { GitMerge, Play } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { Async, CardSkeleton, StatusBadge } from "@/components/common";
import { useClustersQuery, useGrievanceMutation } from "@/hooks/queries";
import { api } from "@/lib/api";
import { fmtDate } from "@/lib/format";
import { CATEGORY_LABEL, CLUSTER_STATUS_LABEL, snippet, useIssuesBase, type ClusterRow } from "./shared";

const PAGE_SIZE = 12;

/** Groups of similar complaints found by clustering. The AI only suggests them; an administrator decides what each one is. */
export function IssuesPanel() {
  const toast = useToast();
  const base = useIssuesBase();
  const [status, setStatus] = useState("");
  const [page, setPage] = useState(1);
  const [picked, setPicked] = useState<string[]>([]);
  const [merging, setMerging] = useState(false);
  const [mergeTitle, setMergeTitle] = useState("");

  const list = useClustersQuery<ClusterRow[]>({ page, pageSize: PAGE_SIZE, status });
  const run = useGrievanceMutation(async () => {
    const r = await api.post("/clusters/run");
    toast.success("Clustering started", "It runs in the background. Refresh this list in a minute.");
    return r;
  });
  const merge = useGrievanceMutation(async () => {
    const r = await api.post("/clusters/merge", { clusterIds: picked, ...(mergeTitle.trim() ? { title: mergeTitle.trim() } : {}) });
    toast.success("Issues merged", "The complaints now sit under one card.");
    setPicked([]);
    setMergeTitle("");
    setMerging(false);
    return r;
  });

  return (
    <>
      <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
        <div className="w-56">
          <Select
            label="Status"
            value={status}
            onChange={(e) => {
              setStatus(e.target.value);
              setPage(1);
              setPicked([]);
            }}
          >
            <option value="">Any status</option>
            {CLUSTER_STATUSES.map((s) => (
              <option key={s} value={s}>
                {CLUSTER_STATUS_LABEL[s]}
              </option>
            ))}
          </Select>
        </div>
        <div className="flex flex-wrap gap-2">
          {picked.length >= 2 ? (
            <Button variant="secondary" onClick={() => setMerging(true)}>
              <GitMerge size={16} aria-hidden /> Merge {picked.length} selected
            </Button>
          ) : null}
          <Button variant="secondary" loading={run.busy} onClick={() => void run.run()}>
            <Play size={16} aria-hidden /> Find recurring issues
          </Button>
        </div>
      </div>
      {run.error ? (
        <Alert tone="danger" title="Couldn’t start clustering" className="mb-4">
          {run.error.message}
        </Alert>
      ) : null}

      <Async state={list} skeleton={<CardSkeleton rows={4} />}>
        {(rows) =>
          rows.length === 0 ? (
            <Card>
              <EmptyState title={status ? "No issues with that status" : "No recurring issues yet"}>
                Similar complaints are grouped automatically once the AI has analysed enough of them. You can also run the grouping yourself with “Find recurring issues”.
              </EmptyState>
            </Card>
          ) : (
            <>
              <ul className="grid gap-4 md:grid-cols-2" aria-label="Recurring issues">
                {rows.map((c) => (
                  <li key={c.id}>
                    <Card className="flex h-full flex-col p-4">
                      <div className="flex items-start gap-3">
                        <Checkbox
                          label={<span className="sr-only">Select {c.title} for merging</span>}
                          checked={picked.includes(c.id)}
                          onChange={(e) => setPicked(e.target.checked ? [...picked, c.id] : picked.filter((x) => x !== c.id))}
                          className="mt-1"
                        />
                        <div className="min-w-0 flex-1">
                          <h3 className="text-[15px] font-semibold text-ink">
                            <Link href={`${base}/${c.id}`} className="hover:underline">
                              {c.title}
                            </Link>
                          </h3>
                          <div className="mt-1.5 flex flex-wrap items-center gap-2">
                            <StatusBadge status={c.status} label={CLUSTER_STATUS_LABEL[c.status]} />
                            {c.category ? <Badge>{CATEGORY_LABEL[c.category]}</Badge> : null}
                            <Badge tone="sea">{c.memberCount} complaint{c.memberCount === 1 ? "" : "s"}</Badge>
                            {c.priorityDistribution.high > 0 ? <Badge tone="danger">{c.priorityDistribution.high} high priority</Badge> : null}
                          </div>
                        </div>
                      </div>
                      {c.summary ? <p className="mt-3 text-sm text-ink-2">{snippet(c.summary, 220)}</p> : null}
                      <p className="mt-auto pt-3 text-[13px] text-ink-3">
                        {c.location ? `${c.location} · ` : ""}
                        {c.firstReportedAt ? `First reported ${fmtDate(c.firstReportedAt)}` : ""}
                        {c.latestReportedAt ? `, latest ${fmtDate(c.latestReportedAt)}` : ""}
                      </p>
                    </Card>
                  </li>
                ))}
              </ul>
              <div className="mt-4">
                <Pagination page={page} pageSize={PAGE_SIZE} total={list.meta?.total ?? rows.length} onPage={setPage} />
              </div>
            </>
          )
        }
      </Async>

      <Modal
        open={merging}
        onClose={() => setMerging(false)}
        title={`Merge ${picked.length} issues`}
        description="All their complaints move onto one card. The one you’ve already approved or started keeps its place; the others are retired."
        footer={
          <>
            <Button variant="ghost" onClick={() => setMerging(false)}>
              Cancel
            </Button>
            <Button type="submit" form="merge-form" loading={merge.busy}>
              Merge issues
            </Button>
          </>
        }
      >
        <form
          id="merge-form"
          className="space-y-3"
          onSubmit={(e) => {
            e.preventDefault();
            void merge.run();
          }}
        >
          {merge.error ? <Alert tone="danger">{merge.error.message}</Alert> : null}
          <Input label="New title" hint="Optional. Leave empty to keep the surviving card’s title." value={mergeTitle} onChange={(e) => setMergeTitle(e.target.value)} maxLength={160} />
        </form>
      </Modal>
    </>
  );
}
