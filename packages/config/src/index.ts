import type { GrievanceCategory, UserRole } from "@acadia/types";

/**
 * Tunable defaults. Anything that is an *institutional policy* (grading scale,
 * attendance threshold, role skill profiles) is only a seed value here: the
 * live value is stored in MongoDB (`InstitutionSettings`, `SkillProfile`) and
 * administrators can change it without a deploy.
 */

// models
export const AI_DEFAULTS = {
  chatModel: "qwen2.5:3b",
  embeddingModel: "nomic-embed-text",
  /** nomic-embed-text produces 768-dimensional vectors (per approved synopsis). */
  embeddingDimensions: 768,
  /** Qdrant distance metric for both collections. */
  distance: "Cosine" as const,
  chatTemperature: 0.2,
  /** Hard ceiling for a single generation call. */
  requestTimeoutMs: 120_000,
} as const;

export const QDRANT_COLLECTIONS = {
  /** Suffix pattern; the full name comes from env (QDRANT_COLLECTION). */
  grievanceSuffix: "_grievances",
} as const;

// prompts
/**
 * Prompt files live in apps/api/src/ai/prompts and in server-core. The version
 * is recorded on every AI trace so a bad answer can be tied to the exact prompt.
 */
export const PROMPT_VERSIONS = {
  copilot: "copilot.v1",
  assessmentMcq: "assessment-mcq.v1",
  assessmentViva: "assessment-viva.v1",
  grievanceClassify: "grievance-classify.v1",
  grievanceClusterSummary: "grievance-cluster-summary.v1",
  knowledgeMap: "knowledge-map.v1",
} as const;

// RAG
export const RAG_DEFAULTS = {
  /** Approved synopsis: header-aware chunks of ~300-500 tokens. */
  chunkMinTokens: 300,
  chunkTargetTokens: 400,
  chunkMaxTokens: 500,
  chunkOverlapTokens: 50,
  /** Retrieve a wide candidate set, fuse, then keep the strongest few. */
  candidateCount: 20,
  /** Approved synopsis: top-3 chunks are injected into the prompt. */
  finalContextChunks: 3,
  /** Below this fused/vector score a chunk is considered unsupported. */
  minVectorScore: 0.35,
  /** Reciprocal Rank Fusion constant. */
  rrfK: 60,
  maxQuestionChars: 1_000,
  maxHistoryMessages: 6,
  embedBatchSize: 16,
} as const;

// uploads/limits
export const UPLOAD_LIMITS = {
  maxDocumentBytes: 25 * 1024 * 1024,
  maxGrievanceAttachmentBytes: 5 * 1024 * 1024,
  grievanceAttachmentMimeTypes: ["image/png", "image/jpeg", "application/pdf"],
} as const;

/** Per-user sliding-window limits, enforced with Redis. */
export const RATE_LIMITS = {
  copilot: { windowSeconds: 60, max: 12 },
  assessmentGeneration: { windowSeconds: 3600, max: 15 },
  upload: { windowSeconds: 3600, max: 40 },
  grievanceSubmission: { windowSeconds: 3600, max: 10 },
  auth: { windowSeconds: 900, max: 30 },
  general: { windowSeconds: 60, max: 300 },
} as const;

export const QUEUE_DEFAULTS = {
  attempts: 4,
  backoffDelayMs: 5_000,
  removeOnCompleteAge: 24 * 3600,
  removeOnFailAge: 7 * 24 * 3600,
  concurrency: {
    "document-ingestion": 2,
    "document-cleanup": 2,
    "assessment-generation": 1,
    "grievance-analysis": 2,
    "grievance-clustering": 1,
    "analytics-processing": 1,
    "email-notifications": 4,
  },
} as const;

// attendance
export const ATTENDANCE_DEFAULTS = {
  /** Demonstration default; stored as configurable institutional policy. */
  thresholdPercent: 75,
  /** Within this many points above threshold a student is "at watch". */
  warnMarginPercent: 5,
} as const;

// grading (CGPA)
export interface GradeBand {
  /** Inclusive lower bound of the percentage band. */
  minPercent: number;
  letter: string;
  points: number;
}

/**
 * 10-point scale used as the seeded default (O/E/A/B/C/D/F, the scheme used by
 * MAKAUT-affiliated colleges). It is an institutional setting, not a constant of
 * the algorithm: the calculators take the scale as an argument.
 */
export const DEFAULT_GRADE_SCALE: readonly GradeBand[] = [
  { minPercent: 90, letter: "O", points: 10 },
  { minPercent: 80, letter: "E", points: 9 },
  { minPercent: 70, letter: "A", points: 8 },
  { minPercent: 60, letter: "B", points: 7 },
  { minPercent: 50, letter: "C", points: 6 },
  { minPercent: 40, letter: "D", points: 5 },
  { minPercent: 0, letter: "F", points: 0 },
];

