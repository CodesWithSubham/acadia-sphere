"use client";

import { Alert, Badge, Button, Card, CardBody, CardHeader, ConfirmDialog, EmptyState, Input, LineChart, PageHeader, Table, TableWrap, Tabs, Td, Th, useToast } from "@acadia/ui";
import { useEffect, useState } from "react";
import { Async, CardSkeleton, Require, StatusBadge } from "@/components/common";
import {
  useSubjectsQuery,
  useTwinAttendanceQuery,
  useTwinMutation,
  useTwinOverviewQuery,
  useTwinRisksQuery,
  useTwinScenariosQuery,
  type ApiQueryState,
} from "@/hooks/queries";
import { api } from "@/lib/api";
import { fmtDate, fmtNum, fmtPct } from "@/lib/format";

type Tab = "overview" | "simulate" | "attendance" | "scenarios";

interface Risk {
  kind: string;
  level: string;
  title: string;
  explanation: string;
  recommendation: string;
  subject?: string;
  source: string;
}
interface Overview {
  term: { academicSession: string; semesterNumber: number } | null;
  academics: { cgpa: number | null; backlogs: number; creditsEarned: number; semesters: { semester: number; credits: number; sgpa: number }[] };
  forecast: { available: boolean; reason?: string; predictedSgpa?: number; lower?: number; upper?: number; nextSemester?: number; caveat?: string; method?: string };
}
interface RiskReport {
  overall: string;
  flags: Risk[];
  basis: string;
}
interface SubjectRow {
  id: string;
  name: string;
  code: string;
  credits: number;
}
interface SimRow {
  key: number;
  subjectId?: string | undefined;
  name: string;
  credits: string;
  percent: string;
}
interface SimResult {
  name: string;
  courses: { name: string; credits: number; letter: string; points: number; failed: boolean }[];
  projectedSgpa: number | null;
  projectedCgpa: number | null;
  currentCgpa: number | null;
  cgpaChange: number | null;
  totalCredits: number;
  failedCourses: string[];
}
interface SimResponse {
  currentCgpa: number | null;
  simulatedSemester: number | null;
  scenarios: SimResult[];
  assumptions: string[];
}
interface SavedScenario {
  id: string;
  name: string;
  semesterNumber: number | null;
  subjects: { subjectId?: string; name: string; credits: number; expectedPercent?: number }[];
  projectedSgpa: number | null;
  projectedCgpa: number | null;
  updatedAt: string;
}
interface AttendanceSubject {
  subjectId: string;
  subjectName: string;
  attended: number;
  total: number;
  percent: number | null;
  status: string;
  classesNeededToRecover: number | null;
  missableNext: number | null;
  advice: string;
}
interface AttendanceResponse {
  term: { academicSession: string; semesterNumber: number } | null;
  report: { thresholdPercent: number; overall: { attended: number; total: number; percent: number | null; status: string } | null; subjects: AttendanceSubject[]; assumptions: string[] };
}

const attendanceTone = (s: string) => (s === "shortage" ? "danger" : s === "watch" ? "warn" : "ok");

export function TwinPage() {
  const [tab, setTab] = useState<Tab>("overview");
  const [loaded, setLoaded] = useState<{ name: string; subjects: SavedScenario["subjects"] } | null>(null);
  const scenarios = useTwinScenariosQuery<SavedScenario[]>();

  return (
    <Require permission="twin:use">
      <PageHeader title="Semester Digital Twin" description="Try grades, check attendance and see your risks. Every figure is a formula over your recorded data; the trend line is the only statistical estimate, and it says how uncertain it is." />
      <Tabs
        label="Digital Twin sections"
        value={tab}
        onChange={setTab}
        tabs={[
          { value: "overview", label: "Overview" },
          { value: "simulate", label: "CGPA simulator" },
          { value: "attendance", label: "Attendance advisor" },
          { value: "scenarios", label: "Saved scenarios", ...(scenarios.data ? { count: scenarios.data.length } : {}) },
        ]}
      />
      <div className="mt-6">
        {tab === "overview" ? <OverviewTab /> : null}
        {tab === "simulate" ? <SimulatorTab key={loaded?.name ?? "new"} preset={loaded} onSaved={scenarios.reload} /> : null}
        {tab === "attendance" ? <AttendanceTab /> : null}
        {tab === "scenarios" ? (
          <ScenariosTab
            state={scenarios}
            onLoad={(s) => {
              setLoaded({ name: s.name, subjects: s.subjects });
              setTab("simulate");
            }}
          />
        ) : null}
      </div>
    </Require>
  );
}

