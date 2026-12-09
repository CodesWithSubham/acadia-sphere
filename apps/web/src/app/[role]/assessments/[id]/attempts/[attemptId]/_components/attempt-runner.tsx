"use client";

import { Alert, Button, Card, CardBody, ConfirmDialog, ProgressBar, Textarea } from "@acadia/ui";
import { cn } from "cn";
import { Check, ChevronLeft, ChevronRight, Clock, Send } from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { useAssessmentMutation } from "@/hooks/queries";
import { api, ApiError } from "@/lib/api";
import { BLOOM_LABEL, isFreeText, useAssessmentsBase, type AttemptSummary, type StudentQuestion } from "../../../../_components/shared";

export interface RunnerData {
  attempt: AttemptSummary;
  questions: StudentQuestion[];
  responses: { questionId: string; selectedIndex: number | null; answerText: string | null }[];
}

interface Answer {
  selectedIndex?: number;
  answerText?: string;
}

type SaveState = "idle" | "saving" | "saved" | "error";

const clock = (ms: number) => {
  const s = Math.max(0, Math.ceil(ms / 1000));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  const mm = String(m).padStart(2, "0");
  const ss = String(sec).padStart(2, "0");
  return h > 0 ? `${h}:${mm}:${ss}` : `${mm}:${ss}`;
};

