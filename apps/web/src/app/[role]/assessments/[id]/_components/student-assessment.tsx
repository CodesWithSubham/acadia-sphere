"use client";

import { Alert, Badge, Button, Card, CardBody, CardHeader, ConfirmDialog, PageHeader, Table, TableWrap, Td, Th, useToast } from "@acadia/ui";
import { ArrowLeft, Play, Trash2 } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Async, CardSkeleton, Detail, StatusBadge } from "@/components/common";
import { useSubjects } from "@/components/pickers";
import {
  useAssessmentDetailQuery,
  useAssessmentMutation,
  useStudentAssessmentAttemptsQuery,
} from "@/hooks/queries";
import { api } from "@/lib/api";
import { fmtDateTime, fmtPct } from "@/lib/format";
import { GeneratingPanel } from "./generating-panel";
import { DifficultyBadge, KIND_LABEL, QUESTION_TYPE_LABEL, useAssessmentsBase, type AssessmentRow, type AttemptSummary } from "../../_components/shared";

interface AttemptListRow extends AttemptSummary {
  assessmentTitle: string;
  practice: boolean;
}

/** A student's view of one assessment: what it is, start or resume, and every earlier attempt. */
export function StudentAssessmentPage({ id }: { id: string }) {
  const base = useAssessmentsBase();
  const router = useRouter();
  const toast = useToast();
  const subjects = useSubjects();
  const [deleting, setDeleting] = useState(false);
  const [now] = useState(() => Date.now());

  const a = useAssessmentDetailQuery<AssessmentRow>(id, true);
  const ready = a.data?.status === "published";
  const attempts = useStudentAssessmentAttemptsQuery<AttemptListRow[]>(id, ready);

  const start = useAssessmentMutation(async () => {
    const r = await api.post<{ attempt: AttemptSummary; resumed: boolean }>(`/assessments/${id}/attempts`);
    router.push(`${base}/${id}/attempts/${r.data.attempt.id}`);
    return r;
  });
  const remove = useAssessmentMutation(async () => {
    const r = await api.del(`/assessments/${id}`);
    toast.success("Practice quiz deleted");
    router.replace(base);
    return r;
  });

  const back = (
    <Link href={base} className="inline-flex items-center gap-1.5 text-sm text-ink-2 hover:text-ink">
      <ArrowLeft size={14} aria-hidden /> All assessments
    </Link>
  );

  return (
    <Async state={a} skeleton={<CardSkeleton rows={4} />}>
      {(row) => {
        const subject = subjects.data?.find((s) => s.id === row.subjectId);
        const open = attempts.data?.find((x) => x.status === "in_progress");
        const done = attempts.data?.filter((x) => x.status !== "in_progress") ?? [];
        const overdue = !!row.dueAt && new Date(row.dueAt).getTime() < now;
        return (
          <>
            <PageHeader
              back={back}
              title={row.title}
              description={
                <span className="flex flex-wrap items-center gap-x-2 gap-y-1.5">
                  <StatusBadge status={row.status} />
                  <span>{subject ? `${subject.code} · ${subject.name}` : "Subject"}</span>
                  {row.practice ? <Badge tone="brand">Practice</Badge> : <Badge>{KIND_LABEL[row.kind]}</Badge>}
                </span>
              }
              actions={
                row.practice && row.status !== "generating" ? (
                  <Button variant="ghost" onClick={() => setDeleting(true)}>
                    <Trash2 size={16} aria-hidden /> Delete
                  </Button>
                ) : undefined
              }
            />

            {row.status === "generating" || row.status === "failed" ? <GeneratingPanel a={row} onRetry={a.reload} /> : null}

            {row.status === "archived" ? (
              <Alert tone="warn" title="This assessment has been archived" className="mb-4">
                You can’t start it any more. Your earlier results are still in your history.
              </Alert>
            ) : null}

            {row.status === "published" ? (
              <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_20rem]">
                <Card>
                  <CardHeader title="Before you begin" />
                  <CardBody className="space-y-5">
                    <dl className="grid gap-4 sm:grid-cols-2">
                      <Detail label="Questions">{row.questionCount}</Detail>
                      <Detail label="Style">{QUESTION_TYPE_LABEL[row.questionType]}</Detail>
                      <Detail label="Time limit">{row.durationMinutes ? `${row.durationMinutes} minutes, starting when you press Start` : "No time limit"}</Detail>
                      <Detail label="Deadline">{row.dueAt ? fmtDateTime(row.dueAt) : "None"}</Detail>
                      <Detail label="Difficulty">
                        <DifficultyBadge value={row.difficulty} />
                      </Detail>
                      <Detail label="Answers after you submit">{row.showAnswersAfterSubmit || row.practice ? "Shown with explanations" : "Your score and weak topics only"}</Detail>
                    </dl>
                    <ul className="list-disc space-y-1.5 pl-5 text-sm text-ink-2">
                      <li>Your answers save automatically as you go, so you can close the page and come back.</li>
                      {row.durationMinutes ? <li>The timer keeps running while you’re away. When it ends your saved answers are submitted for you.</li> : null}
                      {row.questionType !== "mcq" ? <li>Written answers are scored by how many of the expected key points they cover. Your faculty can adjust the marks.</li> : null}
                    </ul>
                    {start.error ? <Alert tone="danger" title="Couldn’t start">{start.error.message}</Alert> : null}
                    {overdue && !open ? (
                      <Alert tone="warn" title="The deadline has passed">New attempts are closed.</Alert>
                    ) : (
                      <Button loading={start.busy} onClick={() => void start.run()}>
                        <Play size={16} aria-hidden /> {open ? "Resume your attempt" : done.length > 0 ? "Try again" : "Start"}
                      </Button>
                    )}
                  </CardBody>
                </Card>

                <Card>
                  <CardHeader title="Your attempts" />
                  <Async state={attempts} skeleton={<CardSkeleton rows={2} />}>
                    {() =>
                      done.length === 0 && !open ? (
                        <CardBody>
                          <p className="text-sm text-ink-3">You haven’t attempted this yet.</p>
                        </CardBody>
                      ) : (
                        <TableWrap>
                          <Table>
                            <thead>
                              <tr>
                                <Th>When</Th>
                                <Th className="text-right">Score</Th>
                                <Th>
                                  <span className="sr-only">Open</span>
                                </Th>
                              </tr>
                            </thead>
                            <tbody>
                              {open ? (
                                <tr>
                                  <Td>Started {fmtDateTime(open.startedAt)}</Td>
                                  <Td className="text-right">
                                    <Badge tone="sea">In progress</Badge>
                                  </Td>
                                  <Td className="text-right">
                                    <Link href={`${base}/${id}/attempts/${open.id}`} className="text-sm font-medium text-brand-text hover:underline">
                                      Resume
                                    </Link>
                                  </Td>
                                </tr>
                              ) : null}
                              {done.map((x) => (
                                <tr key={x.id}>
                                  <Td>
                                    {fmtDateTime(x.submittedAt)}
                                    {x.status === "expired" ? <Badge tone="warn" className="ml-2">Timed out</Badge> : null}
                                  </Td>
                                  <Td className="text-right tabular-nums">{fmtPct(x.percent)}</Td>
                                  <Td className="text-right">
                                    <Link href={`${base}/${id}/attempts/${x.id}`} className="text-sm font-medium text-brand-text hover:underline">
                                      Result
                                    </Link>
                                  </Td>
                                </tr>
                              ))}
                            </tbody>
                          </Table>
                        </TableWrap>
                      )
                    }
                  </Async>
                </Card>
              </div>
            ) : null}

            <ConfirmDialog
              open={deleting}
              title="Delete this practice quiz?"
              confirmLabel="Delete quiz"
              danger
              busy={remove.busy}
              onClose={() => {
                setDeleting(false);
                remove.clear();
              }}
              onConfirm={() => void remove.run()}
            >
              <p>The quiz, your answers and its result report are removed. Your topic progress is rebuilt from your remaining quizzes.</p>
              {remove.error ? <p className="mt-2 text-danger-text">{remove.error.message}</p> : null}
            </ConfirmDialog>
          </>
        );
      }}
    </Async>
  );
}

