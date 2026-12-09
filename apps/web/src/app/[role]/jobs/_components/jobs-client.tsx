"use client";

import { JOB_STATUSES, QUEUE_NAMES } from "@acadia/types";
import { Alert, Badge, BarList, Button, Card, CardBody, CardHeader, EmptyState, PageHeader, Pagination, Select, Stat, Table, TableWrap, Tabs, Td, Th, useToast } from "@acadia/ui";
import { RefreshCw } from "lucide-react";
import { useState } from "react";
import { Async, CardSkeleton, Require, StatusBadge } from "@/components/common";
import { useAdminAiTracesQuery, useAdminJobsQuery, useAdminMutation, useAdminSystemQuery } from "@/hooks/queries";
import { api } from "@/lib/api";
import { fmtDateTime, fmtNum, humanize, timeAgo } from "@/lib/format";

type Tab = "jobs" | "system" | "ai";
const PAGE_SIZE = 20;

const QUEUE_LABEL: Record<string, string> = {
  "document-ingestion": "Reading documents",
  "document-cleanup": "Removing documents",
  "assessment-generation": "Writing assessments",
  "grievance-analysis": "Triaging grievances",
  "grievance-clustering": "Finding recurring issues",
  "analytics-processing": "Analytics",
  "email-notifications": "Emails",
};
const queueLabel = (q: string) => QUEUE_LABEL[q] ?? humanize(q);
const dur = (ms: number | null) => (ms === null ? "—" : ms < 1000 ? `${ms} ms` : `${(ms / 1000).toFixed(1)} s`);

export function JobsPage() {
  const [tab, setTab] = useState<Tab>("jobs");
  return (
    <Require permission="jobs:monitor">
      <PageHeader title="AI jobs" description="What the background workers are doing, whether the services behind them are healthy, and how the AI features are behaving. Only metadata is recorded here; prompts and answers are never stored." />
      <Tabs
        label="Monitoring views"
        value={tab}
        onChange={setTab}
        tabs={[
          { value: "jobs", label: "Background jobs" },
          { value: "system", label: "System status" },
          { value: "ai", label: "AI activity" },
        ]}
      />
      <div className="mt-5">{tab === "jobs" ? <JobsTab /> : tab === "system" ? <SystemTab /> : <AiTab />}</div>
    </Require>
  );
}

// jobs
interface Job {
  id: string;
  queue: string;
  jobId: string;
  kind: string;
  ref: { type: string; id: string | null } | null;
  status: string;
  attempts: number;
  maxAttempts: number;
  error: string | null;
  startedAt: string | null;
  finishedAt: string | null;
  durationMs: number | null;
  createdAt: string;
}
interface JobsPayload {
  jobs: Job[];
  summary: Record<string, number>;
}

