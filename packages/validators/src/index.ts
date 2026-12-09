import { GRIEVANCE_DEFAULTS, RAG_DEFAULTS } from "@acadia/config";
import {
  ASSESSMENT_KINDS,
  ASSESSMENT_STATUSES,
  BLOOM_LEVELS,
  CLUSTER_STATUSES,
  DIFFICULTIES,
  DOCUMENT_TYPES,
  DOCUMENT_VISIBILITIES,
  GRIEVANCE_CATEGORIES,
  GRIEVANCE_STATUSES,
  KNOWLEDGE_NODE_LEVELS,
  PRIORITIES,
  QUESTION_TYPES,
  USER_ROLES,
} from "@acadia/types";
import { z } from "zod";

// ================================================================= common
export const objectId = z.string().regex(/^[a-f\d]{24}$/i, "Invalid id");

export const paginationQuery = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
  q: z.string().trim().max(200).optional(),
  sort: z.string().trim().max(50).optional(),
});
export type PaginationQuery = z.infer<typeof paginationQuery>;

/** A boolean query-string flag. `z.coerce.boolean()` is wrong here: it turns the string "false" into true. */
export const queryBoolean = z.preprocess((v) => (v === "true" || v === "1" ? true : v === "false" || v === "0" ? false : v), z.boolean());

/** Strips control characters (except newline/tab) from free text before storage. */
export const cleanText = (min: number, max: number) =>
  z
    .string()
    // eslint-disable-next-line no-control-regex -- stripping control characters is the point
    .transform((s) => s.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "").trim())
    .pipe(z.string().min(min).max(max));

export const idParam = z.object({ id: objectId });

// ================================================================= users
export const userRole = z.enum(USER_ROLES);

export const adminCreateUser = z.object({
  name: cleanText(2, 100),
  email: z.email().max(200).transform((s) => s.toLowerCase()),
  role: userRole,
  departmentId: objectId.optional(),
  rollNumber: z.string().trim().max(40).optional(),
  /** Optional initial password; if omitted a verification/reset email is sent. */
  password: z.string().min(10).max(128).optional(),
});

export const adminUpdateUser = z
  .object({
    role: userRole.optional(),
    departmentId: objectId.nullable().optional(),
    active: z.boolean().optional(),
  })
  .refine((v) => Object.keys(v).length > 0, "No changes supplied");

export const updateMyProfile = z.object({
  name: cleanText(2, 100).optional(),
  phone: z.string().trim().max(20).optional(),
  semester: z.number().int().min(1).max(12).optional(),
  rollNumber: z.string().trim().max(40).optional(),
  bio: cleanText(0, 500).optional(),
});

// ============================================================ academic structure
export const departmentInput = z.object({ name: cleanText(2, 120), code: z.string().trim().min(2).max(12).toUpperCase() });

export const courseInput = z.object({
  departmentId: objectId,
  name: cleanText(2, 120),
  code: z.string().trim().min(2).max(16).toUpperCase(),
  durationSemesters: z.number().int().min(1).max(16).default(8),
});

export const semesterInput = z.object({
  courseId: objectId,
  number: z.number().int().min(1).max(16),
  academicSession: z.string().trim().regex(/^\d{4}-\d{2,4}$/, "Use a format like 2026-27"),
  startDate: z.coerce.date().optional(),
  endDate: z.coerce.date().optional(),
});

export const subjectInput = z.object({
  courseId: objectId,
  semesterNumber: z.number().int().min(1).max(16),
  name: cleanText(2, 150),
  code: z.string().trim().min(2).max(20).toUpperCase(),
  credits: z.number().min(0).max(12),
  /** Marks split used by the CGPA engine; subjects may be theory/lab. */
  kind: z.enum(["theory", "lab", "project"]).default("theory"),
});

export const enrollmentInput = z.object({
  studentId: z.string().min(1),
  courseId: objectId,
  semesterNumber: z.number().int().min(1).max(16),
  subjectIds: z.array(objectId).min(1).max(30),
});