// overview
function OverviewTab() {
  const overview = useTwinOverviewQuery<Overview>();
  const risks = useTwinRisksQuery<RiskReport>();
  return (
    <div className="grid gap-5 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)]">
      <Card>
        <CardHeader title="Semester results and trend" description="SGPA per completed semester." />
        <CardBody>
          <Async state={overview} skeleton={<div className="h-56" />}>
            {(o) => {
              if (o.academics.semesters.length === 0) return <EmptyState title="No results recorded yet">Your institution enters results after each semester. They appear here once they do.</EmptyState>;
              const f = o.forecast.available && o.forecast.predictedSgpa !== undefined ? o.forecast : null;
              const last = o.academics.semesters[o.academics.semesters.length - 1]!;
              const xs = [...o.academics.semesters.map((s) => `Sem ${s.semester}`), ...(f ? [`Sem ${f.nextSemester}`] : [])];
              const actual = [...o.academics.semesters.map((s) => s.sgpa), ...(f ? [null] : [])];
              const forecast = f ? [...o.academics.semesters.slice(0, -1).map(() => null), last.sgpa, f.predictedSgpa!] : [];
              return (
                <>
                  <LineChart
                    label="SGPA by semester with a trend-based estimate for the next one"
                    yMin={0}
                    yMax={10}
                    format={(n) => n.toFixed(1)}
                    series={[
                      { name: "SGPA", points: xs.map((x, i) => ({ x, y: actual[i] ?? null })) },
                      ...(f ? [{ name: "Trend estimate", color: "var(--chart-3)", points: xs.map((x, i) => ({ x, y: (forecast[i] as number | null) ?? null })) }] : []),
                    ]}
                  />
                  <p className="mt-3 text-sm text-ink-2">
                    {f ? (
                      <>
                        Straight-line trend suggests about <strong className="tabular-nums text-ink">{fmtNum(f.predictedSgpa, 2)}</strong> next semester, within <span className="tabular-nums">{fmtNum(f.lower, 2)}–{fmtNum(f.upper, 2)}</span>. {o.forecast.caveat}
                      </>
                    ) : (
                      (o.forecast.reason ?? "No trend is available.")
                    )}
                  </p>
                </>
              );
            }}
          </Async>
        </CardBody>
      </Card>

      <Card>
        <CardHeader title="Risk flags" description="Warnings from transparent rules, each with the reason." />
        <Async state={risks} skeleton={<CardSkeleton />}>
          {(r) =>
            r.flags.length === 0 ? (
              <EmptyState title="Nothing is flagged">Attendance, results and assessment scores are all inside the usual limits.</EmptyState>
            ) : (
              <ul className="divide-y divide-line">
                {r.flags.map((f, i) => (
                  <li key={i} className="px-5 py-4">
                    <div className="flex flex-wrap items-center gap-2">
                      <StatusBadge status={f.level} label={f.level[0]!.toUpperCase() + f.level.slice(1)} />
                      <p className="text-sm font-medium">{f.title}</p>
                    </div>
                    <p className="mt-1.5 text-[13px] text-ink-2">{f.explanation}</p>
                    <p className="mt-1 text-[13px] text-ink">
                      <span className="font-medium">What to do: </span>
                      {f.recommendation}
                    </p>
                  </li>
                ))}
                <li className="px-5 py-3 text-xs text-ink-3">{r.basis}</li>
              </ul>
            )
          }
        </Async>
      </Card>
    </div>
  );
}

// simulator
let rowKey = 0;
const blankRow = (): SimRow => ({ key: ++rowKey, name: "", credits: "3", percent: "70" });