/** Answering screen: one question at a time, autosave, optional countdown, and a confirm step before submitting. */
export function AttemptRunner({ data, assessmentId, title, onSubmitted }: { data: RunnerData; assessmentId: string; title: string; onSubmitted: () => void }) {
  const base = useAssessmentsBase();
  const attemptId = data.attempt.id;
  const questions = data.questions;
  const [index, setIndex] = useState(0);
  const [answers, setAnswers] = useState<Record<string, Answer>>(() => {
    const init: Record<string, Answer> = {};
    for (const r of data.responses) {
      const a: Answer = {};
      if (r.selectedIndex !== null) a.selectedIndex = r.selectedIndex;
      if (r.answerText) a.answerText = r.answerText;
      if (a.selectedIndex !== undefined || a.answerText !== undefined) init[r.questionId] = a;
    }
    return init;
  });
  const [saveState, setSaveState] = useState<SaveState>("idle");
  const [closed, setClosed] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const pending = useRef(new Map<string, Answer>());
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const answersRef = useRef(answers);
  useEffect(() => {
    answersRef.current = answers;
  }, [answers]);

  // autosave
  const flush = useCallback(async (): Promise<boolean> => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = undefined;
    const batch = [...pending.current.entries()];
    if (batch.length === 0) return true;
    pending.current = new Map();
    setSaveState("saving");
    try {
      await api.put(`/attempts/${attemptId}/responses`, { responses: batch.map(([questionId, a]) => ({ questionId, ...a })) });
      setSaveState("saved");
      return true;
    } catch (err) {
      for (const [k, v] of batch) if (!pending.current.has(k)) pending.current.set(k, v); // keep it for the next try
      if (err instanceof ApiError && err.code === "ATTEMPT_CLOSED") setClosed(true);
      setSaveState("error");
      return false;
    }
  }, [attemptId]);

  const flushRef = useRef(flush);
  useEffect(() => {
    flushRef.current = flush;
  }, [flush]);
  useEffect(() => {
    return () => {
      void flushRef.current(); // leaving the page: send whatever is still waiting
    };
  }, []);

  const setAnswer = (q: StudentQuestion, a: Answer) => {
    setAnswers((prev) => ({ ...prev, [q.id]: a }));
    pending.current.set(q.id, a);
    setSaveState("idle");
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => void flushRef.current(), q.type === "mcq" ? 300 : 900);
  };

  // retry a failed save while the page stays open
  useEffect(() => {
    if (saveState !== "error" || closed) return;
    const t = setTimeout(() => void flushRef.current(), 5000);
    return () => clearTimeout(t);
  }, [saveState, closed]);

  // timer
  const expiresAt = data.attempt.expiresAt ? new Date(data.attempt.expiresAt).getTime() : null;
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (expiresAt === null) return;
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, [expiresAt]);
  const remaining = expiresAt === null ? null : expiresAt - now;
  const [announce, setAnnounce] = useState("");
  const warned = useRef<Set<number>>(new Set());
  useEffect(() => {
    if (remaining === null) return;
    for (const mark of [300_000, 60_000]) {
      if (remaining <= mark && remaining > 0 && !warned.current.has(mark)) {
        warned.current.add(mark);
        setAnnounce(`${mark / 60_000} minute${mark === 60_000 ? "" : "s"} left.`);
      }
    }
  }, [remaining]);

  // submit
  const answered = (q: StudentQuestion) => {
    const a = answers[q.id];
    return !!a && (isFreeText(q.type) ? !!a.answerText?.trim() : a.selectedIndex !== undefined);
  };
  const answeredCount = questions.filter(answered).length;
  const unanswered = questions.length - answeredCount;

  const submit = useAssessmentMutation(async () => {
    await flush();
    const responses = questions
      .filter(answered)
      .map((q) => (isFreeText(q.type) ? { questionId: q.id, answerText: answersRef.current[q.id]!.answerText!.trim() } : { questionId: q.id, selectedIndex: answersRef.current[q.id]!.selectedIndex! }));
    const r = await api.post(`/attempts/${attemptId}/submit`, { responses });
    setConfirming(false);
    onSubmitted();
    return r;
  });

  const timeUp = remaining !== null && remaining <= 0;
  const autoSubmitted = useRef(false);
  useEffect(() => {
    if (timeUp && !autoSubmitted.current) {
      autoSubmitted.current = true;
      void submit.run();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [timeUp]);

  const q = questions[index];
  if (!q) return null;
  const a = answers[q.id];
  const last = index === questions.length - 1;
  const low = remaining !== null && remaining <= 60_000;

  return (
    <div className="mx-auto max-w-3xl">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <p className="truncate text-sm text-ink-3">{title}</p>
          <h1 className="text-lg font-semibold text-ink">
            Question {index + 1} of {questions.length}
          </h1>
        </div>
        <div className="flex items-center gap-4 text-sm">
          <span className="text-ink-3" role="status" aria-live="polite">
            {saveState === "saving" ? "Saving…" : saveState === "saved" ? "All answers saved" : saveState === "error" ? "Couldn’t save. Retrying…" : answeredCount > 0 ? "Saving shortly…" : ""}
          </span>
          {remaining !== null ? (
            <span className={cn("inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 font-medium tabular-nums", low ? "border-danger bg-danger-soft text-danger-text" : "border-line bg-surface text-ink")} role="timer" aria-label="Time left">
              <Clock size={15} aria-hidden /> {clock(remaining)}
            </span>
          ) : null}
        </div>
      </div>
      <p className="sr-only" role="status" aria-live="assertive">
        {announce}
      </p>

      <ProgressBar value={answeredCount} max={questions.length} label={`${answeredCount} of ${questions.length} answered`} className="mb-5" />

      {closed ? (
        <Alert tone="danger" title="This attempt has closed" className="mb-4">
          The time ran out or the attempt was already submitted. <Link href={`${base}/${assessmentId}`} className="underline">Go back to the assessment</Link> to see your result.
        </Alert>
      ) : null}
      {submit.error ? (
        <Alert tone="danger" title="Couldn’t submit" className="mb-4">
          {submit.error.message}
        </Alert>
      ) : null}

      <Card>
        <CardBody>
          <div className="mb-3 flex flex-wrap items-center gap-2 text-[13px] text-ink-3">
            <span>{BLOOM_LABEL[q.bloomLevel]}</span>
          </div>
          <div id={`q-${q.id}`} className="whitespace-pre-wrap text-[17px] leading-relaxed text-ink">
            {q.prompt}
          </div>

          {q.type === "mcq" ? (
            <fieldset className="mt-5" disabled={closed || submit.busy}>
              <legend className="sr-only">Choose one answer for question {index + 1}</legend>
              <div className="space-y-2">
                {q.options.map((o, i) => {
                  const checked = a?.selectedIndex === i;
                  return (
                    <label
                      key={i}
                      className={cn(
                        "flex cursor-pointer items-start gap-3 rounded-md border px-4 py-3 text-[15px] transition-colors focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-brand",
                        checked ? "border-brand bg-brand-soft text-brand-text" : "border-line bg-surface text-ink hover:bg-surface-2",
                      )}
                    >
                      <input type="radio" name={`q-${q.id}`} checked={checked} onChange={() => setAnswer(q, { selectedIndex: i })} className="mt-1 h-4 w-4 shrink-0 accent-[var(--brand)]" />
                      <span className="font-medium">{String.fromCharCode(65 + i)}.</span>
                      <span className="min-w-0 flex-1">{o}</span>
                    </label>
                  );
                })}
              </div>
            </fieldset>
          ) : (
            <div className="mt-5">
              <Textarea
                label="Your answer"
                hint={`${a?.answerText?.length ?? 0} / 4000. Cover the key points; short, clear sentences work best.`}
                rows={9}
                maxLength={4000}
                value={a?.answerText ?? ""}
                disabled={closed || submit.busy}
                onChange={(e) => setAnswer(q, { answerText: e.target.value })}
              />
            </div>
          )}
        </CardBody>
      </Card>

      <nav aria-label="Questions" className="mt-4">
        <ol className="flex flex-wrap gap-1.5">
          {questions.map((x, i) => {
            const done = answered(x);
            return (
              <li key={x.id}>
                <button
                  type="button"
                  onClick={() => setIndex(i)}
                  aria-current={i === index ? "step" : undefined}
                  aria-label={`Question ${i + 1}, ${done ? "answered" : "not answered"}`}
                  className={cn(
                    "flex h-9 min-w-9 items-center justify-center gap-0.5 rounded-md border px-2 text-sm font-medium tabular-nums focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand",
                    i === index ? "border-brand bg-brand text-brand-ink" : done ? "border-ok/50 bg-ok-soft text-ok-text" : "border-line-strong bg-surface text-ink-2 hover:bg-surface-2",
                  )}
                >
                  {i + 1}
                  {done && i !== index ? <Check size={12} aria-hidden /> : null}
                </button>
              </li>
            );
          })}
        </ol>
      </nav>

      <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
        <Button variant="secondary" disabled={index === 0} onClick={() => setIndex(index - 1)}>
          <ChevronLeft size={16} aria-hidden /> Previous
        </Button>
        <div className="flex gap-2">
          {!last ? (
            <Button variant="secondary" onClick={() => setIndex(index + 1)}>
              Next <ChevronRight size={16} aria-hidden />
            </Button>
          ) : null}
          <Button disabled={closed} onClick={() => setConfirming(true)}>
            <Send size={16} aria-hidden /> Submit
          </Button>
        </div>
      </div>

      <ConfirmDialog
        open={confirming && !timeUp}
        title="Submit your answers?"
        confirmLabel="Submit now"
        busy={submit.busy}
        onClose={() => setConfirming(false)}
        onConfirm={() => void submit.run()}
      >
        {unanswered > 0 ? (
          <p>
            You haven’t answered {unanswered} question{unanswered === 1 ? "" : "s"}. They’ll be marked wrong. You can go back and answer {unanswered === 1 ? "it" : "them"} first.
          </p>
        ) : (
          <p>You’ve answered every question. Once you submit you can’t change your answers.</p>
        )}
      </ConfirmDialog>
    </div>
  );
}