export const facultyAssignmentInput = z.object({
  facultyId: z.string().min(1),
  subjectId: objectId,
  academicSession: z.string().trim().regex(/^\d{4}-\d{2,4}$/),
});

// =============================================================== documents
export const documentMetadataInput = z.object({
  title: cleanText(2, 200),
  type: z.enum(DOCUMENT_TYPES),
  visibility: z.enum(DOCUMENT_VISIBILITIES),
  departmentId: objectId.optional(),
  courseId: objectId.optional(),
  subjectId: objectId,
  semesterNumber: z.coerce.number().int().min(1).max(16).optional(),
  topic: cleanText(0, 150).optional(),
  description: cleanText(0, 1000).optional(),
});
export type DocumentMetadataInput = z.infer<typeof documentMetadataInput>;

export const documentUpdateInput = documentMetadataInput.partial().refine((v) => Object.keys(v).length > 0, "No changes supplied");

export const documentListQuery = paginationQuery.extend({
  subjectId: objectId.optional(),
  courseId: objectId.optional(),
  type: z.enum(DOCUMENT_TYPES).optional(),
  status: z.enum(["uploaded", "queued", "processing", "ready", "failed"]).optional(),
});

// ================================================================= copilot
export const askQuestionInput = z.object({
  conversationId: objectId.optional(),
  question: z
    .string()
    .transform((s) => s.trim())
    .pipe(z.string().min(3, "Ask a complete question").max(RAG_DEFAULTS.maxQuestionChars)),
  subjectId: objectId.optional(),
  stream: z.boolean().default(true),
});
export type AskQuestionInput = z.infer<typeof askQuestionInput>;

export const copilotFeedbackInput = z.object({
  rating: z.enum(["up", "down"]),
  comment: cleanText(0, 500).optional(),
});

// ============================================================== assessments
export const generateAssessmentInput = z.object({
  title: cleanText(3, 150),
  kind: z.enum(ASSESSMENT_KINDS).default("quiz"),
  subjectId: objectId,
  nodeIds: z.array(objectId).max(10).default([]),
  topicText: cleanText(0, 200).optional(),
  difficulty: z.enum(DIFFICULTIES).default("medium"),
  questionType: z.enum(QUESTION_TYPES).default("mcq"),
  bloomLevels: z.array(z.enum(BLOOM_LEVELS)).min(1).max(6).default(["remember", "understand", "apply"]),
  questionCount: z.number().int().min(1).max(20).default(5),
  durationMinutes: z.number().int().min(1).max(240).optional(),
});
export type GenerateAssessmentInput = z.infer<typeof generateAssessmentInput>;

export const questionEditInput = z.object({
  prompt: cleanText(10, 1000).optional(),
  options: z.array(cleanText(1, 400)).length(4).optional(),
  correctIndex: z.number().int().min(0).max(3).optional(),
  explanation: cleanText(0, 1000).optional(),
  bloomLevel: z.enum(BLOOM_LEVELS).optional(),
  difficulty: z.enum(DIFFICULTIES).optional(),
  nodeIds: z.array(objectId).max(5).optional(),
  modelAnswer: cleanText(0, 2000).optional(),
  approved: z.boolean().optional(),
});

export const assessmentUpdateInput = z.object({
  title: cleanText(3, 150).optional(),
  durationMinutes: z.number().int().min(1).max(240).nullable().optional(),
  showAnswersAfterSubmit: z.boolean().optional(),
  status: z.enum(["draft", "published", "archived"]).optional(),
  dueAt: z.coerce.date().nullable().optional(),
});

export const assessmentListQuery = paginationQuery.extend({
  subjectId: objectId.optional(),
  status: z.enum(ASSESSMENT_STATUSES).optional(),
});