function SimulatorTab({ preset, onSaved }: { preset: { name: string; subjects: SavedScenario["subjects"] } | null; onSaved: () => void }) {
  const toast = useToast();
  const subjects = useSubjectsQuery<SubjectRow[]>();
  const [name, setName] = useState(preset?.name ?? "My plan");
  const [rows, setRows] = useState<SimRow[] | null>(
    preset ? preset.subjects.map((s) => ({ key: ++rowKey, subjectId: s.subjectId, name: s.name, credits: String(s.credits), percent: String(s.expectedPercent ?? 70) })) : null,
  );
  const [result, setResult] = useState<SimResponse | null>(null);
  const [target, setTarget] = useState("8.0");

  // Start from the student's own current subjects once they have loaded (unless a saved scenario was opened).
  const current = rows ?? (subjects.data?.map((s, i) => ({ key: i + 1, subjectId: s.id, name: s.name, credits: String(s.credits), percent: "70" })) ?? []);
  const setRow = (key: number, patch: Partial<SimRow>) => setRows(current.map((r) => (r.key === key ? { ...r, ...patch } : r)));

  const payload = () =>
    current.map((r) => ({ ...(r.subjectId ? { subjectId: r.subjectId } : {}), name: r.name.trim(), credits: Number(r.credits), expectedPercent: Number(r.percent) }));
  const invalid = current.length === 0 || current.some((r) => !r.name.trim() || r.credits === "" || r.percent === "" || Number.isNaN(Number(r.credits)) || Number.isNaN(Number(r.percent)) || Number(r.percent) < 0 || Number(r.percent) > 100 || Number(r.credits) < 0 || Number(r.credits) > 12);

  const run = useTwinMutation(async () => {
    const r = await api.post<SimResponse>("/twin/simulate", { scenarios: [{ name: name.trim() || "My plan", subjects: payload() }] });
    setResult(r.data);
    return r;
  });
  const save = useTwinMutation(async () => {
    const r = await api.post("/twin/scenarios", { name: name.trim() || "My plan", subjects: payload() });
    toast.success("Scenario saved");
    onSaved();
    return r;
  });
  type TargetPlan = { requiredSgpa: number | null; feasible: boolean; maxAchievableCgpa: number | null; message: string; currentCgpa: number | null };
  const plan = useTwinMutation<TargetPlan>(() =>
    api.post<TargetPlan>("/twin/target", {
      targetCgpa: Number(target),
      upcomingCredits: current.reduce((s, r) => s + (Number(r.credits) || 0), 0) || 1,
    }),
  );
  const [planResult, setPlanResult] = useState<TargetPlan | undefined>(undefined);

  return (
    <div className="grid gap-5 lg:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]">
      <Card>
        <CardHeader title="Expected marks this semester" description="Enter the percentage you expect in each subject. Letter grades and points come from your institution’s grade scale." />
        <CardBody className="space-y-4">
          {subjects.loading && rows === null ? <CardSkeleton /> : null}
          <Input label="Scenario name" value={name} maxLength={60} onChange={(e) => setName(e.target.value)} containerClassName="max-w-xs" />
          <TableWrap>
            <Table>
              <thead>
                <tr>
                  <Th>Subject</Th>
                  <Th className="w-24">Credits</Th>
                  <Th className="w-32">Expected %</Th>
                  <Th className="w-12">
                    <span className="sr-only">Remove</span>
                  </Th>
                </tr>
              </thead>
              <tbody>
                {current.map((r) => (
                  <tr key={r.key}>
                    <Td>
                      <Input label="Subject name" hideLabel value={r.name} maxLength={150} onChange={(e) => setRow(r.key, { name: e.target.value })} disabled={!!r.subjectId} />
                    </Td>
                    <Td>
                      <Input label={`Credits for ${r.name || "subject"}`} hideLabel type="number" min={0} max={12} step="0.5" value={r.credits} onChange={(e) => setRow(r.key, { credits: e.target.value })} disabled={!!r.subjectId} />
                    </Td>
                    <Td>
                      <Input label={`Expected percent in ${r.name || "subject"}`} hideLabel type="number" min={0} max={100} value={r.percent} onChange={(e) => setRow(r.key, { percent: e.target.value })} />
                    </Td>
                    <Td>
                      {!r.subjectId ? (
                        <Button size="sm" variant="ghost" aria-label={`Remove ${r.name || "row"}`} onClick={() => setRows(current.filter((x) => x.key !== r.key))}>
                          ×
                        </Button>
                      ) : null}
                    </Td>
                  </tr>
                ))}
              </tbody>
            </Table>
          </TableWrap>
          <div className="flex flex-wrap items-center gap-2">
            <Button variant="secondary" size="sm" onClick={() => setRows([...current, blankRow()])} disabled={current.length >= 20}>
              Add a subject
            </Button>
            <span className="flex-1" />
            <Button variant="secondary" onClick={() => void save.run()} loading={save.busy} disabled={invalid}>
              Save scenario
            </Button>
            <Button onClick={() => void run.run()} loading={run.busy} disabled={invalid}>
              Calculate
            </Button>
          </div>
          {run.error ? <Alert tone="danger">{run.error.message}</Alert> : null}
          {save.error ? <Alert tone="danger">{save.error.message}</Alert> : null}
        </CardBody>
      </Card>

      <div className="space-y-5">
        <Card>
          <CardHeader title="Result" />
          <CardBody>
            {result?.scenarios[0] ? (
              <ResultView r={result.scenarios[0]} assumptions={result.assumptions} />
            ) : (
              <p className="text-sm text-ink-3">Press Calculate to see your projected SGPA and CGPA.</p>
            )}
          </CardBody>
        </Card>
        <Card>
          <CardHeader title="What do I need?" description="Work backwards from the CGPA you want." />
          <CardBody className="space-y-3">
            <Input label="Target CGPA" type="number" min={0} max={10} step="0.1" value={target} onChange={(e) => setTarget(e.target.value)} containerClassName="max-w-[10rem]" />
            <Button
              variant="secondary"
              loading={plan.busy}
              disabled={target === "" || Number.isNaN(Number(target))}
              onClick={async () => {
                const r = await plan.run();
                if (r) setPlanResult(r.data);
              }}
            >
              Work it out
            </Button>
            {plan.error ? <Alert tone="danger">{plan.error.message}</Alert> : null}
            {planResult ? (
              <Alert tone={planResult.feasible ? "ok" : "warn"} title={planResult.feasible ? "Within reach" : "Out of reach in one semester"}>
                {planResult.message}
                {planResult.maxAchievableCgpa != null ? ` The best you could reach is a CGPA of ${fmtNum(planResult.maxAchievableCgpa, 2)}.` : ""}
              </Alert>
            ) : null}
          </CardBody>
        </Card>
      </div>
    </div>
  );
}