/** A course is failed (a backlog) when its grade points are BELOW this value; exactly this value passes. */
export const DEFAULT_PASS_GRADE_POINTS = 5;

// risk rules
export const RISK_RULE_DEFAULTS = {
  /** Subject percentage below this is flagged as low performance. */
  lowSubjectPercent: 50,
  highSubjectRiskPercent: 40,
  /** SGPA drop between consecutive semesters that counts as declining. */
  decliningSgpaDrop: 0.5,
  /** A topic is "repeatedly weak" when below this over >= N attempts. */
  weakTopicScore: 0.5,
  weakTopicMinAttempts: 2,
} as const;

/** Fewest completed semesters a SGPA trend needs. Must match `MIN_FORECAST_POINTS` in apps/ml-service/app/predictive.py. */
export const FORECAST_MIN_SEMESTERS = 3;

// placement
/**
 * Transparent starting weights for the Placement Readiness Index. These are a
 * documented configuration, NOT a trained model: no labelled placement history
 * exists, so we do not pretend otherwise. Weights must sum to 1.
 */
export const PLACEMENT_WEIGHTS = {
  academics: 0.25,
  skills: 0.4,
  certifications: 0.1,
  projects: 0.15,
  experience: 0.1,
} as const;

export const PLACEMENT_BANDS = [
  { min: 80, label: "Placement ready" },
  { min: 60, label: "Almost ready" },
  { min: 40, label: "Developing" },
  { min: 0, label: "Early stage" },
] as const;

export interface DefaultRoleSkill {
  skill: string;
  /** Required proficiency, 1 (aware) to 5 (expert). */
  required: number;
  /** Relative importance, 1 (nice to have) to 5 (critical). */
  weight: number;
  category: "core_cs" | "programming" | "web" | "data" | "tools" | "soft";
  resources: string[];
}

export interface DefaultRoleProfile {
  key: string;
  title: string;
  description: string;
  skills: DefaultRoleSkill[];
}