export const saveResponsesInput = z.object({
  responses: z
    .array(
      z.object({
        questionId: objectId,
        /** MCQ: selected option index. Viva/concept: free-text answer. */
        selectedIndex: z.number().int().min(0).max(3).optional(),
        answerText: cleanText(0, 4000).optional(),
      }),
    )
    .max(100),
});

export const generatePracticeInput = z.object({
  subjectId: objectId,
  nodeIds: z.array(objectId).max(5).default([]),
  questionCount: z.number().int().min(3).max(10).default(5),
  difficulty: z.enum(DIFFICULTIES).default("medium"),
});

// ============================================================== grievances
export const grievanceSubmitInput = z.object({
  description: cleanText(GRIEVANCE_DEFAULTS.minDescriptionChars, GRIEVANCE_DEFAULTS.maxDescriptionChars),
  location: cleanText(0, 120).optional(),
  departmentId: objectId.optional(),
});

export const grievanceListQuery = paginationQuery.extend({
  status: z.enum(GRIEVANCE_STATUSES).optional(),
  category: z.enum(GRIEVANCE_CATEGORIES).optional(),
  priority: z.enum(PRIORITIES).optional(),
  clusterId: objectId.optional(),
  mine: queryBoolean.optional(),
});

export const grievanceReclassifyInput = z.object({
  category: z.enum(GRIEVANCE_CATEGORIES),
  priority: z.enum(PRIORITIES),
  note: cleanText(0, 500).optional(),
});

export const grievanceStatusInput = z.object({
  status: z.enum(GRIEVANCE_STATUSES),
  note: cleanText(0, 1000).optional(),
});

export const grievanceAssignInput = z.object({
  assignedTo: z.string().min(1).optional(),
  assignedDepartment: cleanText(0, 120).optional(),
  note: cleanText(0, 500).optional(),
});

export const grievanceRespondInput = z.object({
  message: cleanText(2, 2000),
  visibleToStudent: z.boolean().default(true),
});

export const clusterDecisionInput = z.object({
  action: z.enum(["approve", "reject", "resolve", "reopen"]),
  title: cleanText(3, 160).optional(),
  note: cleanText(0, 500).optional(),
});

export const clusterMergeInput = z.object({
  clusterIds: z.array(objectId).min(2).max(10),
  title: cleanText(3, 160).optional(),
});

export const clusterSplitInput = z.object({
  /** Grievances to remove from the cluster into a new one (or detach if `detachOnly`). */
  grievanceIds: z.array(objectId).min(1).max(100),
  detachOnly: z.boolean().default(false),
});

export const clusterListQuery = paginationQuery.extend({ status: z.enum(CLUSTER_STATUSES).optional() });

// =========================================================== digital twin
const gradeScaleBand = z.object({
  minPercent: z.number().min(0).max(100),
  letter: z.string().min(1).max(3),
  points: z.number().min(0).max(10),
});

export const institutionSettingsInput = z.object({
  attendanceThresholdPercent: z.number().min(0).max(100).optional(),
  attendanceWarnMarginPercent: z.number().min(0).max(30).optional(),
  gradeScale: z.array(gradeScaleBand).min(2).max(15).optional(),
  passGradePoints: z.number().min(0).max(10).optional(),
  aiRetentionDays: z.number().int().min(1).max(365).optional(),
});

export const simulationSubjectInput = z.object({
  subjectId: objectId.optional(),
  name: cleanText(1, 150),
  credits: z.number().min(0).max(12),
  /** Either a percentage mark or a grade letter (exactly one of them). */
  expectedPercent: z.number().min(0).max(100).optional(),
  expectedGrade: z.string().trim().min(1).max(3).optional(),
});

export const cgpaSimulationInput = z.object({
  scenarios: z
    .array(
      z.object({
        name: cleanText(1, 60),
        subjects: z.array(simulationSubjectInput).min(1).max(20),
      }),
    )
    .min(1)
    .max(5),
});
export type CgpaSimulationInput = z.infer<typeof cgpaSimulationInput>;

