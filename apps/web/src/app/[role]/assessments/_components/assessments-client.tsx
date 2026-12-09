"use client";

import { ASSESSMENT_STATUSES } from "@acadia/types";
import { Badge, Button, buttonClasses, Card, EmptyState, Input, PageHeader, Pagination, Select, Spinner } from "@acadia/ui";
import { ClipboardCheck, Plus, Sparkles } from "lucide-react";
import Link from "next/link";
import { useMemo, useState } from "react";
import { Async, CardSkeleton, Require, StatusBadge } from "@/components/common";
import { SubjectSelect, useSubjects } from "@/components/pickers";
import { useAssessmentsQuery } from "@/hooks/queries";
import { fmtDate, fmtDateTime, fmtPct, humanize } from "@/lib/format";
import { useSession } from "@/lib/session";
import { GenerateDialog, PracticeDialog } from "./generate-dialogs";
import { DifficultyBadge, KIND_LABEL, QUESTION_TYPE_LABEL, useAssessmentsBase, type AssessmentRow } from "./shared";

const PAGE_SIZE = 12;

export function AssessmentsPage() {
  const { user, can } = useSession();
  const base = useAssessmentsBase();
  const subjects = useSubjects();
  const isStudent = user.role === "student";
  const [subjectId, setSubjectId] = useState("");
  const [status, setStatus] = useState("");
  const [q, setQ] = useState("");
  const [page, setPage] = useState(1);
  const [dialog, setDialog] = useState<"generate" | "practice" | null>(null);

  const list = useAssessmentsQuery<AssessmentRow[]>(
    { page, pageSize: PAGE_SIZE, subjectId, status: isStudent ? undefined : status, q },
    true,
  );
  const subjectName = useMemo(() => new Map(subjects.data?.map((s) => [s.id, s.name]) ?? []), [subjects.data]);

  return (
    <Require permission={["assessment:attempt", "assessment:generate", "assessment:manage"]}>
      <PageHeader
        title="Assessments"
        description={
          isStudent
            ? "Quizzes your faculty have published, plus practice quizzes you build yourself. Each result points you to the notes to revise."
            : "Draft assessments from your documents, review every question, then publish. Nothing reaches students until you do."
        }
        actions={
          <>
            {can("assessment:attempt") ? (
              <Button onClick={() => setDialog("practice")}>
                <Sparkles size={16} aria-hidden /> Practice quiz
              </Button>
            ) : null}
            {can("assessment:generate") ? (
              <Button onClick={() => setDialog("generate")}>
                <Plus size={16} aria-hidden /> New assessment
              </Button>
            ) : null}
          </>
        }
      />

      <Card className="mb-4 grid gap-3 p-4 sm:grid-cols-2 lg:grid-cols-[1fr_1fr_12rem]">
        <Input
          label="Search"
          type="search"
          value={q}
          onChange={(e) => {
            setQ(e.target.value);
            setPage(1);
          }}
          placeholder="Title contains…"
        />
        <SubjectSelect
          value={subjectId}
          allLabel="All subjects"
          onChange={(id) => {
            setSubjectId(id);
            setPage(1);
          }}
        />
        {!isStudent ? (
          <Select
            label="Status"
            value={status}
            onChange={(e) => {
              setStatus(e.target.value);
              setPage(1);
            }}
          >
            <option value="">Any status</option>
            {ASSESSMENT_STATUSES.map((s) => (
              <option key={s} value={s}>
                {humanize(s)}
              </option>
            ))}
          </Select>
        ) : null}
      </Card>

      <Async state={list} skeleton={<CardSkeleton rows={5} />}>
        {(rows) =>
          rows.length === 0 ? (
            <Card>
              <EmptyState
                title={q || subjectId || status ? "No assessments match those filters" : isStudent ? "Nothing to take yet" : "No assessments yet"}
                action={
                  isStudent && can("assessment:attempt") ? (
                    <Button onClick={() => setDialog("practice")}>Build a practice quiz</Button>
                  ) : can("assessment:generate") ? (
                    <Button onClick={() => setDialog("generate")}>Create your first assessment</Button>
                  ) : undefined
                }
              >
                {isStudent ? "Published quizzes from your faculty appear here. You can also practise any subject you’re enrolled in." : "Pick a subject, choose topics, and the Copilot drafts questions from your uploaded documents."}
              </EmptyState>
            </Card>
          ) : (
            <>
              <ul className="space-y-3" aria-label="Assessments">
                {rows.map((a) => (
                  <li key={a.id}>
                    <AssessmentCard a={a} href={`${base}/${a.id}`} subject={subjectName.get(a.subjectId)} isStudent={isStudent} />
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

      <GenerateDialog open={dialog === "generate"} onClose={() => setDialog(null)} />
      <PracticeDialog open={dialog === "practice"} onClose={() => setDialog(null)} />
    </Require>
  );
}

function AssessmentCard({ a, href, subject, isStudent }: { a: AssessmentRow; href: string; subject: string | undefined; isStudent: boolean }) {
  const [now] = useState(() => Date.now());
  const latest = a.myLatestAttempt;
  const overdue = a.dueAt && new Date(a.dueAt).getTime() < now;
  const action = isStudent
    ? a.status !== "published"
      ? a.status === "generating"
        ? "Building…"
        : "Open"
      : latest?.status === "in_progress"
        ? "Resume"
        : latest
          ? "Review"
          : "Start"
    : a.status === "draft"
      ? "Review"
      : "Open";

  return (
    <Card className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:gap-5">
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2">
          <h3 className="text-[15px] font-semibold text-ink">
            <Link href={href} className="hover:underline focus-visible:underline">
              {a.title}
            </Link>
          </h3>
          <StatusBadge status={a.status} />
          {a.practice ? <Badge tone="brand">Practice</Badge> : <Badge>{KIND_LABEL[a.kind]}</Badge>}
        </div>
        <p className="mt-1 text-sm text-ink-2">
          {subject ?? "Subject"}
          {a.status === "generating" ? ` · drafting ${a.requestedCount} question${a.requestedCount === 1 ? "" : "s"}` : a.status === "failed" ? "" : ` · ${a.questionCount} question${a.questionCount === 1 ? "" : "s"}`}
          {a.durationMinutes ? ` · ${a.durationMinutes} min` : ""}
        </p>
        <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1.5 text-[13px] text-ink-3">
          <DifficultyBadge value={a.difficulty} />
          <span>{QUESTION_TYPE_LABEL[a.questionType]}</span>
          {a.dueAt ? <span className={overdue ? "text-danger-text" : undefined}>{overdue ? "Closed" : "Due"} {fmtDateTime(a.dueAt)}</span> : null}
          {!isStudent ? <span>Created {fmtDate(a.createdAt)}</span> : null}
          {!isStudent && a.status !== "draft" && a.status !== "generating" ? <span>{a.attemptCount ?? 0} submitted</span> : null}
          {a.status === "failed" ? <span className="text-danger-text">{a.generation.error ?? "Generation failed."}</span> : null}
        </div>
      </div>
      <div className="flex items-center gap-4 sm:justify-end">
        {isStudent && latest && latest.status !== "in_progress" ? (
          <div className="text-right">
            <div className="text-lg font-semibold tabular-nums text-ink">{fmtPct(latest.percent)}</div>
            <div className="text-xs text-ink-3">last score</div>
          </div>
        ) : null}
        {a.status === "generating" ? (
          <span className="inline-flex items-center gap-2 text-sm text-ink-2">
            <Spinner size={14} /> Building…
          </span>
        ) : (
          <Link href={href} className={buttonClasses(isStudent && a.status === "published" && latest?.status !== "submitted" ? "primary" : "secondary", "md")}>
            <ClipboardCheck size={16} aria-hidden /> {action}
            <span className="sr-only"> {a.title}</span>
          </Link>
        )}
      </div>
    </Card>
  );
}
