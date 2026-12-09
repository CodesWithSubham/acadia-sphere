"use client";

import { Badge, BarList, Card, CardBody, CardHeader, EmptyState, LineChart, Stat } from "@acadia/ui";
import Link from "next/link";
import { useAssessmentsBase } from "@/app/[role]/assessments/_components/shared";
import { fmtDate, fmtPct, timeAgo } from "@/lib/format";

export interface MasteryRow {
  nodeId: string;
  title: string;
  subjectId: string;
  latest: number;
  previous: number | null;
  attempts: number;
  delta: number | null;
}
export interface ReportRow {
  id: string;
  attemptId: string;
  assessmentId: string;
  assessmentTitle: string;
  practice: boolean;
  subjectId: string;
  overallPercent: number;
  weak: string[];
  strong: string[];
  createdAt: string;
}
export interface DiagnosticsOverview {
  student?: { id: string; name: string; rollNumber: string | null };
  reports: ReportRow[];
  topicMastery: MasteryRow[];
}

const scoreColor = (n: number) => (n < 50 ? "var(--danger)" : n < 70 ? "var(--chart-3)" : "var(--chart-1)");

/** Where a student stands on each topic, how they're trending, and every quiz that fed the picture. Used for a student's own view and, with the same data, by faculty. */
export function MasteryPanel({ data, own }: { data: DiagnosticsOverview; own: boolean }) {
  const base = useAssessmentsBase();
  const { reports, topicMastery } = data;
  if (reports.length === 0 && topicMastery.length === 0)
    return (
      <Card>
        <EmptyState title={own ? "No quiz results yet" : "No quiz results for this student yet"}>
          {own ? "Take a quiz or build a practice quiz and your strengths and weak spots will show up here, topic by topic." : "Results appear after the student submits a published assessment in a subject you teach."}
        </EmptyState>
      </Card>
    );

  const chrono = [...reports].sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime());
  const average = reports.length ? reports.reduce((s, r) => s + r.overallPercent, 0) / reports.length : null;
  const weakCount = topicMastery.filter((t) => t.latest < 50).length;
  const sorted = [...topicMastery].sort((a, b) => a.latest - b.latest);

  return (
    <div className="space-y-5">
      <section aria-label="Summary" className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Stat label="Quizzes taken" value={reports.length} />
        <Stat label="Average score" value={fmtPct(average)} />
        <Stat label="Topics tracked" value={topicMastery.length} />
        <Stat label="Topics under 50%" value={weakCount} tone={weakCount > 0 ? "warn" : "ok"} hint={weakCount > 0 ? "Worth another look" : "None right now"} />
      </section>

      <div className="grid gap-5 lg:grid-cols-[3fr_2fr]">
        <Card>
          <CardHeader title="Topic mastery" description="Score on the most recent quiz that covered each topic, weakest first." />
          <CardBody>
            {sorted.length === 0 ? (
              <p className="text-sm text-ink-3">Quiz questions weren’t linked to topics, so there’s no topic breakdown.</p>
            ) : (
              <BarList
                max={100}
                items={sorted.map((t) => ({
                  label: t.title,
                  value: t.latest,
                  display: fmtPct(t.latest),
                  color: scoreColor(t.latest),
                  note: `${t.attempts} quiz${t.attempts === 1 ? "" : "zes"}${t.delta !== null && t.delta !== 0 ? `, ${t.delta > 0 ? "up" : "down"} ${Math.abs(Math.round(t.delta))} points since the one before` : ""}`,
                }))}
              />
            )}
          </CardBody>
        </Card>

        <Card>
          <CardHeader title="Scores over time" description="Overall score on each quiz, oldest to newest." />
          <CardBody>
            {chrono.length < 2 ? (
              <p className="text-sm text-ink-3">A trend needs at least two quizzes.</p>
            ) : (
              <LineChart label="Overall quiz score over time" yMin={0} yMax={100} format={(n) => `${Math.round(n)}%`} series={[{ name: "Score", points: chrono.map((r) => ({ x: fmtDate(r.createdAt), y: r.overallPercent })) }]} thresholds={[{ value: 50, label: "50%" }]} />
            )}
          </CardBody>
        </Card>
      </div>

      <Card>
        <CardHeader title="Quiz history" description={own ? "Open any quiz to see your answers and what to revise." : "Open one to see the student’s answers."} />
        <ul className="divide-y divide-line">
          {reports.map((r) => (
            <li key={r.id} className="flex flex-col gap-2 px-5 py-3.5 sm:flex-row sm:items-center sm:justify-between">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <Link href={`${base}/${r.assessmentId}/attempts/${r.attemptId}`} className="text-sm font-medium text-ink hover:underline">
                    {r.assessmentTitle}
                  </Link>
                  {r.practice ? <Badge tone="brand">Practice</Badge> : null}
                  <span className="text-[13px] text-ink-3">{timeAgo(r.createdAt)}</span>
                </div>
                {r.weak.length > 0 ? (
                  <p className="mt-1 text-[13px] text-ink-2">
                    <span className="text-ink-3">Needs work: </span>
                    {r.weak.slice(0, 3).join(", ")}
                    {r.weak.length > 3 ? ` and ${r.weak.length - 3} more` : ""}
                  </p>
                ) : null}
              </div>
              <div className="text-lg font-semibold tabular-nums text-ink">{fmtPct(r.overallPercent)}</div>
            </li>
          ))}
        </ul>
      </Card>
    </div>
  );
}
