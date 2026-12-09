"use client";

import { Alert, Badge, BarList, Button, Card, CardBody, CardHeader, EmptyState, Input, PageHeader, Stat, useToast } from "@acadia/ui";
import { ArrowLeft, Check, Download, FileText, X } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { Async, CardSkeleton } from "@/components/common";
import { useAssessmentMutation, useAttemptResultQuery } from "@/hooks/queries";
import { api } from "@/lib/api";
import { fmtDateTime, fmtPct, humanize } from "@/lib/format";
import { BLOOM_LABEL, DifficultyBadge, isFreeText, QUESTION_TYPE_LABEL, useAssessmentsBase, type AttemptSummary, type StaffQuestion, type StudentQuestion } from "../../../../_components/shared";

interface ResultQuestion extends StudentQuestion, Partial<Pick<StaffQuestion, "correctIndex" | "explanation" | "modelAnswer">> {
  selectedIndex: number | null;
  answerText: string | null;
  marks: number;
  isCorrect: boolean;
  scoring?: string;
}

interface Recommendation {
  type: "revise_notes" | "practice_pyq" | "review_section";
  title: string;
  reason: string;
  documentId?: string;
  documentTitle?: string;
  page?: number;
  section?: string;
}

interface Report {
  overallPercent: number;
  topics: { nodeId: string; title: string; correct: number; total: number; score: number }[];
  weak: string[];
  strong: string[];
  recommendations: Recommendation[];
  progress: { nodeId: string; title: string; previous: number; current: number; delta: number }[];
}

export interface Result {
  attempt: AttemptSummary;
  assessment: { id: string; title: string; kind: string; subjectId: string; practice: boolean; answersShown: boolean };
  student?: { id: string; name: string; rollNumber: string | null };
  questions: ResultQuestion[];
  report: Report | null;
}

const scoreColor = (n: number) => (n < 50 ? "var(--danger)" : n < 70 ? "var(--chart-3)" : "var(--chart-1)");
const REC_LABEL: Record<Recommendation["type"], string> = { revise_notes: "Revise notes", review_section: "Re-read this section", practice_pyq: "Practise past questions" };

/** Score, topic breakdown and answer-by-answer review. Faculty see the same page for a student's attempt, with marks they can adjust. */
export function ResultView({ attemptId, assessmentId }: { attemptId: string; assessmentId: string }) {
  const base = useAssessmentsBase();
  const result = useAttemptResultQuery<Result>(attemptId);
  const back = (
    <Link href={`${base}/${assessmentId}`} className="inline-flex items-center gap-1.5 text-sm text-ink-2 hover:text-ink">
      <ArrowLeft size={14} aria-hidden /> Back to assessment
    </Link>
  );

  return (
    <Async state={result} skeleton={<CardSkeleton rows={5} />}>
      {(r) => (
        <>
          <PageHeader
            back={back}
            title={r.student ? `${r.student.name}: ${r.assessment.title}` : r.assessment.title}
            description={`${r.attempt.status === "expired" ? "Timed out" : "Submitted"} ${fmtDateTime(r.attempt.submittedAt)}${r.student?.rollNumber ? ` · ${r.student.rollNumber}` : ""}`}
          />
          {r.attempt.status === "expired" ? (
            <Alert tone="warn" title="The time limit ended this attempt" className="mb-4">
              Answers that had been saved by then were graded. Anything not saved scored zero.
            </Alert>
          ) : null}

          <section aria-label="Score" className="mb-5 grid gap-3 sm:grid-cols-3">
            <Stat label="Score" value={fmtPct(r.attempt.percent, 0)} tone={(r.attempt.percent ?? 0) < 50 ? "danger" : (r.attempt.percent ?? 0) < 70 ? "warn" : "ok"} />
            <Stat label="Marks" value={`${fmtMarks(r.attempt.score)} / ${fmtMarks(r.attempt.maxScore)}`} />
            <Stat label="Questions right" value={`${r.questions.filter((q) => q.isCorrect).length} of ${r.questions.length}`} />
          </section>

          {r.report ? <ReportPanel report={r.report} isStaff={!!r.student} /> : <ReportMissing />}

          <h2 className="mb-3 mt-8 text-lg font-semibold text-ink">Your answers</h2>
          {!r.assessment.answersShown ? (
            <Alert className="mb-3" title="Correct answers are hidden for this assessment">
              Your faculty chose not to show the key. You can still see which questions you got right.
            </Alert>
          ) : null}
          <ol className="space-y-3" aria-label="Answers">
            {r.questions.map((q) => (
              <li key={q.id}>
                <AnswerCard q={q} attemptId={attemptId} canGrade={!!r.student} onGraded={result.reload} />
              </li>
            ))}
          </ol>
        </>
      )}
    </Async>
  );
}