function ResultView({ r, assumptions }: { r: SimResult; assumptions: string[] }) {
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-4">
        <div>
          <div className="text-[13px] text-ink-2">Projected SGPA</div>
          <div className="font-display text-[30px] font-semibold tabular-nums">{fmtNum(r.projectedSgpa, 2)}</div>
        </div>
        <div>
          <div className="text-[13px] text-ink-2">Projected CGPA</div>
          <div className="font-display text-[30px] font-semibold tabular-nums">{fmtNum(r.projectedCgpa, 2)}</div>
          {r.cgpaChange != null ? <div className={`text-xs tabular-nums ${r.cgpaChange < 0 ? "text-danger-text" : "text-ok-text"}`}>{r.cgpaChange >= 0 ? "+" : ""}{fmtNum(r.cgpaChange, 2)} from {fmtNum(r.currentCgpa, 2)}</div> : null}
        </div>
      </div>
      {r.failedCourses.length > 0 ? <Alert tone="danger">Below the pass mark in {r.failedCourses.join(", ")}. A failed subject becomes a backlog.</Alert> : null}
      <ul className="divide-y divide-line rounded-md border border-line text-sm">
        {r.courses.map((c) => (
          <li key={c.name} className="flex items-center justify-between gap-3 px-3 py-2">
            <span className="min-w-0 truncate">{c.name}</span>
            <span className="flex shrink-0 items-center gap-2 tabular-nums text-ink-2">
              {c.credits} cr
              <Badge tone={c.failed ? "danger" : "brand"}>{c.letter}</Badge>
            </span>
          </li>
        ))}
      </ul>
      <ul className="space-y-1 text-xs text-ink-3">
        {assumptions.map((a) => (
          <li key={a}>{a}</li>
        ))}
      </ul>
    </div>
  );
}

