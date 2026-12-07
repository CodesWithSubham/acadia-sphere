type QueryParams = Record<string, string | number | boolean | undefined | null>;

/**
 * Centralized, domain-categorized React Query key factory.
 * Follows TanStack Query's official hierarchical key pattern for targeted invalidation.
 */
export const queryKeys = {
  auth: {
    all: ["auth"] as const,
    publicConfig: () => [...queryKeys.auth.all, "public-config"] as const,
  },
  notifications: {
    all: ["notifications"] as const,
    list: (params?: QueryParams) => [...queryKeys.notifications.all, "list", params ?? {}] as const,
  },
  academics: {
    all: ["academics"] as const,
    departments: () => [...queryKeys.academics.all, "departments"] as const,
    courses: (params?: QueryParams) => [...queryKeys.academics.all, "courses", params ?? {}] as const,
    subjects: (params?: QueryParams) => [...queryKeys.academics.all, "subjects", params ?? {}] as const,
    sessions: () => [...queryKeys.academics.all, "sessions"] as const,
    enrolments: (params?: QueryParams) => [...queryKeys.academics.all, "enrolments", params ?? {}] as const,
    teaching: (params?: QueryParams) => [...queryKeys.academics.all, "teaching", params ?? {}] as const,
  },
  documents: {
    all: ["documents"] as const,
    list: (params?: QueryParams) => [...queryKeys.documents.all, "list", params ?? {}] as const,
    detail: (id: string) => [...queryKeys.documents.all, "detail", id] as const,
  },
  knowledge: {
    all: ["knowledge"] as const,
    map: (subjectId: string) => [...queryKeys.knowledge.all, "map", subjectId] as const,
  },
  copilot: {
    all: ["copilot"] as const,
    conversations: (params?: QueryParams) => [...queryKeys.copilot.all, "conversations", params ?? {}] as const,
    conversation: (id: string) => [...queryKeys.copilot.all, "conversation", id] as const,
    suggestions: (subjectId?: string) => [...queryKeys.copilot.all, "suggestions", subjectId ?? "all"] as const,
  },
  assessments: {
    all: ["assessments"] as const,
    list: (params?: QueryParams) => [...queryKeys.assessments.all, "list", params ?? {}] as const,
    detail: (id: string) => [...queryKeys.assessments.all, "detail", id] as const,
    attempt: (id: string, attemptId: string) => [...queryKeys.assessments.all, "attempt", id, attemptId] as const,
    diagnostics: (params?: QueryParams) => [...queryKeys.assessments.all, "diagnostics", params ?? {}] as const,
    mastery: (params?: QueryParams) => [...queryKeys.assessments.all, "mastery", params ?? {}] as const,
  },
  grievances: {
    all: ["grievances"] as const,
    list: (params?: QueryParams) => [...queryKeys.grievances.all, "list", params ?? {}] as const,
    detail: (id: string) => [...queryKeys.grievances.all, "detail", id] as const,
    issues: (params?: QueryParams) => [...queryKeys.grievances.all, "issues", params ?? {}] as const,
    issue: (id: string) => [...queryKeys.grievances.all, "issue", id] as const,
    overview: () => [...queryKeys.grievances.all, "overview"] as const,
  },
  students: {
    all: ["students"] as const,
    list: (params?: QueryParams) => [...queryKeys.students.all, "list", params ?? {}] as const,
    detail: (id: string) => [...queryKeys.students.all, "detail", id] as const,
    records: (params?: QueryParams) => [...queryKeys.students.all, "records", params ?? {}] as const,
    twin: (params?: QueryParams) => [...queryKeys.students.all, "twin", params ?? {}] as const,
  },
  placement: {
    all: ["placement"] as const,
    overview: () => [...queryKeys.placement.all, "overview"] as const,
    roles: (params?: QueryParams) => [...queryKeys.placement.all, "roles", params ?? {}] as const,
    readiness: (params?: QueryParams) => [...queryKeys.placement.all, "readiness", params ?? {}] as const,
  },
  admin: {
    all: ["admin"] as const,
    dashboard: (role: string) => [...queryKeys.admin.all, "dashboard", role] as const,
    users: (params?: QueryParams) => [...queryKeys.admin.all, "users", params ?? {}] as const,
    settings: () => [...queryKeys.admin.all, "settings"] as const,
    jobs: (params?: QueryParams) => [...queryKeys.admin.all, "jobs", params ?? {}] as const,
    audit: (params?: QueryParams) => [...queryKeys.admin.all, "audit", params ?? {}] as const,
  },
} as const;
