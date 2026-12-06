/**
 * Shared domain vocabulary for AcadiaSphere.
 * Enumerations are declared as `as const` tuples so that Zod schemas, Mongoose
 * schemas and TypeScript unions are all derived from a single source of truth.
 */

// identity
export const USER_ROLES = [
  "student",
  "faculty",
  "institution_admin",
  "placement_officer",
] as const;
export type UserRole = (typeof USER_ROLES)[number];

/** The identity the backend attaches to every authenticated request. */
export interface Actor {
  /** Better Auth user id (string form of the auth `_id`). */
  id: string;
  role: UserRole;
  email: string;
  name: string;
  departmentId?: string;
}

// documents
export const DOCUMENT_TYPES = [
  "syllabus",
  "lecture_notes",
  "study_material",
  "lab_manual",
  "pyq",
  "other",
] as const;
export type DocumentType = (typeof DOCUMENT_TYPES)[number];

/**
 * Who may read a document (and therefore who may have its chunks retrieved):
 * - institution: every authenticated user of the institution
 * - department: users whose department matches the document department
 * - course: students enrolled in (or faculty assigned to) the course
 * - subject: students enrolled in (or faculty assigned to) the subject
 * - staff_only: faculty and administrators only (never students)
 */
export const DOCUMENT_VISIBILITIES = [
  "institution",
  "department",
  "course",
  "subject",
  "staff_only",
] as const;
export type DocumentVisibility = (typeof DOCUMENT_VISIBILITIES)[number];

export const PROCESSING_STATUSES = [
  "uploaded",
  "queued",
  "processing",
  "ready",
  "failed",
  "deleting",
] as const;
export type ProcessingStatus = (typeof PROCESSING_STATUSES)[number];

export const ALLOWED_DOCUMENT_MIME_TYPES = [
  "application/pdf",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  "text/plain",
  "text/markdown",
] as const;

// knowledge map
export const KNOWLEDGE_NODE_LEVELS = [
  "subject",
  "module",
  "topic",
  "subtopic",
] as const;
export type KnowledgeNodeLevel = (typeof KNOWLEDGE_NODE_LEVELS)[number];

export const KNOWLEDGE_NODE_SOURCES = [
  "extracted",
  "ai_suggested",
  "faculty",
] as const;
export type KnowledgeNodeSource = (typeof KNOWLEDGE_NODE_SOURCES)[number];

// assessments
export const BLOOM_LEVELS = [
  "remember",
  "understand",
  "apply",
  "analyze",
  "evaluate",
  "create",
] as const;
export type BloomLevel = (typeof BLOOM_LEVELS)[number];

export const QUESTION_TYPES = ["mcq", "viva", "concept"] as const;
export type QuestionType = (typeof QUESTION_TYPES)[number];

export const DIFFICULTIES = ["easy", "medium", "hard"] as const;
export type Difficulty = (typeof DIFFICULTIES)[number];

export const ASSESSMENT_KINDS = [
  "quiz",
  "practice",
  "viva",
  "assignment",
] as const;
export type AssessmentKind = (typeof ASSESSMENT_KINDS)[number];

export const ASSESSMENT_STATUSES = [
  "generating",
  "draft",
  "published",
  "archived",
  "failed",
] as const;
export type AssessmentStatus = (typeof ASSESSMENT_STATUSES)[number];

export const ATTEMPT_STATUSES = [
  "in_progress",
  "submitted",
  "expired",
] as const;
export type AttemptStatus = (typeof ATTEMPT_STATUSES)[number];

// grievances
export const GRIEVANCE_CATEGORIES = [
  "hostel",
  "mess",
  "academic",
  "transport",
  "finance",
  "infrastructure",
  "it_network",
  "other",
] as const;
export type GrievanceCategory = (typeof GRIEVANCE_CATEGORIES)[number];

export const PRIORITIES = ["high", "medium", "low"] as const;
export type Priority = (typeof PRIORITIES)[number];

export const GRIEVANCE_STATUSES = [
  "submitted",
  "pending_review",
  "approved",
  "reclassified",
  "assigned",
  "in_progress",
  "resolved",
  "rejected",
  "closed",
] as const;
export type GrievanceStatus = (typeof GRIEVANCE_STATUSES)[number];

export const CLUSTER_STATUSES = [
  "suggested",
  "approved",
  "rejected",
  "in_progress",
  "resolved",
] as const;
export type ClusterStatus = (typeof CLUSTER_STATUSES)[number];

export const AI_ANALYSIS_STATUSES = [
  "pending",
  "completed",
  "failed",
  "overridden",
] as const;
export type AiAnalysisStatus = (typeof AI_ANALYSIS_STATUSES)[number];

// academic / twin
export const RISK_LEVELS = ["none", "low", "medium", "high"] as const;
export type RiskLevel = (typeof RISK_LEVELS)[number];

export const RISK_KINDS = [
  "attendance_shortage",
  "low_subject_performance",
  "repeated_weak_topics",
  "backlog_indicator",
  "declining_performance",
] as const;
export type RiskKind = (typeof RISK_KINDS)[number];

/** Whether a figure came from a transparent formula or from a trained model. */
export const PREDICTION_SOURCES = [
  "deterministic_rule",
  "configurable_score",
  "ml_model",
] as const;
export type PredictionSource = (typeof PREDICTION_SOURCES)[number];

export const PROFICIENCY_LEVELS = [0, 1, 2, 3, 4, 5] as const;
export type ProficiencyLevel = (typeof PROFICIENCY_LEVELS)[number];

// queues
export const QUEUE_NAMES = {
  documentIngestion: "document-ingestion",
  documentCleanup: "document-cleanup",
  assessmentGeneration: "assessment-generation",
  grievanceAnalysis: "grievance-analysis",
  grievanceClustering: "grievance-clustering",
  analytics: "analytics-processing",
  email: "email-notifications",
} as const;
export type QueueName = (typeof QUEUE_NAMES)[keyof typeof QUEUE_NAMES];

export const JOB_STATUSES = [
  "queued",
  "active",
  "completed",
  "failed",
  "retrying",
] as const;
export type JobStatus = (typeof JOB_STATUSES)[number];

// misc
export const NOTIFICATION_KINDS = [
  "document_ready",
  "document_failed",
  "assessment_published",
  "assessment_ready_for_review",
  "grievance_update",
  "grievance_assigned",
  "cluster_suggested",
  "risk_alert",
  "system",
] as const;
export type NotificationKind = (typeof NOTIFICATION_KINDS)[number];

/** Uniform JSON envelope returned by every API endpoint. */
export interface ApiSuccess<T> {
  ok: true;
  data: T;
  meta?: PageMeta;
  requestId?: string;
}
export interface ApiFailure {
  ok: false;
  error: { code: string; message: string; details?: unknown };
  requestId?: string;
}
export type ApiResponse<T> = ApiSuccess<T> | ApiFailure;

export interface PageMeta {
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
}

/** A citation attached to a grounded Copilot answer. */
export interface Citation {
  /** 1-based marker used in the answer text, e.g. [1]. */
  marker: number;
  documentId: string;
  chunkId: string;
  documentTitle: string;
  page?: number;
  section?: string;
  /** Short verbatim excerpt from the retrieved chunk (never model-generated). */
  excerpt: string;
  score: number;
}
