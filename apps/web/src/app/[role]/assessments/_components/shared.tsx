"use client";

import {
  BLOOM_LEVELS,
  DIFFICULTIES,
  type AssessmentKind,
  type BloomLevel,
  type Difficulty,
  type KnowledgeNodeLevel,
  type QuestionType,
} from "@acadia/types";
import { Badge, Checkbox, Skeleton } from "@acadia/ui";
import { useMemo } from "react";
import { useApi } from "@/lib/api";
import { roleHome } from "@/lib/roles";
import { useSession } from "@/lib/session";

// shapes
export interface AssessmentRow {
  id: string;
  title: string;
  kind: AssessmentKind;
  subjectId: string;
  status: "generating" | "failed" | "draft" | "published" | "archived";
  practice: boolean;
  difficulty: Difficulty;
  questionType: QuestionType;
  bloomLevels: BloomLevel[];
  nodeIds: string[];
  topicText: string | null;
  requestedCount: number;
  questionCount: number;
  durationMinutes: number | null;
  showAnswersAfterSubmit: boolean;
  dueAt: string | null;
  publishedAt: string | null;
  createdBy: string;
  createdAt: string;
  generation: {
    error: string | null;
    model?: string | null;
    promptVersion?: string | null;
    rejectedCount?: number;
    rejectionReasons?: string[];
  };
  attemptCount?: number;
  myLatestAttempt?: {
    id: string;
    status: AttemptStatus;
    percent: number | null;
    submittedAt: string | null;
  } | null;
}

export type AttemptStatus = "in_progress" | "submitted" | "expired";

export interface AttemptSummary {
  id: string;
  assessmentId: string;
  status: AttemptStatus;
  startedAt: string | null;
  expiresAt: string | null;
  submittedAt: string | null;
  score?: number | null;
  maxScore?: number | null;
  percent?: number | null;
}

/** What a student sees while answering: never the key, the explanation or the model answer. */
export interface StudentQuestion {
  id: string;
  order: number;
  type: QuestionType;
  prompt: string;
  options: string[];
  bloomLevel: BloomLevel;
  difficulty: Difficulty;
}

export interface StaffQuestion extends StudentQuestion {
  correctIndex: number | null;
  explanation: string | null;
  modelAnswer: string | null;
  nodeIds: string[];
  sourceChunkIds: string[];
  approved: boolean;
  edited: boolean;
}

// labels
export const KIND_LABEL: Record<AssessmentKind, string> = {
  quiz: "Quiz",
  practice: "Practice",
  viva: "Viva",
  assignment: "Assignment",
};
export const QUESTION_TYPE_LABEL: Record<QuestionType, string> = {
  mcq: "Multiple choice",
  viva: "Viva question",
  concept: "Concept question",
};
export const DIFFICULTY_LABEL: Record<Difficulty, string> = {
  easy: "Easy",
  medium: "Medium",
  hard: "Hard",
};
export const BLOOM_LABEL: Record<BloomLevel, string> = {
  remember: "Remember",
  understand: "Understand",
  apply: "Apply",
  analyze: "Analyse",
  evaluate: "Evaluate",
  create: "Create",
};
export const BLOOM_HINT: Record<BloomLevel, string> = {
  remember: "recall facts and definitions",
  understand: "explain ideas in your own words",
  apply: "use a concept on a new problem",
  analyze: "compare, break down, find causes",
  evaluate: "judge and justify a choice",
  create: "design or propose something new",
};
export const BLOOM_ORDER = BLOOM_LEVELS;
export const DIFFICULTY_ORDER = DIFFICULTIES;

/** Where the assessment pages live for the signed-in role, e.g. `/student/assessments`. */
export function useAssessmentsBase(): string {
  const { user } = useSession();
  return `${roleHome(user.role)}/assessments`;
}

export const isFreeText = (t: QuestionType) => t !== "mcq";

export function DifficultyBadge({ value }: { value: Difficulty }) {
  return (
    <Badge
      tone={value === "hard" ? "danger" : value === "medium" ? "warn" : "ok"}
    >
      {DIFFICULTY_LABEL[value]}
    </Badge>
  );
}

// topic picker
interface TreeNode {
  id: string;
  level: KnowledgeNodeLevel;
  title: string;
  children: TreeNode[];
}
interface Tree {
  roots: TreeNode[];
}

export interface TopicOption {
  id: string;
  title: string;
  level: KnowledgeNodeLevel;
  depth: number;
}

/** Flattens a subject's knowledge map into an indented list of everything below the subject itself. */
export function flattenTopics(roots: TreeNode[]): TopicOption[] {
  const out: TopicOption[] = [];
  const walk = (nodes: TreeNode[], depth: number) => {
    for (const n of nodes) {
      if (n.level === "subject") walk(n.children, depth);
      else {
        out.push({ id: n.id, title: n.title, level: n.level, depth });
        walk(n.children, depth + 1);
      }
    }
  };
  walk(roots, 0);
  return out;
}

export function useTopicOptions(subjectId: string) {
  const tree = useApi<Tree>(
    subjectId ? `/knowledge/subjects/${subjectId}/tree` : null,
  );
  const options = useMemo(
    () => (tree.data ? flattenTopics(tree.data.roots) : []),
    [tree.data],
  );
  return { options, loading: !!subjectId && tree.loading, error: tree.error };
}

/** Pick up to `max` topics from the subject's knowledge map. Choosing none covers the whole subject. */
export function TopicPicker({
  subjectId,
  value,
  onChange,
  max,
}: {
  subjectId: string;
  value: string[];
  onChange: (ids: string[]) => void;
  max: number;
}) {
  const { options, loading, error } = useTopicOptions(subjectId);
  if (!subjectId)
    return (
      <p className="text-sm text-ink-3">
        Choose a subject to pick topics from its knowledge map.
      </p>
    );
  if (loading) return <Skeleton className="h-24" />;
  if (error)
    return (
      <p className="text-sm text-danger-text">
        The topic list couldn’t be loaded: {error.message}
      </p>
    );
  if (options.length === 0)
    return (
      <p className="text-sm text-ink-3">
        This subject has no topics in its knowledge map yet, so questions will
        cover the whole subject.
      </p>
    );
  const full = value.length >= max;
  return (
    <div>
      <div className="max-h-48 space-y-0.5 overflow-y-auto rounded-md border border-line bg-surface-2 p-2">
        {options.map((o) => {
          const checked = value.includes(o.id);
          return (
            <div key={o.id} style={{ paddingLeft: `${o.depth * 16}px` }}>
              <Checkbox
                label={o.title}
                checked={checked}
                disabled={!checked && full}
                onChange={(e) =>
                  onChange(
                    e.target.checked
                      ? [...value, o.id]
                      : value.filter((x) => x !== o.id),
                  )
                }
              />
            </div>
          );
        })}
      </div>
      <p className="mt-1.5 text-xs text-ink-3">
        {value.length === 0
          ? "Nothing selected: questions will cover the whole subject."
          : `${value.length} of ${max} topics selected.`}
        {full ? " That’s the most you can choose." : ""}
      </p>
    </div>
  );
}

/** `datetime-local` wants local time without a zone; the API takes an ISO string. */
export function toLocalInput(iso: string | null | undefined): string {
  if (!iso) return "";
  const d = new Date(iso);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}