const fmtMarks = (n: number | null | undefined) => (n === null || n === undefined ? "—" : Number.isInteger(n) ? String(n) : n.toFixed(1));

function ReportMissing() {
  return (
    <Card>
      <EmptyState title="No topic report for this attempt">The questions weren’t linked to topics in the knowledge map, or the report is still being built. Your marks above are final.</EmptyState>
    </Card>
  );
}

function ReportPanel({ report, isStaff }: { report: Report; isStaff: boolean }) {
  const progress = report.progress.filter((p) => p.delta !== 0);
  // The report stores weak and strong topics by id; show their names.
  const names = new Map([...report.progress.map((p) => [p.nodeId, p.title] as const), ...report.topics.map((t) => [t.nodeId, t.title] as const)]);
  const nameOf = (v: string) => names.get(v) ?? (/^[a-f\d]{24}$/i.test(v) ? null : v);
  const weak = report.weak.map(nameOf).filter((x): x is string => !!x);
  const strong = report.strong.map(nameOf).filter((x): x is string => !!x);
  return (
    <div className="space-y-5">
      <div className="grid gap-5 lg:grid-cols-2">
        <Card>
          <CardHeader title="Topic by topic" description="Share of questions you got right on each topic." />
          <CardBody>
            {report.topics.length === 0 ? (
              <p className="text-sm text-ink-3">No topics were tagged on these questions.</p>
            ) : (
              <BarList max={100} items={[...report.topics].sort((a, b) => a.score - b.score).map((t) => ({ label: t.title, value: t.score, display: fmtPct(t.score), color: scoreColor(t.score), note: `${t.correct} of ${t.total} correct` }))} />
            )}
          </CardBody>
        </Card>
        <Card>
          <CardHeader title="Where you stand" />
          <CardBody className="space-y-4">
            <div>
              <h3 className="text-[13px] font-medium text-ink-3">Needs work</h3>
              {weak.length === 0 ? <p className="mt-1 text-sm text-ink-2">No weak topics on this attempt.</p> : <TopicChips items={weak} tone="danger" />}
            </div>
            <div>
              <h3 className="text-[13px] font-medium text-ink-3">Going well</h3>
              {strong.length === 0 ? <p className="mt-1 text-sm text-ink-2">No standout strengths yet.</p> : <TopicChips items={strong} tone="ok" />}
            </div>
            {progress.length > 0 ? (
              <div>
                <h3 className="text-[13px] font-medium text-ink-3">Compared with your last attempt on the same topic</h3>
                <ul className="mt-1.5 space-y-1 text-sm text-ink-2">
                  {progress.map((p) => (
                    <li key={p.nodeId}>
                      {p.title}: {fmtPct(p.previous)} → {fmtPct(p.current)}{" "}
                      <span className={p.delta > 0 ? "text-ok-text" : "text-danger-text"}>({p.delta > 0 ? "up" : "down"} {Math.abs(Math.round(p.delta))} points)</span>
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}
          </CardBody>
        </Card>
      </div>

      {report.recommendations.length > 0 ? (
        <Card>
          <CardHeader title={isStaff ? "What the student was pointed to" : "What to revise next"} description="Taken from the documents your institution uploaded for this subject." />
          <ul className="divide-y divide-line">
            {report.recommendations.map((rec, i) => (
              <li key={i} className="flex flex-col gap-2 px-5 py-3.5 sm:flex-row sm:items-start sm:justify-between">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge tone="brand">{REC_LABEL[rec.type] ?? humanize(rec.type)}</Badge>
                    <span className="text-sm font-medium text-ink">{rec.title}</span>
                  </div>
                  <p className="mt-1 text-sm text-ink-2">{rec.reason}</p>
                  {rec.documentTitle ? (
                    <p className="mt-1 inline-flex items-center gap-1.5 text-[13px] text-ink-3">
                      <FileText size={13} aria-hidden /> {rec.documentTitle}
                      {rec.section ? `, ${rec.section}` : ""}
                      {rec.page ? `, page ${rec.page}` : ""}
                    </p>
                  ) : null}
                </div>
                {rec.documentId ? (
                  <a href={`/api/v1/documents/${rec.documentId}/download`} className="inline-flex shrink-0 items-center gap-1.5 text-sm font-medium text-brand-text hover:underline">
                    <Download size={13} aria-hidden /> Download document
                    <span className="sr-only">: {rec.documentTitle}</span>
                  </a>
                ) : null}
              </li>
            ))}
          </ul>
        </Card>
      ) : null}
    </div>
  );
}

function TopicChips({ items, tone }: { items: string[]; tone: "ok" | "danger" }) {
  return (
    <ul className="mt-1.5 flex flex-wrap gap-1.5">
      {items.map((t) => (
        <li key={t}>
          <Badge tone={tone}>{t}</Badge>
        </li>
      ))}
    </ul>
  );
}

function AnswerCard({ q, attemptId, canGrade, onGraded }: { q: ResultQuestion; attemptId: string; canGrade: boolean; onGraded: () => void }) {
  const toast = useToast();
  const text = isFreeText(q.type);
  const shown = q.correctIndex !== undefined || q.modelAnswer !== undefined;
  const [marks, setMarks] = useState(String(Math.round(q.marks * 100) / 100));
  const grade = useAssessmentMutation(async () => {
    const n = Number(marks);
    const r = await api.put(`/attempts/${attemptId}/responses/${q.id}/grade`, { marks: n });
    toast.success(`Question ${q.order} re-scored`, "The attempt total and topic report were updated.");
    onGraded();
    return r;
  });

  return (
    <Card className="p-4">
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-sm font-semibold text-ink">Question {q.order}</span>
        <Badge>{QUESTION_TYPE_LABEL[q.type]}</Badge>
        <Badge tone="sea">{BLOOM_LABEL[q.bloomLevel]}</Badge>
        <DifficultyBadge value={q.difficulty} />
        {text ? <Badge tone={q.isCorrect ? "ok" : q.marks > 0 ? "warn" : "danger"}>{q.marks > 0 && !q.isCorrect ? "Partly covered" : q.isCorrect ? "Covered" : "Missed"} · {fmtPct(q.marks * 100)}</Badge> : q.isCorrect ? <Badge tone="ok"><Check size={12} aria-hidden /> Correct</Badge> : <Badge tone="danger"><X size={12} aria-hidden /> {q.selectedIndex === null ? "Not answered" : "Incorrect"}</Badge>}
      </div>
      <p className="mt-3 whitespace-pre-wrap text-[15px] leading-relaxed text-ink">{q.prompt}</p>

      {q.type === "mcq" ? (
        <ul className="mt-3 space-y-1.5">
          {q.options.map((o, i) => {
            const mine = q.selectedIndex === i;
            const right = shown && q.correctIndex === i;
            return (
              <li key={i} className={`flex items-start gap-2 rounded-md border px-3 py-2 text-sm ${right ? "border-ok bg-ok-soft text-ok-text" : mine ? "border-danger bg-danger-soft text-danger-text" : "border-line text-ink-2"}`}>
                <span className="font-medium">{String.fromCharCode(65 + i)}.</span>
                <span className="min-w-0 flex-1">{o}</span>
                {mine ? <span className="text-xs font-medium">Your answer</span> : null}
                {right ? <span className="text-xs font-medium">{mine ? "" : "Correct answer"}</span> : null}
              </li>
            );
          })}
        </ul>
      ) : (
        <div className="mt-3 space-y-3 text-sm">
          <div className="rounded-md border border-line bg-surface-2 p-3">
            <div className="text-[13px] font-medium text-ink-3">Your answer</div>
            <p className="mt-1 whitespace-pre-wrap text-ink">{q.answerText?.trim() ? q.answerText : <span className="text-ink-3">No answer given.</span>}</p>
          </div>
          {q.modelAnswer ? (
            <div className="rounded-md border border-ok/40 bg-ok-soft p-3 text-ok-text">
              <div className="text-[13px] font-medium">Model answer</div>
              <p className="mt-1 whitespace-pre-wrap">{q.modelAnswer}</p>
            </div>
          ) : null}
          {q.scoring ? <p className="text-[13px] text-ink-3">Scored by {q.scoring}.</p> : null}
        </div>
      )}
      {q.explanation ? (
        <p className="mt-3 text-sm text-ink-2">
          <span className="font-medium text-ink">Why: </span>
          {q.explanation}
        </p>
      ) : null}

      {canGrade && text ? (
        <form
          className="mt-4 flex flex-wrap items-end gap-3 border-t border-line pt-3"
          onSubmit={(e) => {
            e.preventDefault();
            void grade.run();
          }}
        >
          <Input label="Marks for this answer (0 to 1)" type="number" min={0} max={1} step={0.05} value={marks} onChange={(e) => setMarks(e.target.value)} containerClassName="w-56" error={grade.error?.fieldErrors.marks} />
          <Button type="submit" variant="secondary" loading={grade.busy}>
            Save marks
          </Button>
          {grade.error && !grade.error.fieldErrors.marks ? <p className="text-sm text-danger-text">{grade.error.message}</p> : null}
        </form>
      ) : null}
    </Card>
  );
}