function JobsTab() {
  const toast = useToast();
  const [status, setStatus] = useState("");
  const [queue, setQueue] = useState("");
  const [page, setPage] = useState(1);
  const res = useAdminJobsQuery<JobsPayload>({ page, pageSize: PAGE_SIZE, status, queue }, (d) =>
    d && (d.summary.active > 0 || d.summary.queued > 0 || d.summary.retrying > 0) ? 4000 : 15000,
  );
  const retry = useAdminMutation<unknown, string>(async (id) => {
    const r = await api.post(`/admin/jobs/${id}/retry`);
    toast.success("Job queued again");
    return r;
  });

  return (
    <>
      <Async state={res} skeleton={<CardSkeleton rows={4} />}>
        {(d) => (
          <>
            <Card className="mb-4 grid grid-cols-2 gap-5 p-5 sm:grid-cols-5">
              {JOB_STATUSES.map((s) => (
                <Stat key={s} label={humanize(s)} value={fmtNum(d.summary[s] ?? 0)} tone={s === "failed" && (d.summary[s] ?? 0) > 0 ? "danger" : undefined} />
              ))}
            </Card>
            <Card className="mb-4 grid gap-3 p-4 sm:grid-cols-2">
              <Select
                label="Status"
                value={status}
                onChange={(e) => {
                  setStatus(e.target.value);
                  setPage(1);
                }}
              >
                <option value="">Any status</option>
                {JOB_STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {humanize(s)}
                  </option>
                ))}
              </Select>
              <Select
                label="Kind of work"
                value={queue}
                onChange={(e) => {
                  setQueue(e.target.value);
                  setPage(1);
                }}
              >
                <option value="">Everything</option>
                {Object.values(QUEUE_NAMES).map((q) => (
                  <option key={q} value={q}>
                    {queueLabel(q)}
                  </option>
                ))}
              </Select>
            </Card>
            {retry.error ? (
              <Alert tone="danger" title="Couldn’t retry that job" className="mb-4">
                {retry.error.message}
              </Alert>
            ) : null}
            {d.jobs.length === 0 ? (
              <Card>
                <EmptyState title="No jobs match">Jobs appear here as documents are read, assessments are written and grievances are triaged.</EmptyState>
              </Card>
            ) : (
              <Card>
                <TableWrap>
                  <Table>
                    <thead>
                      <tr>
                        <Th>Work</Th>
                        <Th>Status</Th>
                        <Th>Started</Th>
                        <Th className="text-right">Took</Th>
                        <Th className="text-right">Tries</Th>
                        <Th>
                          <span className="sr-only">Actions</span>
                        </Th>
                      </tr>
                    </thead>
                    <tbody>
                      {d.jobs.map((j) => (
                        <tr key={j.id}>
                          <Td>
                            <div className="font-medium text-ink">{queueLabel(j.queue)}</div>
                            <div className="text-xs text-ink-3">{humanize(j.kind)}{j.ref?.id ? ` · ${j.ref.type} ${j.ref.id.slice(-6)}` : ""}</div>
                            {j.error ? <div className="mt-1 max-w-md text-xs text-danger-text">{j.error}</div> : null}
                          </Td>
                          <Td>
                            <StatusBadge status={j.status} />
                          </Td>
                          <Td className="whitespace-nowrap text-ink-2">{j.startedAt ? timeAgo(j.startedAt) : "Waiting"}</Td>
                          <Td className="text-right tabular-nums">{dur(j.durationMs)}</Td>
                          <Td className="text-right tabular-nums">
                            {j.attempts}/{j.maxAttempts}
                          </Td>
                          <Td className="text-right">
                            {j.status === "failed" && (j.queue === QUEUE_NAMES.grievanceAnalysis || j.queue === QUEUE_NAMES.grievanceClustering) ? (
                              <Button size="sm" variant="secondary" loading={retry.busy} onClick={() => void retry.run(j.id)}>
                                <RefreshCw size={13} aria-hidden /> Retry
                              </Button>
                            ) : null}
                          </Td>
                        </tr>
                      ))}
                    </tbody>
                  </Table>
                </TableWrap>
              </Card>
            )}
          </>
        )}
      </Async>
      <div className="mt-4">
        <Pagination page={page} pageSize={PAGE_SIZE} total={res.meta?.total ?? 0} onPage={setPage} />
      </div>
    </>
  );
}

// system
interface SystemStatus {
  dependencies: Record<string, boolean>;
  ai: { reachable: boolean; chatModelInstalled: boolean; embeddingModelInstalled: boolean };
  queues: Record<string, { waiting: number; active: number; failed: number; delayed: number }> | null;
  time: string;
}
const DEP_LABEL: Record<string, string> = { mongo: "Database (MongoDB)", redis: "Queue and cache (Redis)", qdrant: "Vector search (Qdrant)", ai: "AI provider", mlService: "Analytics service (FastAPI)" };

