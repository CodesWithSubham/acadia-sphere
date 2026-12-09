"use client";

import { BLOOM_LEVELS, DIFFICULTIES, type BloomLevel, type Difficulty } from "@acadia/types";
import { Alert, BarList, Badge, Button, Card, CardBody, CardHeader, Checkbox, ConfirmDialog, EmptyState, Input, Modal, PageHeader, Select, Stat, Table, TableWrap, Tabs, Td, Textarea, Th, useToast } from "@acadia/ui";
import { ArrowLeft, Check, CheckCheck, Pencil, RotateCcw, Settings2, Trash2, X } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Async, CardSkeleton, Detail, StatusBadge } from "@/components/common";
import { useSubjects } from "@/components/pickers";
import {
  useAssessmentAnalyticsQuery,
  useAssessmentAttemptsQuery,
  useAssessmentDetailQuery,
  useAssessmentMutation,
  useAssessmentQuestionsQuery,
  type ApiQueryState,
} from "@/hooks/queries";
import { api } from "@/lib/api";
import { fmtDateTime, fmtPct, timeAgo } from "@/lib/format";
import {
  BLOOM_LABEL, DIFFICULTY_LABEL, DifficultyBadge, KIND_LABEL, QUESTION_TYPE_LABEL, toLocalInput, useAssessmentsBase, useTopicOptions,
  type AssessmentRow, type AttemptSummary, type StaffQuestion,
} from "../../_components/shared";
import { GeneratingPanel } from "./generating-panel";

interface AttemptRow extends AttemptSummary {
  student: { id: string; name: string; rollNumber: string | null };
}
interface Analytics {
  submittedAttempts: number;
  averagePercent: number | null;
  questions: { id: string; order: number; prompt: string; answered: number; correctRate: number | null; averageMarks: number | null }[];
  topics: { nodeId: string; title: string; averageScore: number | null }[];
}