// attendance
function AttendanceTab() {
  const [remaining, setRemaining] = useState("");
  const [targetPct, setTargetPct] = useState("");
  const query = { remainingClasses: remaining === "" ? undefined : remaining, targetPercent: targetPct === "" ? undefined : targetPct };
  const att = useTwinAttendanceQuery<AttendanceResponse>(query);
  return (
    <div className="space-y-5">
      <Card>
        <CardBody className="flex flex-wrap items-end gap-4">
          <Input label="Classes still to come, per subject" hint="Optional. Leave empty for the worst case." type="number" min={0} max={500} value={remaining} onChange={(e) => setRemaining(e.target.value)} containerClassName="w-60" />
          <Input label="Target attendance %" hint="Defaults to your institution’s requirement." type="number" min={1} max={100} value={targetPct} onChange={(e) => setTargetPct(e.target.value)} containerClassName="w-60" />
        </CardBody>
      </Card>
      <Card>
        <CardHeader title="Attendance by subject" description={att.data?.term ? `Semester ${att.data.term.semesterNumber}, ${att.data.term.academicSession}` : undefined} />
        <Async state={att} skeleton={<CardSkeleton rows={5} />}>
          {(a) =>
            a.report.subjects.length === 0 ? (
              <EmptyState title="No attendance recorded yet">Faculty record attendance during the semester. It shows up here once they do.</EmptyState>
            ) : (
              <>
                <TableWrap>
                  <Table>
                    <thead>
                      <tr>
                        <Th>Subject</Th>
                        <Th>Attended</Th>
                        <Th>Percent</Th>
                        <Th>Status</Th>
                        <Th>Advice</Th>
                      </tr>
                    </thead>
                    <tbody>
                      {a.report.subjects.map((s) => (
                        <tr key={s.subjectId}>
                          <Td className="font-medium">{s.subjectName}</Td>
                          <Td className="tabular-nums">
                            {s.attended} / {s.total}
                          </Td>
                          <Td className="tabular-nums">{fmtPct(s.percent, 1)}</Td>
                          <Td>
                            <Badge tone={attendanceTone(s.status)}>{s.status === "shortage" ? "Shortage" : s.status === "watch" ? "Watch" : "Safe"}</Badge>
                          </Td>
                          <Td className="min-w-[16rem] text-[13px] text-ink-2">{s.advice}</Td>
                        </tr>
                      ))}
                    </tbody>
                  </Table>
                </TableWrap>
                <ul className="space-y-1 border-t border-line px-5 py-3 text-xs text-ink-3">
                  {a.report.assumptions.map((x) => (
                    <li key={x}>{x}</li>
                  ))}
                </ul>
              </>
            )
          }
        </Async>
      </Card>
    </div>
  );
}

// scenarios
function ScenariosTab({ state, onLoad }: { state: ApiQueryState<SavedScenario[]>; onLoad: (s: SavedScenario) => void }) {
  const toast = useToast();
  const [doomed, setDoomed] = useState<SavedScenario | null>(null);
  const del = useTwinMutation<unknown, string>(async (id) => {
    const r = await api.del(`/twin/scenarios/${id}`);
    toast.success("Scenario deleted");
    setDoomed(null);
    return r;
  });
  return (
    <Card>
      <CardHeader title="Saved scenarios" description="Projected figures are recalculated on the server when you save, never taken from your browser." />
      <Async state={state} skeleton={<CardSkeleton />}>
        {(list) =>
          list.length === 0 ? (
            <EmptyState title="No saved scenarios">Build one in the CGPA simulator and save it to compare plans later.</EmptyState>
          ) : (
            <TableWrap>
              <Table>
                <thead>
                  <tr>
                    <Th>Name</Th>
                    <Th>Subjects</Th>
                    <Th>Projected SGPA</Th>
                    <Th>Projected CGPA</Th>
                    <Th>Saved</Th>
                    <Th>
                      <span className="sr-only">Actions</span>
                    </Th>
                  </tr>
                </thead>
                <tbody>
                  {list.map((s) => (
                    <tr key={s.id}>
                      <Td className="font-medium">{s.name}</Td>
                      <Td className="tabular-nums">{s.subjects.length}</Td>
                      <Td className="tabular-nums">{fmtNum(s.projectedSgpa, 2)}</Td>
                      <Td className="tabular-nums">{fmtNum(s.projectedCgpa, 2)}</Td>
                      <Td>{fmtDate(s.updatedAt)}</Td>
                      <Td className="whitespace-nowrap text-right">
                        <Button size="sm" variant="secondary" onClick={() => onLoad(s)}>
                          Open in simulator
                        </Button>{" "}
                        <Button size="sm" variant="ghost" onClick={() => setDoomed(s)}>
                          Delete
                        </Button>
                      </Td>
                    </tr>
                  ))}
                </tbody>
              </Table>
            </TableWrap>
          )
        }
      </Async>
      <ConfirmDialog open={!!doomed} danger title="Delete this scenario?" confirmLabel="Delete scenario" busy={del.busy} onClose={() => setDoomed(null)} onConfirm={() => doomed && void del.run(doomed.id)}>
        “{doomed?.name}” will be removed. Your recorded results are not affected.
      </ConfirmDialog>
    </Card>
  );
}