function SystemTab() {
  const s = useAdminSystemQuery<SystemStatus>(15_000);
  return (
    <Async state={s} skeleton={<CardSkeleton rows={4} />}>
      {(d) => (
        <div className="space-y-5">
          <div className="grid gap-5 lg:grid-cols-2">
            <Card>
              <CardHeader title="Services" description={`Checked ${timeAgo(d.time)}. Shows reachable or not; no addresses or keys.`} />
              <ul className="divide-y divide-line">
                {Object.entries(d.dependencies).map(([k, up]) => (
                  <li key={k} className="flex items-center justify-between px-5 py-3 text-sm">
                    <span className="text-ink">{DEP_LABEL[k] ?? humanize(k)}</span>
                    <Badge tone={up ? "ok" : "danger"}>{up ? "Reachable" : "Down"}</Badge>
                  </li>
                ))}
              </ul>
            </Card>
            <Card>
              <CardHeader title="AI models" />
              <ul className="divide-y divide-line">
                <li className="flex items-center justify-between px-5 py-3 text-sm">
                  <span className="text-ink">Model server</span>
                  <Badge tone={d.ai.reachable ? "ok" : "danger"}>{d.ai.reachable ? "Reachable" : "Down"}</Badge>
                </li>
                <li className="flex items-center justify-between px-5 py-3 text-sm">
                  <span className="text-ink">Chat model installed</span>
                  <Badge tone={d.ai.chatModelInstalled ? "ok" : "danger"}>{d.ai.chatModelInstalled ? "Yes" : "No"}</Badge>
                </li>
                <li className="flex items-center justify-between px-5 py-3 text-sm">
                  <span className="text-ink">Embedding model installed</span>
                  <Badge tone={d.ai.embeddingModelInstalled ? "ok" : "danger"}>{d.ai.embeddingModelInstalled ? "Yes" : "No"}</Badge>
                </li>
              </ul>
            </Card>
          </div>
          <Card>
            <CardHeader title="Queues" description="Work waiting for the background worker." />
            {d.queues ? (
              <TableWrap>
                <Table>
                  <thead>
                    <tr>
                      <Th>Queue</Th>
                      <Th className="text-right">Waiting</Th>
                      <Th className="text-right">Running</Th>
                      <Th className="text-right">Scheduled</Th>
                      <Th className="text-right">Failed</Th>
                    </tr>
                  </thead>
                  <tbody>
                    {Object.entries(d.queues).map(([q, n]) => (
                      <tr key={q}>
                        <Td>{queueLabel(q)}</Td>
                        <Td className="text-right tabular-nums">{n.waiting}</Td>
                        <Td className="text-right tabular-nums">{n.active}</Td>
                        <Td className="text-right tabular-nums">{n.delayed}</Td>
                        <Td className={`text-right tabular-nums ${n.failed > 0 ? "font-medium text-danger-text" : ""}`}>{n.failed}</Td>
                      </tr>
                    ))}
                  </tbody>
                </Table>
              </TableWrap>
            ) : (
              <CardBody>
                <p className="text-sm text-danger-text">Queue depths couldn’t be read because Redis isn’t reachable.</p>
              </CardBody>
            )}
          </Card>
        </div>
      )}
    </Async>
  );
}

// ai
interface Trace {
  id: string;
  requestId: string;
  at: string;
  feature: string;
  role: string | null;
  model: string | null;
  promptVersion: string | null;
  status: string;
  citationStatus: string;
  retrievedDocuments: number;
  quarantinedChunks: number;
  cacheHit: boolean;
  durationMs: number | null;
  validationFailures: string[];
  error: string | null;
}
interface AiPayload {
  summary: { windowDays: number; total: number; sampled: number; byFeature: Record<string, number>; byStatus: Record<string, number>; cacheHitRate: number | null; latencyMs: { p50: number | null; p95: number | null } };
  traces: Trace[];
  note: string;
}
const TRACE_STATUS_TONE: Record<string, "ok" | "warn" | "danger" | "neutral"> = { ok: "ok", no_context: "neutral", unverified: "warn", blocked: "danger", error: "danger" };