export function ReviewPage({ id }: { id: string }) {
  const base = useAssessmentsBase();
  const router = useRouter();
  const toast = useToast();
  const subjects = useSubjects();
  const [tab, setTab] = useState<"questions" | "results">("questions");
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const a = useAssessmentDetailQuery<AssessmentRow>(id, true);
  const ready = !!a.data && (a.data.status === "draft" || a.data.status === "published" || a.data.status === "archived");
  const questions = useAssessmentQuestionsQuery<StaffQuestion[]>(id, ready);

  // The moment generation finishes, the question list becomes available.
  const status = a.data?.status;
  useEffect(() => {
    if (status === "draft") questions.reload();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [status]);

  const subject = subjects.data?.find((s) => s.id === a.data?.subjectId);
  const statusMut = useAssessmentMutation<unknown, { next: "draft" | "published" | "archived"; done: string }>(async ({ next, done }) => {
    const r = await api.patch(`/assessments/${id}`, { status: next });
    toast.success(done);
    return r;
  });
  const setStatusTo = {
    busy: statusMut.busy,
    error: statusMut.error,
    run: (next: "draft" | "published" | "archived", done: string) => statusMut.run({ next, done }),
  };
  const approveAll = useAssessmentMutation(async () => {
    const r = await api.post<{ approved: number }>(`/assessments/${id}/questions/approve-all`);
    toast.success(`${r.data.approved} question${r.data.approved === 1 ? "" : "s"} approved`);
    return r;
  });
  const remove = useAssessmentMutation(async () => {
    const r = await api.del(`/assessments/${id}`);
    toast.success("Assessment deleted");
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
        const qs = questions.data ?? [];
        const pending = qs.filter((q) => !q.approved).length;
        const canEditQuestions = row.status === "draft";
        return (
          <>
            <PageHeader
              back={back}
              title={row.title}
              description={
                <span className="flex flex-wrap items-center gap-x-2 gap-y-1.5">
                  <StatusBadge status={row.status} />
                  <span>{subject ? `${subject.code} · ${subject.name}` : "Subject"}</span>
                  <span aria-hidden>·</span>
                  <span>{KIND_LABEL[row.kind]}</span>
                  <DifficultyBadge value={row.difficulty} />
                </span>
              }
              actions={
                <>
                  {row.status === "draft" ? (
                    <>
                      <Button variant="secondary" onClick={() => setSettingsOpen(true)}>
                        <Settings2 size={16} aria-hidden /> Settings
                      </Button>
                      <Button loading={setStatusTo.busy} disabled={qs.length === 0 || pending > 0} onClick={() => void setStatusTo.run("published", "Published. Students can start it now.")}>
                        Publish
                      </Button>
                    </>
                  ) : null}
                  {row.status === "published" ? (
                    <>
                      <Button variant="secondary" onClick={() => setSettingsOpen(true)}>
                        <Settings2 size={16} aria-hidden /> Settings
                      </Button>
                      <Button variant="secondary" loading={setStatusTo.busy} onClick={() => void setStatusTo.run("archived", "Archived. Students no longer see it.")}>
                        Archive
                      </Button>
                    </>
                  ) : null}
                  {row.status === "archived" ? (
                    <Button variant="secondary" loading={setStatusTo.busy} onClick={() => void setStatusTo.run("draft", "Moved back to draft.")}>
                      <RotateCcw size={16} aria-hidden /> Reopen as draft
                    </Button>
                  ) : null}
                  {row.status !== "generating" ? (
                    <Button variant="ghost" onClick={() => setDeleting(true)} aria-label={`Delete ${row.title}`}>
                      <Trash2 size={16} aria-hidden /> Delete
                    </Button>
                  ) : null}
                </>
              }
            />

            {setStatusTo.error ? (
              <Alert tone="danger" title="That didn’t go through" className="mb-4">
                {setStatusTo.error.message}
              </Alert>
            ) : null}

            {row.status === "generating" || row.status === "failed" ? (
              <GeneratingPanel a={row} onRetry={a.reload} />
            ) : (
              <>
                <section aria-label="Overview" className="mb-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                  <Stat label="Questions" value={row.questionCount || qs.length} hint={row.status === "draft" ? (pending === 0 && qs.length > 0 ? "All approved" : `${pending} awaiting approval`) : undefined} tone={row.status === "draft" && pending > 0 ? "warn" : undefined} />
                  <Stat label="Time limit" value={row.durationMinutes ? `${row.durationMinutes} min` : "None"} />
                  <Stat label="Due" value={row.dueAt ? fmtDateTime(row.dueAt) : "No deadline"} />
                  <Stat label="Answers shown after submit" value={row.showAnswersAfterSubmit ? "Yes" : "No"} />
                </section>

                {row.status === "draft" ? (
                  <Alert tone={pending > 0 ? "warn" : "ok"} title={pending > 0 ? "Review before publishing" : "Ready to publish"} className="mb-5">
                    {pending > 0
                      ? `${pending} question${pending === 1 ? " is" : "s are"} still waiting for your approval. The AI drafted these from your documents, so check each one for accuracy, then approve it. Publishing unlocks once every question is approved.`
                      : "Every question is approved. Publish when you’re ready for students to see it."}
                  </Alert>
                ) : null}

                <Tabs
                  label="Assessment sections"
                  value={tab}
                  onChange={setTab}
                  tabs={[
                    { value: "questions", label: "Questions", count: qs.length },
                    { value: "results", label: "Results", ...(row.attemptCount !== undefined ? { count: row.attemptCount } : {}) },
                  ]}
                />
                <div className="mt-5">
                  {tab === "questions" ? (
                    <QuestionsTab
                      row={row}
                      state={questions}
                      editable={canEditQuestions}
                      pending={pending}
                      onApproveAll={() => void approveAll.run()}
                      approving={approveAll.busy}
                      onChanged={() => {
                        questions.reload();
                        a.reload();
                      }}
                    />
                  ) : (
                    <ResultsTab id={id} published={row.status === "published" || row.status === "archived"} />
                  )}
                </div>

                <GenerationNotes a={row} />
              </>
            )}

            {a.data ? <SettingsDialog key={settingsOpen ? a.data.id : "closed"} open={settingsOpen} a={a.data} onClose={() => setSettingsOpen(false)} onSaved={a.reload} /> : null}
            <ConfirmDialog
              open={deleting}
              title="Delete this assessment?"
              confirmLabel="Delete assessment"
              danger
              busy={remove.busy}
              onClose={() => {
                setDeleting(false);
                remove.clear();
              }}
              onConfirm={() => void remove.run()}
            >
              <p>“{row.title}” and all of its questions will be removed. If students have already submitted it you’ll need to archive it instead.</p>
              {remove.error ? <p className="mt-2 text-danger-text">{remove.error.message}</p> : null}
            </ConfirmDialog>
          </>
        );
      }}
    </Async>
  );
}