const academicSession = z.string().trim().regex(/^\d{4}-\d{2,4}$/, "Use a format like 2026-27");

/** Results are entered by the institution (admin), never self-reported. Grades are derived server-side from the percentage. */
export const academicRecordsInput = z.object({
  academicSession,
  entries: z.array(z.object({ subjectId: objectId, percent: z.number().min(0).max(100) })).min(1).max(30),
});

export const attendanceEntriesInput = z.object({
  academicSession: academicSession.optional(),
  entries: z
    .array(
      z
        .object({ studentId: z.string().min(1).max(64), attended: z.number().int().min(0).max(1000), total: z.number().int().min(0).max(1000) })
        .refine((e) => e.attended <= e.total, "attended cannot exceed total classes"),
    )
    .min(1)
    .max(500),
});

export const targetCgpaInput = z.object({
  targetCgpa: z.number().min(0).max(10),
  upcomingCredits: z.number().positive().max(60),
});

export const saveScenarioInput = z.object({
  name: cleanText(1, 60),
  semesterNumber: z.number().int().min(1).max(16).optional(),
  subjects: z.array(simulationSubjectInput).min(1).max(20),
});

export const placementStudentListQuery = paginationQuery.extend({
  band: z.string().trim().max(40).optional(),
  minScore: z.coerce.number().min(0).max(100).optional(),
  maxScore: z.coerce.number().min(0).max(100).optional(),
  departmentId: objectId.optional(),
  roleKey: z.string().trim().max(60).optional(),
  sort: z.enum(["score_desc", "score_asc", "name"]).default("score_desc"),
});

export const attendanceAdvisorQuery = z.object({
  /** Planned remaining classes per subject (unknown unless the student supplies it). */
  remainingClasses: z.coerce.number().int().min(0).max(500).optional(),
  targetPercent: z.coerce.number().min(1).max(100).optional(),
});

export const placementProfileInput = z.object({
  targetRoleKey: z.string().trim().min(2).max(60).optional(),
  skills: z
    .array(z.object({ name: cleanText(1, 80), level: z.number().int().min(0).max(5) }))
    .max(60)
    .optional(),
  certifications: z
    .array(z.object({ name: cleanText(2, 150), issuer: cleanText(0, 120).optional(), year: z.number().int().min(2000).max(2100).optional() }))
    .max(30)
    .optional(),
  projects: z
    .array(z.object({ title: cleanText(2, 150), description: cleanText(0, 800).optional(), techStack: z.array(cleanText(1, 40)).max(15).default([]), url: z.url().optional() }))
    .max(20)
    .optional(),
  experienceMonths: z.number().int().min(0).max(240).optional(),
  dsaLevel: z.number().int().min(0).max(5).optional(),
  communicationLevel: z.number().int().min(0).max(5).optional(),
});

export const skillProfileInput = z.object({
  key: z.string().trim().regex(/^[a-z0-9_]{3,40}$/),
  title: cleanText(2, 80),
  description: cleanText(0, 400).default(""),
  skills: z
    .array(
      z.object({
        skill: cleanText(2, 80),
        required: z.number().int().min(1).max(5),
        weight: z.number().int().min(1).max(5),
        category: z.enum(["core_cs", "programming", "web", "data", "tools", "soft"]),
        resources: z.array(cleanText(2, 150)).max(10).default([]),
      }),
    )
    .min(1)
    .max(40),
});

// ======================================================= AI output schemas
/**
 * Model output is untrusted. These schemas are what the AI services parse *into*;
 * anything that fails is rejected or retried, never saved.
 */
