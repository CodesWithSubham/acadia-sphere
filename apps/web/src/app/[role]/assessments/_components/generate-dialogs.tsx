"use client";

import { ASSESSMENT_KINDS, DIFFICULTIES, QUESTION_TYPES, type AssessmentKind, type BloomLevel, type Difficulty, type QuestionType } from "@acadia/types";
import { Alert, Button, Checkbox, Fieldset, Input, Modal, Select, useToast } from "@acadia/ui";
import { useRouter } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
import { SubjectSelect, useSubjects } from "@/components/pickers";
import { useAssessmentMutation } from "@/hooks/queries";
import { api } from "@/lib/api";
import { BLOOM_HINT, BLOOM_LABEL, BLOOM_ORDER, DIFFICULTY_LABEL, DIFFICULTY_ORDER, KIND_LABEL, QUESTION_TYPE_LABEL, TopicPicker, useAssessmentsBase, type AssessmentRow } from "./shared";

const STAFF_KINDS = ASSESSMENT_KINDS.filter((k) => k !== "practice") as Exclude<AssessmentKind, "practice">[];

function useFirstSubject(subjectId: string, set: (id: string) => void, open: boolean) {
  const subjects = useSubjects();
  useEffect(() => {
    if (open && !subjectId && subjects.data && subjects.data.length === 1) set(subjects.data[0]!.id);
  }, [open, subjectId, subjects.data, set]);
}

const toInt = (v: string): number | undefined => {
  const n = Number.parseInt(v, 10);
  return Number.isFinite(n) ? n : undefined;
};