// questions
function QuestionsTab({ row, state, editable, pending, onApproveAll, approving, onChanged }: { row: AssessmentRow; state: ApiQueryState<StaffQuestion[]>; editable: boolean; pending: number; onApproveAll: () => void; approving: boolean; onChanged: () => void }) {
  const toast = useToast();
  const [editing, setEditing] = useState<StaffQuestion | null>(null);
  const [doomed, setDoomed] = useState<StaffQuestion | null>(null);
  const { options: topics } = useTopicOptions(row.subjectId);
  const topicName = new Map(topics.map((t) => [t.id, t.title]));

  const toggle = useAssessmentMutation<unknown, StaffQuestion>(async (q) => {
    const r = await api.patch(`/assessments/${row.id}/questions/${q.id}`, { approved: !q.approved });
    onChanged();
    return r;
  });
  const remove = useAssessmentMutation<unknown, StaffQuestion>(async (q) => {
    const r = await api.del(`/assessments/${row.id}/questions/${q.id}`);
    toast.success(`Question ${q.order} deleted`);
    setDoomed(null);
    onChanged();
    return r;
  });

  return (
    <>
    <Async state={state} skeleton={<CardSkeleton rows={5} />}>
      {(qs) =>
        qs.length === 0 ? (
          <Card>
            <EmptyState title="No questions">The generator didn’t produce any usable questions. Delete this draft and try a broader topic or another document set.</EmptyState>
          </Card>
        ) : (
          <>
            {editable ? (
              <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
                <p className="text-sm text-ink-2">{pending === 0 ? "All questions approved." : `${pending} of ${qs.length} awaiting approval.`}</p>
                {pending > 0 ? (
                  <Button variant="secondary" size="sm" loading={approving} onClick={onApproveAll}>
                    <CheckCheck size={15} aria-hidden /> Approve all {pending}
                  </Button>
                ) : null}
              </div>
            ) : null}
            {toggle.error ? (
              <Alert tone="danger" title="Couldn’t update the question" className="mb-3">
                {toggle.error.message}
              </Alert>
            ) : null}
            <ol className="space-y-3" aria-label="Questions">
              {qs.map((q) => (
                <li key={q.id}>
                  <Card className="p-4">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-semibold text-ink">Question {q.order}</span>
                      <Badge>{QUESTION_TYPE_LABEL[q.type]}</Badge>
                      <Badge tone="sea">{BLOOM_LABEL[q.bloomLevel]}</Badge>
                      <DifficultyBadge value={q.difficulty} />
                      {q.edited ? <Badge tone="brand">Edited by you</Badge> : null}
                      {q.approved ? <Badge tone="ok">Approved</Badge> : <Badge tone="warn">Needs review</Badge>}
                    </div>
                    <p className="mt-3 whitespace-pre-wrap text-[15px] leading-relaxed text-ink">{q.prompt}</p>
                    {q.type === "mcq" ? (
                      <ul className="mt-3 space-y-1.5">
                        {q.options.map((o, i) => (
                          <li key={i} className={`flex items-start gap-2 rounded-md border px-3 py-2 text-sm ${i === q.correctIndex ? "border-ok bg-ok-soft text-ok-text" : "border-line text-ink-2"}`}>
                            <span className="font-medium">{String.fromCharCode(65 + i)}.</span>
                            <span className="min-w-0 flex-1">{o}</span>
                            {i === q.correctIndex ? <span className="inline-flex items-center gap-1 text-xs font-medium"><Check size={13} aria-hidden /> Correct answer</span> : null}
                          </li>
                        ))}
                      </ul>
                    ) : (
                      <div className="mt-3 rounded-md border border-line bg-surface-2 p-3 text-sm">
                        <div className="text-[13px] font-medium text-ink-3">Model answer</div>
                        <p className="mt-1 whitespace-pre-wrap text-ink">{q.modelAnswer || <span className="text-warn-text">None yet. Add one before approving.</span>}</p>
                      </div>
                    )}
                    {q.explanation ? (
                      <p className="mt-3 text-sm text-ink-2">
                        <span className="font-medium text-ink">Why: </span>
                        {q.explanation}
                      </p>
                    ) : null}
                    {q.nodeIds.length > 0 ? (
                      <p className="mt-2 text-[13px] text-ink-3">Topics: {q.nodeIds.map((n) => topicName.get(n) ?? "Topic").join(", ")}</p>
                    ) : null}
                    {editable ? (
                      <div className="mt-4 flex flex-wrap gap-2 border-t border-line pt-3">
                        <Button size="sm" variant={q.approved ? "secondary" : "primary"} loading={toggle.busy} onClick={() => void toggle.run(q)}>
                          {q.approved ? (
                            <>
                              <X size={14} aria-hidden /> Withdraw approval
                            </>
                          ) : (
                            <>
                              <Check size={14} aria-hidden /> Approve
                            </>
                          )}
                        </Button>
                        <Button size="sm" variant="secondary" onClick={() => setEditing(q)}>
                          <Pencil size={14} aria-hidden /> Edit
                        </Button>
                        <Button size="sm" variant="ghost" onClick={() => setDoomed(q)} aria-label={`Delete question ${q.order}`}>
                          <Trash2 size={14} aria-hidden /> Delete
                        </Button>
                      </div>
                    ) : null}
                  </Card>
                </li>
              ))}
            </ol>
          </>
        )
      }
    </Async>
    <QuestionEditor
      key={editing?.id ?? "none"}
      assessmentId={row.id}
      q={editing}
      onClose={() => setEditing(null)}
      onSaved={() => {
        toast.success("Question saved", "It’s back in “Needs review” until you approve it again.");
        onChanged();
      }}
    />
    <ConfirmDialog
      open={!!doomed}
      title={doomed ? `Delete question ${doomed.order}?` : "Delete question?"}
      confirmLabel="Delete question"
      danger
      busy={remove.busy}
      onClose={() => {
        setDoomed(null);
        remove.clear();
      }}
      onConfirm={() => doomed && void remove.run(doomed)}
    >
      <p>It’s removed from this draft. The remaining questions are renumbered when students take it.</p>
      {remove.error ? <p className="mt-2 text-danger-text">{remove.error.message}</p> : null}
    </ConfirmDialog>
    </>
  );
}