export const llmMcqQuestion = z
  .object({
    question: z.string().trim().min(15).max(600),
    options: z.array(z.string().trim().min(1).max(300)).length(4),
    correctIndex: z.number().int().min(0).max(3),
    explanation: z.string().trim().min(10).max(800),
    bloomLevel: z.enum(BLOOM_LEVELS),
    difficulty: z.enum(DIFFICULTIES).optional(),
    topic: z.string().trim().max(150).optional(),
  })
  .superRefine((q, ctx) => {
    const norm = q.options.map((o) => o.toLowerCase().replace(/\s+/g, " "));
    if (new Set(norm).size !== norm.length) {
      ctx.addIssue({ code: "custom", message: "Options must be distinct", path: ["options"] });
    }
    if (/\b(all|none) of the above\b/i.test(q.options.join(" "))) {
      ctx.addIssue({ code: "custom", message: "'All/none of the above' options are not allowed", path: ["options"] });
    }
  });
export const llmMcqOutput = z.object({ questions: z.array(llmMcqQuestion).min(1).max(25) });
export type LlmMcqOutput = z.infer<typeof llmMcqOutput>;

export const llmVivaQuestion = z.object({
  question: z.string().trim().min(15).max(500),
  modelAnswer: z.string().trim().min(20).max(1500),
  bloomLevel: z.enum(BLOOM_LEVELS),
  difficulty: z.enum(DIFFICULTIES).optional(),
  followUps: z.array(z.string().trim().min(5).max(300)).max(3).default([]),
  topic: z.string().trim().max(150).optional(),
});
export const llmVivaOutput = z.object({ questions: z.array(llmVivaQuestion).min(1).max(25) });
export type LlmVivaOutput = z.infer<typeof llmVivaOutput>;

export const llmGrievanceClassification = z.object({
  category: z.enum(GRIEVANCE_CATEGORIES),
  summary: z.string().trim().min(5).max(300),
  priority: z.enum(PRIORITIES),
  department: z.string().trim().max(120).optional(),
  keywords: z.array(z.string().trim().min(1).max(40)).max(8).default([]),
  location: z.string().trim().max(120).optional(),
  /** 0..1 self-reported uncertainty; low values route to manual review. */
  confidence: z.number().min(0).max(1),
  rationale: z.string().trim().max(400).optional(),
});
export type LlmGrievanceClassification = z.infer<typeof llmGrievanceClassification>;

export const llmClusterSummary = z.object({
  title: z.string().trim().min(5).max(120),
  summary: z.string().trim().min(10).max(600),
  insights: z.array(z.string().trim().min(5).max(300)).max(5).default([]),
});
export type LlmClusterSummary = z.infer<typeof llmClusterSummary>;

export const llmKnowledgeMap = z.object({
  modules: z
    .array(
      z.object({
        title: z.string().trim().min(2).max(150),
        topics: z
          .array(
            z.object({
              title: z.string().trim().min(2).max(150),
              subtopics: z.array(z.string().trim().min(2).max(150)).max(12).default([]),
            }),
          )
          .max(25),
      }),
    )
    .min(1)
    .max(30),
});
export type LlmKnowledgeMap = z.infer<typeof llmKnowledgeMap>;

// ================================================================ knowledge
export const knowledgeNodeInput = z.object({
  subjectId: objectId,
  parentId: objectId.nullable().default(null),
  level: z.enum(KNOWLEDGE_NODE_LEVELS),
  title: cleanText(2, 150),
  summary: cleanText(0, 500).optional(),
});

export const knowledgeNodeUpdate = z.object({
  title: cleanText(2, 150).optional(),
  summary: cleanText(0, 500).optional(),
  parentId: objectId.nullable().optional(),
});

/** Extracts the first JSON object from model text (models sometimes wrap it in prose/fences). */
export function extractJsonObject(text: string): unknown {
  const fenced = /```(?:json)?\s*([\s\S]*?)```/i.exec(text);
  const candidate = (fenced?.[1] ?? text).trim();
  const start = candidate.indexOf("{");
  const end = candidate.lastIndexOf("}");
  if (start === -1 || end === -1 || end <= start) throw new Error("No JSON object found in model output");
  return JSON.parse(candidate.slice(start, end + 1));
}