// staff
/** Faculty create an AI-drafted assessment. It lands as a draft that must be reviewed question by question before students see it. */
export function GenerateDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const router = useRouter();
  const toast = useToast();
  const base = useAssessmentsBase();
  const [title, setTitle] = useState("");
  const [kind, setKind] = useState<Exclude<AssessmentKind, "practice">>("quiz");
  const [subjectId, setSubjectId] = useState("");
  const [nodeIds, setNodeIds] = useState<string[]>([]);
  const [topicText, setTopicText] = useState("");
  const [difficulty, setDifficulty] = useState<Difficulty>("medium");
  const [questionType, setQuestionType] = useState<QuestionType>("mcq");
  const [bloom, setBloom] = useState<BloomLevel[]>(["remember", "understand", "apply"]);
  const [count, setCount] = useState("5");
  const [minutes, setMinutes] = useState("");
  useFirstSubject(subjectId, setSubjectId, open);

  const create = useAssessmentMutation(async () => {
    const body: Record<string, unknown> = { title: title.trim(), kind, subjectId, nodeIds, difficulty, questionType, bloomLevels: bloom, questionCount: toInt(count) ?? 5 };
    if (topicText.trim()) body.topicText = topicText.trim();
    const m = toInt(minutes);
    if (m !== undefined) body.durationMinutes = m;
    const r = await api.post<AssessmentRow>("/assessments/generate", body);
    toast.success("Generating questions", "The draft will be ready in a moment. You review every question before publishing.");
    onClose();
    router.push(`${base}/${r.data.id}`);
    return r;
  });
  const errs = create.error?.fieldErrors ?? {};
  const ready = title.trim().length >= 3 && subjectId && bloom.length > 0;

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (ready) void create.run();
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      wide
      title="New assessment"
      description="Questions are drafted from your uploaded documents. Nothing reaches students until you approve each question and publish."
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" form="generate-form" loading={create.busy} disabled={!ready}>
            Generate draft
          </Button>
        </>
      }
    >
      <form id="generate-form" onSubmit={submit} className="space-y-5">
        {create.error && !Object.keys(errs).length ? <Alert tone="danger" title="Couldn’t start generation">{create.error.message}</Alert> : null}
        <div className="grid gap-4 sm:grid-cols-2">
          <Input label="Title" value={title} onChange={(e) => setTitle(e.target.value)} error={errs.title} placeholder="Unit 2 quiz: transport layer" maxLength={150} required containerClassName="sm:col-span-2" />
          <SubjectSelect
            value={subjectId}
            onChange={(id) => {
              setSubjectId(id);
              setNodeIds([]);
            }}
            required
          />
          <Select label="Type" value={kind} onChange={(e) => setKind(e.target.value as typeof kind)}>
            {STAFF_KINDS.map((k) => (
              <option key={k} value={k}>
                {KIND_LABEL[k]}
              </option>
            ))}
          </Select>
        </div>

        <Fieldset legend="Topics to cover">
          <TopicPicker subjectId={subjectId} value={nodeIds} onChange={setNodeIds} max={10} />
          <Input label="Anything else to focus on" hint="Optional. A short phrase, not instructions." value={topicText} onChange={(e) => setTopicText(e.target.value)} error={errs.topicText} maxLength={200} />
        </Fieldset>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Select label="Question style" value={questionType} onChange={(e) => setQuestionType(e.target.value as QuestionType)}>
            {QUESTION_TYPES.map((t) => (
              <option key={t} value={t}>
                {QUESTION_TYPE_LABEL[t]}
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
          <Input label="Questions" type="number" min={1} max={20} value={count} onChange={(e) => setCount(e.target.value)} error={errs.questionCount} hint="1 to 20" />
          <Input label="Time limit (minutes)" type="number" min={1} max={240} value={minutes} onChange={(e) => setMinutes(e.target.value)} error={errs.durationMinutes} hint="Leave empty for no limit" />
        </div>

        <Fieldset legend="Thinking skills (Bloom’s taxonomy)">
          <div className="grid gap-x-4 gap-y-1 sm:grid-cols-2">
            {BLOOM_ORDER.map((b) => (
              <Checkbox
                key={b}
                label={BLOOM_LABEL[b]}
                hint={BLOOM_HINT[b]}
                checked={bloom.includes(b)}
                onChange={(e) => setBloom(e.target.checked ? [...bloom, b] : bloom.filter((x) => x !== b))}
              />
            ))}
          </div>
          {bloom.length === 0 ? <p className="mt-1 text-sm text-danger-text">Choose at least one.</p> : null}
        </Fieldset>
      </form>
    </Modal>
  );
}

// student
/** A student asks for a private practice quiz on subjects they’re enrolled in. Answers are shown straight after. */
export function PracticeDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const router = useRouter();
  const toast = useToast();
  const base = useAssessmentsBase();
  const [subjectId, setSubjectId] = useState("");
  const [nodeIds, setNodeIds] = useState<string[]>([]);
  const [count, setCount] = useState("5");
  const [difficulty, setDifficulty] = useState<Difficulty>("medium");
  useFirstSubject(subjectId, setSubjectId, open);

  const create = useAssessmentMutation(async () => {
    const r = await api.post<AssessmentRow>("/assessments/practice", { subjectId, nodeIds, questionCount: toInt(count) ?? 5, difficulty });
    toast.success("Building your practice quiz", "It usually takes under a minute.");
    onClose();
    router.push(`${base}/${r.data.id}`);
    return r;
  });
  const errs = create.error?.fieldErrors ?? {};

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Practice quiz"
      description="Multiple-choice questions drawn from your course documents. Only you can see it, and you get the answers and explanations when you finish."
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" form="practice-form" loading={create.busy} disabled={!subjectId}>
            Build quiz
          </Button>
        </>
      }
    >
      <form
        id="practice-form"
        onSubmit={(e) => {
          e.preventDefault();
          if (subjectId) void create.run();
        }}
        className="space-y-5"
      >
        {create.error && !Object.keys(errs).length ? <Alert tone="danger" title="Couldn’t start your quiz">{create.error.message}</Alert> : null}
        <SubjectSelect
          value={subjectId}
          onChange={(id) => {
            setSubjectId(id);
            setNodeIds([]);
          }}
          required
        />
        <Fieldset legend="Topics (optional)">
          <TopicPicker subjectId={subjectId} value={nodeIds} onChange={setNodeIds} max={5} />
        </Fieldset>
        <div className="grid gap-4 sm:grid-cols-2">
          <Input label="Questions" type="number" min={3} max={10} value={count} onChange={(e) => setCount(e.target.value)} error={errs.questionCount} hint="3 to 10" />
          <Select label="Difficulty" value={difficulty} onChange={(e) => setDifficulty(e.target.value as Difficulty)}>
            {DIFFICULTY_ORDER.map((d) => (
              <option key={d} value={d}>
                {DIFFICULTY_LABEL[d]}
              </option>
            ))}
          </Select>
        </div>
      </form>
    </Modal>
  );
}