// edit dialog
function QuestionEditor({ assessmentId, q, onClose, onSaved }: { assessmentId: string; q: StaffQuestion | null; onClose: () => void; onSaved: () => void }) {
  const [prompt, setPrompt] = useState(q?.prompt ?? "");
  const [options, setOptions] = useState<string[]>(q && q.options.length === 4 ? q.options : ["", "", "", ""]);
  const [correct, setCorrect] = useState(q?.correctIndex ?? 0);
  const [explanation, setExplanation] = useState(q?.explanation ?? "");
  const [modelAnswer, setModelAnswer] = useState(q?.modelAnswer ?? "");
  const [bloom, setBloom] = useState<BloomLevel>(q?.bloomLevel ?? "remember");
  const [difficulty, setDifficulty] = useState<Difficulty>(q?.difficulty ?? "medium");

  const save = useAssessmentMutation(async () => {
    if (!q) return { data: undefined };
    const body: Record<string, unknown> = { prompt: prompt.trim(), explanation: explanation.trim(), bloomLevel: bloom, difficulty };
    if (q.type === "mcq") {
      body.options = options.map((o) => o.trim());
      body.correctIndex = correct;
    } else {
      body.modelAnswer = modelAnswer.trim();
    }
    if (q.approved) body.approved = false; // an edited question must be checked again
    const r = await api.patch(`/assessments/${assessmentId}/questions/${q.id}`, body);
    onSaved();
    onClose();
    return r;
  });
  const errs = save.error?.fieldErrors ?? {};

  return (
    <Modal
      open={!!q}
      onClose={onClose}
      wide
      title={q ? `Edit question ${q.order}` : "Edit question"}
      description="Saving marks the question as edited by you and sends it back to “Needs review”, so you approve the final wording."
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" form="question-form" loading={save.busy}>
            Save changes
          </Button>
        </>
      }
    >
      {q ? (
        <form
          id="question-form"
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            void save.run();
          }}
        >
          {save.error && !Object.keys(errs).length ? <Alert tone="danger" title="Couldn’t save">{save.error.message}</Alert> : null}
          <Textarea label="Question" value={prompt} onChange={(e) => setPrompt(e.target.value)} error={errs.prompt} rows={3} maxLength={1000} required />
          {q.type === "mcq" ? (
            <fieldset className="min-w-0 space-y-2">
              <legend className="mb-1 text-[13px] font-medium text-ink">Options (select the correct one)</legend>
              {options.map((o, i) => (
                <div key={i} className="flex items-start gap-2.5">
                  <input
                    type="radio"
                    name="correct"
                    checked={correct === i}
                    onChange={() => setCorrect(i)}
                    aria-label={`Option ${String.fromCharCode(65 + i)} is correct`}
                    className="mt-3 h-4 w-4 shrink-0 accent-[var(--brand)]"
                  />
                  <Input
                    label={`Option ${String.fromCharCode(65 + i)}`}
                    hideLabel
                    value={o}
                    onChange={(e) => setOptions(options.map((x, j) => (j === i ? e.target.value : x)))}
                    error={errs[`options.${i}`] ?? (i === 0 ? errs.options : undefined)}
                    placeholder={`Option ${String.fromCharCode(65 + i)}`}
                    maxLength={400}
                    required
                    containerClassName="flex-1"
                  />
                </div>
              ))}
            </fieldset>
          ) : (
            <Textarea label="Model answer" hint="Used to score written answers by key-point coverage. List the points a good answer must include." value={modelAnswer} onChange={(e) => setModelAnswer(e.target.value)} error={errs.modelAnswer} rows={4} maxLength={2000} />
          )}
          <Textarea label="Explanation shown to students" hint="Optional. Appears with the result when answers are shown." value={explanation} onChange={(e) => setExplanation(e.target.value)} error={errs.explanation} rows={2} maxLength={1000} />
          <div className="grid gap-4 sm:grid-cols-2">
            <Select label="Thinking skill" value={bloom} onChange={(e) => setBloom(e.target.value as BloomLevel)}>
              {BLOOM_LEVELS.map((b) => (
                <option key={b} value={b}>
                  {BLOOM_LABEL[b]}
                </option>
              ))}
            </Select>
            <Select label="Difficulty" value={difficulty} onChange={(e) => setDifficulty(e.target.value as Difficulty)}>
              {DIFFICULTIES.map((d) => (
                <option key={d} value={d}>
                  {DIFFICULTY_LABEL[d]}
                </option>
              ))}
            </Select>
          </div>
        </form>
      ) : null}
    </Modal>
  );
}