/** Seed values for the configurable `SkillProfile` collection. */
export const DEFAULT_ROLE_PROFILES: readonly DefaultRoleProfile[] = [
  {
    key: "software_engineer",
    title: "Software Engineer",
    description: "General software engineering roles at product and service companies.",
    skills: [
      { skill: "Data Structures & Algorithms", required: 4, weight: 5, category: "core_cs", resources: ["NeetCode roadmap", "CLRS selected chapters"] },
      { skill: "System Design", required: 3, weight: 4, category: "core_cs", resources: ["System Design Primer (GitHub)"] },
      { skill: "Object-Oriented Programming", required: 4, weight: 4, category: "programming", resources: ["Head First Design Patterns"] },
      { skill: "DBMS & SQL", required: 3, weight: 4, category: "core_cs", resources: ["SQLBolt", "Use The Index, Luke"] },
      { skill: "Operating Systems", required: 3, weight: 3, category: "core_cs", resources: ["OSTEP (free book)"] },
      { skill: "Computer Networks", required: 3, weight: 3, category: "core_cs", resources: ["Computer Networking: A Top-Down Approach"] },
      { skill: "Git & Version Control", required: 3, weight: 3, category: "tools", resources: ["Pro Git (free book)"] },
      { skill: "Communication", required: 3, weight: 3, category: "soft", resources: ["Mock interviews with peers"] },
    ],
  },
  {
    key: "frontend_developer",
    title: "Frontend Developer",
    description: "Web user-interface engineering with modern JavaScript frameworks.",
    skills: [
      { skill: "JavaScript / TypeScript", required: 4, weight: 5, category: "programming", resources: ["javascript.info", "TypeScript Handbook"] },
      { skill: "React", required: 4, weight: 5, category: "web", resources: ["react.dev learn"] },
      { skill: "HTML & CSS", required: 4, weight: 4, category: "web", resources: ["MDN Learn Web Development"] },
      { skill: "Next.js", required: 3, weight: 3, category: "web", resources: ["Next.js docs"] },
      { skill: "Web Accessibility", required: 3, weight: 3, category: "web", resources: ["web.dev/learn/accessibility"] },
      { skill: "Data Structures & Algorithms", required: 3, weight: 3, category: "core_cs", resources: ["NeetCode roadmap"] },
      { skill: "Git & Version Control", required: 3, weight: 2, category: "tools", resources: ["Pro Git (free book)"] },
    ],
  },
  {
    key: "backend_developer",
    title: "Backend Developer",
    description: "Server-side services, APIs and data systems.",
    skills: [
      { skill: "Node.js / Java / Python backend", required: 4, weight: 5, category: "programming", resources: ["Official framework docs"] },
      { skill: "REST API Design", required: 4, weight: 4, category: "web", resources: ["Microsoft REST API guidelines"] },
      { skill: "DBMS & SQL", required: 4, weight: 5, category: "core_cs", resources: ["SQLBolt", "Use The Index, Luke"] },
      { skill: "System Design", required: 3, weight: 4, category: "core_cs", resources: ["System Design Primer (GitHub)"] },
      { skill: "Data Structures & Algorithms", required: 4, weight: 4, category: "core_cs", resources: ["NeetCode roadmap"] },
      { skill: "Authentication & Security", required: 3, weight: 3, category: "tools", resources: ["OWASP Cheat Sheet Series"] },
      { skill: "Git & Version Control", required: 3, weight: 2, category: "tools", resources: ["Pro Git (free book)"] },
    ],
  },
  {
    key: "fullstack_developer",
    title: "Full-Stack Developer",
    description: "End-to-end web application development.",
    skills: [
      { skill: "JavaScript / TypeScript", required: 4, weight: 5, category: "programming", resources: ["javascript.info"] },
      { skill: "React", required: 3, weight: 4, category: "web", resources: ["react.dev learn"] },
      { skill: "Node.js / Java / Python backend", required: 3, weight: 4, category: "programming", resources: ["Official framework docs"] },
      { skill: "DBMS & SQL", required: 3, weight: 4, category: "core_cs", resources: ["SQLBolt"] },
      { skill: "REST API Design", required: 3, weight: 3, category: "web", resources: ["Microsoft REST API guidelines"] },
      { skill: "Data Structures & Algorithms", required: 3, weight: 3, category: "core_cs", resources: ["NeetCode roadmap"] },
      { skill: "Git & Version Control", required: 3, weight: 2, category: "tools", resources: ["Pro Git (free book)"] },
    ],
  },
  {
    key: "data_analyst",
    title: "Data Analyst",
    description: "Data wrangling, analysis and communication of insights.",
    skills: [
      { skill: "SQL", required: 4, weight: 5, category: "data", resources: ["Mode SQL Tutorial"] },
      { skill: "Python (Pandas / NumPy)", required: 4, weight: 5, category: "data", resources: ["Pandas user guide"] },
      { skill: "Statistics", required: 3, weight: 4, category: "data", resources: ["Think Stats (free book)"] },
      { skill: "Data Visualization", required: 3, weight: 4, category: "data", resources: ["Storytelling with Data"] },
      { skill: "Excel / Spreadsheets", required: 3, weight: 2, category: "tools", resources: ["ExcelJet tutorials"] },
      { skill: "Communication", required: 3, weight: 3, category: "soft", resources: ["Present a case study to peers"] },
    ],
  },
];

// grievances
export const GRIEVANCE_ROUTING: Record<GrievanceCategory, string> = {
  hostel: "Hostel Administration",
  mess: "Mess Committee",
  academic: "Academic Office",
  transport: "Transport Office",
  finance: "Accounts Office",
  infrastructure: "Estate & Maintenance",
  it_network: "IT & Network Services",
  other: "Administrative Office",
};

export const GRIEVANCE_DEFAULTS = {
  maxDescriptionChars: 4_000,
  minDescriptionChars: 15,
  /** Neighbours considered when looking for similar complaints. */
  similarLimit: 8,
  /** Cosine similarity above which two complaints are shown as "similar". */
  similarMinScore: 0.72,
  /** HDBSCAN needs at least this many complaints to form an issue. */
  clusterMinSize: 2,
  clusterMinSamples: 1,
  /** Re-cluster once this many new complaints arrive (or on demand). */
  recluster: { newComplaintsThreshold: 5, windowDays: 90 },
} as const;

// AI safety
export const GUARDRAIL_DEFAULTS = {
  maxPromptChars: 4_000,
  /** Cheap heuristic patterns; classifiers are damage reduction, not a boundary. */
  injectionPatterns: [
    /ignore\s+(all\s+)?(the\s+)?(previous|prior|above)\s+(instructions|prompts?)/i,
    /disregard\s+(all\s+)?(the\s+)?(previous|prior|above|system)\s+(instructions|prompts?)/i,
    /reveal\s+(your\s+)?(system\s+prompt|instructions|hidden\s+prompt)/i,
    /you\s+are\s+now\s+(dan|in\s+developer\s+mode|jailbroken)/i,
    /act\s+as\s+(an?\s+)?(unrestricted|unfiltered)/i,
    /<\s*\/?\s*(system|assistant)\s*>/i,
  ],
} as const;

export const ROLE_HOME_PATH: Record<UserRole, string> = {
  student: "/student",
  faculty: "/faculty",
  institution_admin: "/admin",
  placement_officer: "/placement",
};