function AiTab() {
  const [days, setDays] = useState("7");
  const [feature, setFeature] = useState("");
  const [status, setStatus] = useState("");
  const [page, setPage] = useState(1);
  const res = useAdminAiTracesQuery<AiPayload>({ days, feature, status, page, pageSize: PAGE_SIZE });
  const reset = (set: (v: string) => void) => (v: string) => {
    set(v);
    setPage(1);
  };
  return (
    <>
      <Card className="mb-4 grid gap-3 p-4 sm:grid-cols-3">
        <Select label="Period" value={days} onChange={(e) => reset(setDays)(e.target.value)}>
          <option value="1">Last 24 hours</option>
          <option value="7">Last 7 days</option>
          <option value="30">Last 30 days</option>
          <option value="90">Last 90 days</option>
        </Select>
        <Select label="Feature" value={feature} onChange={(e) => reset(setFeature)(e.target.value)}>
          <option value="">All features</option>
          {["copilot", "assessment", "grievance_classify", "grievance_cluster", "knowledge_map"].map((f) => (
            <option key={f} value={f}>
              {humanize(f)}
            </option>
          ))}
        </Select>
        <Select label="Outcome" value={status} onChange={(e) => reset(setStatus)(e.target.value)}>
          <option value="">Any outcome</option>
          {["ok", "no_context", "unverified", "blocked", "error"].map((s) => (
            <option key={s} value={s}>
              {humanize(s)}
            </option>
          ))}
        </Select>
      </Card>
      <Async state={res} skeleton={<CardSkeleton rows={4} />}>
        {(d) => (
          <div className="space-y-5">
            <Card className="grid grid-cols-2 gap-5 p-5 sm:grid-cols-4">
              <Stat label="AI calls" value={fmtNum(d.summary.total)} hint={`Last ${d.summary.windowDays} day${d.summary.windowDays === 1 ? "" : "s"}`} />
              <Stat label="Median response" value={d.summary.latencyMs.p50 === null ? "—" : dur(d.summary.latencyMs.p50)} />
              <Stat label="Slowest 5%" value={d.summary.latencyMs.p95 === null ? "—" : dur(d.summary.latencyMs.p95)} hint={d.summary.sampled < d.summary.total ? `From the latest ${fmtNum(d.summary.sampled)}` : undefined} />
              <Stat label="Served from cache" value={d.summary.cacheHitRate === null ? "—" : `${d.summary.cacheHitRate}%`} />
            </Card>
            <div className="grid gap-5 lg:grid-cols-2">
              <Card>
                <CardHeader title="By feature" />
                <CardBody>{Object.keys(d.summary.byFeature).length === 0 ? <p className="text-sm text-ink-3">No AI calls in this period.</p> : <BarList items={Object.entries(d.summary.byFeature).sort((a, b) => b[1] - a[1]).map(([k, n]) => ({ label: humanize(k), value: n }))} />}</CardBody>
              </Card>
              <Card>
                <CardHeader title="By outcome" description="“No context” means nothing in the documents answered the question, so the Copilot declined." />
                <CardBody>{Object.keys(d.summary.byStatus).length === 0 ? <p className="text-sm text-ink-3">Nothing yet.</p> : <BarList items={Object.entries(d.summary.byStatus).sort((a, b) => b[1] - a[1]).map(([k, n]) => ({ label: humanize(k), value: n, color: k === "ok" ? "var(--chart-1)" : k === "error" || k === "blocked" ? "var(--danger)" : "var(--chart-3)" }))} />}</CardBody>
              </Card>
            </div>
            <Card>
              <CardHeader title="Recent calls" description={d.note} />
              {d.traces.length === 0 ? (
                <CardBody>
                  <p className="text-sm text-ink-3">No calls match these filters.</p>
                </CardBody>
              ) : (
                <TableWrap>
                  <Table>
                    <thead>
                      <tr>
                        <Th>When</Th>
                        <Th>Feature</Th>
                        <Th>Outcome</Th>
                        <Th>Model</Th>
                        <Th className="text-right">Took</Th>
                        <Th className="text-right">Sources</Th>
                      </tr>
                    </thead>
                    <tbody>
                      {d.traces.map((t) => (
                        <tr key={t.id}>
                          <Td className="whitespace-nowrap text-ink-2" title={fmtDateTime(t.at)}>
                            {timeAgo(t.at)}
                          </Td>
                          <Td>{humanize(t.feature)}{t.role ? <span className="text-xs text-ink-3"> · {humanize(t.role)}</span> : null}</Td>
                          <Td>
                            <Badge tone={TRACE_STATUS_TONE[t.status] ?? "neutral"}>{humanize(t.status)}</Badge>
                            {t.cacheHit ? <Badge className="ml-1.5">Cached</Badge> : null}
                            {t.validationFailures.length > 0 ? <div className="mt-1 max-w-xs text-xs text-warn-text">{t.validationFailures.join(", ")}</div> : null}
                            {t.error ? <div className="mt-1 max-w-xs text-xs text-danger-text">{t.error}</div> : null}
                          </Td>
                          <Td className="text-ink-2">
                            {t.model ?? "—"}
                            {t.promptVersion ? <div className="text-xs text-ink-3">{t.promptVersion}</div> : null}
                          </Td>
                          <Td className="text-right tabular-nums">{dur(t.durationMs)}</Td>
                          <Td className="text-right tabular-nums">
                            {t.retrievedDocuments}
                            {t.quarantinedChunks > 0 ? <div className="text-xs text-warn-text">{t.quarantinedChunks} quarantined</div> : null}
                          </Td>
                        </tr>
                      ))}
                    </tbody>
                  </Table>
                </TableWrap>
              )}
            </Card>
          </div>
        )}
      </Async>
      <div className="mt-4">
        <Pagination page={page} pageSize={PAGE_SIZE} total={res.meta?.total ?? 0} onPage={setPage} />
      </div>
    </>
  );
}