// settings dialog
function SettingsDialog({ open, a, onClose, onSaved }: { open: boolean; a: AssessmentRow; onClose: () => void; onSaved: () => void }) {
  const toast = useToast();
  const [title, setTitle] = useState(a.title);
  const [minutes, setMinutes] = useState(a.durationMinutes ? String(a.durationMinutes) : "");
  const [dueAt, setDueAt] = useState(toLocalInput(a.dueAt));
  const [show, setShow] = useState(a.showAnswersAfterSubmit);

  const save = useAssessmentMutation(async () => {
    const m = Number.parseInt(minutes, 10);
    const r = await api.patch(`/assessments/${a.id}`, {
      title: title.trim(),
      durationMinutes: Number.isFinite(m) ? m : null,
      dueAt: dueAt ? new Date(dueAt).toISOString() : null,
      showAnswersAfterSubmit: show,
    });
    toast.success("Settings saved");
    onSaved();
    onClose();
    return r;
  });
  const errs = save.error?.fieldErrors ?? {};

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Assessment settings"
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" form="settings-form" loading={save.busy}>
            Save settings
          </Button>
        </>
      }
    >
      <form
        id="settings-form"
        className="space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          void save.run();
        }}
      >
        {save.error && !Object.keys(errs).length ? <Alert tone="danger">{save.error.message}</Alert> : null}
        <Input label="Title" value={title} onChange={(e) => setTitle(e.target.value)} error={errs.title} maxLength={150} required />
        <div className="grid gap-4 sm:grid-cols-2">
          <Input label="Time limit (minutes)" type="number" min={1} max={240} value={minutes} onChange={(e) => setMinutes(e.target.value)} error={errs.durationMinutes} hint="Empty means no limit. Applies to attempts started from now on." />
          <Input label="Deadline" type="datetime-local" value={dueAt} onChange={(e) => setDueAt(e.target.value)} error={errs.dueAt} hint="Empty means no deadline." />
        </div>
        <Checkbox label="Show correct answers and explanations after students submit" checked={show} onChange={(e) => setShow(e.target.checked)} />
      </form>
    </Modal>
  );
}

// results
function ResultsTab({ id, published }: { id: string; published: boolean }) {
  const base = useAssessmentsBase();
  const attempts = useAssessmentAttemptsQuery<AttemptRow[]>(id, published);
  const analytics = useAssessmentAnalyticsQuery<Analytics>(id, published);

  if (!published)
    return (
      <Card>
        <EmptyState title="No results yet">Results appear here once students submit the published assessment.</EmptyState>
      </Card>
    );
  return (
    <div className="space-y-5">
      <Async state={analytics} skeleton={<CardSkeleton rows={3} />}>
        {(an) =>
          an.submittedAttempts === 0 ? (
            <Card>
              <EmptyState title="Nobody has submitted yet">Scores and the weakest topics show up here after the first submission.</EmptyState>
            </Card>
          ) : (
            <>
              <section className="grid gap-3 sm:grid-cols-2">
                <Stat label="Submissions" value={an.submittedAttempts} />
                <Stat label="Average score" value={fmtPct(an.averagePercent, 1)} />
              </section>
              <div className="grid gap-5 lg:grid-cols-[2fr_3fr]">
                <Card>
                  <CardHeader title="Topics, weakest first" description="Average marks on questions tagged with each topic." />
                  <CardBody>
                    {an.topics.length === 0 ? (
                      <p className="text-sm text-ink-3">These questions aren’t linked to topics, so there’s no topic breakdown.</p>
                    ) : (
                      <BarList
                        max={100}
                        items={an.topics.map((t) => ({ label: t.title, value: t.averageScore ?? 0, display: fmtPct(t.averageScore), color: (t.averageScore ?? 0) < 50 ? "var(--danger)" : (t.averageScore ?? 0) < 70 ? "var(--chart-3)" : "var(--chart-1)" }))}
                      />
                    )}
                  </CardBody>
                </Card>
                <Card>
                  <CardHeader title="Questions" description="How many students got each one right." />
                  <TableWrap>
                    <Table>
                      <thead>
                        <tr>
                          <Th>#</Th>
                          <Th>Question</Th>
                          <Th className="text-right">Answered</Th>
                          <Th className="text-right">Right</Th>
                        </tr>
                      </thead>
                      <tbody>
                        {an.questions.map((q) => (
                          <tr key={q.id}>
                            <Td className="tabular-nums">{q.order}</Td>
                            <Td className="max-w-[14rem] truncate" title={q.prompt}>
                              {q.prompt}
                            </Td>
                            <Td className="text-right tabular-nums">{q.answered}</Td>
                            <Td className="text-right tabular-nums">{fmtPct(q.correctRate)}</Td>
                          </tr>
                        ))}
                      </tbody>
                    </Table>
                  </TableWrap>
                </Card>
              </div>
            </>
          )
        }
      </Async>

      <Card>
        <CardHeader title="Submissions" description="Open one to see each answer and adjust the marks on written questions." />
        <Async state={attempts} skeleton={<CardSkeleton rows={3} />}>
          {(rows) =>
            rows.length === 0 ? (
              <CardBody>
                <p className="text-sm text-ink-3">No submissions yet.</p>
              </CardBody>
            ) : (
              <TableWrap>
                <Table>
                  <thead>
                    <tr>
                      <Th>Student</Th>
                      <Th>Submitted</Th>
                      <Th className="text-right">Score</Th>
                      <Th>
                        <span className="sr-only">Actions</span>
                      </Th>
                    </tr>
                  </thead>
                  <tbody>
                    {rows.map((r) => (
                      <tr key={r.id}>
                        <Td>
                          <div className="font-medium text-ink">{r.student.name}</div>
                          {r.student.rollNumber ? <div className="text-xs text-ink-3">{r.student.rollNumber}</div> : null}
                        </Td>
                        <Td>
                          {timeAgo(r.submittedAt)}
                          {r.status === "expired" ? <Badge tone="warn" className="ml-2">Timed out</Badge> : null}
                        </Td>
                        <Td className="text-right tabular-nums">
                          {r.score ?? "—"} / {r.maxScore ?? "—"} ({fmtPct(r.percent)})
                        </Td>
                        <Td className="text-right">
                          <Link href={`${base}/${id}/attempts/${r.id}`} className="text-sm font-medium text-brand-text hover:underline">
                            View answers<span className="sr-only"> from {r.student.name}</span>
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
  );
}

// how it was generated
function GenerationNotes({ a }: { a: AssessmentRow }) {
  const g = a.generation;
  if (!g.model && !g.rejectedCount) return null;
  return (
    <Card className="mt-6">
      <CardHeader title="How these questions were made" description="Recorded so you can judge how much to trust a draft." />
      <CardBody>
        <dl className="grid gap-4 sm:grid-cols-3">
          <Detail label="Model">{g.model ?? "—"}</Detail>
          <Detail label="Prompt version">{g.promptVersion ?? "—"}</Detail>
          <Detail label="Drafts rejected automatically">{g.rejectedCount ?? 0}</Detail>
        </dl>
        {g.rejectionReasons && g.rejectionReasons.length > 0 ? (
          <details className="mt-3 text-sm text-ink-2">
            <summary className="cursor-pointer text-ink">Why some drafts were dropped</summary>
            <ul className="mt-2 list-disc space-y-1 pl-5">
              {g.rejectionReasons.map((r, i) => (
                <li key={i}>{r}</li>
              ))}
            </ul>
          </details>
        ) : null}
      </CardBody>
    </Card>
  );
}
