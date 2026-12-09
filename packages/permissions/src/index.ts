import type { Actor, DocumentVisibility, GrievanceStatus, UserRole } from "@acadia/types";
import { createAccessControl } from "better-auth/plugins/access";
import { adminAc, defaultStatements } from "better-auth/plugins/admin/access";

/**
 * Two layers of authorization, both enforced on the backend:
 *
 * 1. Role permissions (`hasPermission`): *what kind* of action a role may take.
 * 2. Resource policies (`canReadDocument`, `canViewStudentRecord`, ...): *which
 *    specific record* the actor may touch. They take a precomputed `ActorScope`
 *    (enrolments / assignments loaded from MongoDB) so they stay pure and testable.
 *
 * The frontend imports this package only to hide navigation. It is never the
 * security boundary.
 */

export const PERMISSIONS = [
  // users & institution
  "user:manage",
  "institution:manage_structure",
  "institution:manage_settings",
  "audit:read",
  "jobs:monitor",
  "ai_traces:read",
  // academic records (results and attendance are institutional data, never self-reported)
  "records:manage",
  "attendance:record",
  // documents
  "document:upload",
  "document:read",
  "document:manage",
  "knowledge_map:read",
  "knowledge_map:edit",
  // copilot
  "copilot:use",
  // assessments
  "assessment:generate",
  "assessment:manage",
  "assessment:attempt",
  "diagnostics:read_own",
  "diagnostics:read_students",
  // grievances
  "grievance:submit",
  "grievance:read_own",
  "grievance:review",
  "grievance:read_assigned",
  "grievance:cluster_manage",
  // analytics
  "analytics:read_own",
  "analytics:read_students",
  "analytics:read_institution",
  // digital twin
  "twin:use",
  // placement
  "placement:read_own",
  "placement:manage_own",
  "placement:read_students",
  "placement:manage_roles",
  // misc
  "notification:read_own",
] as const;
export type Permission = (typeof PERMISSIONS)[number];

export const ROLE_PERMISSIONS: Record<UserRole, readonly Permission[]> = {
  student: [
    "document:read",
    "knowledge_map:read",
    "copilot:use",
    "assessment:attempt",
    "diagnostics:read_own",
    "grievance:submit",
    "grievance:read_own",
    "analytics:read_own",
    "twin:use",
    "placement:read_own",
    "placement:manage_own",
    "notification:read_own",
  ],
  faculty: [
    "document:upload",
    "document:read",
    "document:manage",
    "knowledge_map:read",
    "knowledge_map:edit",
    "copilot:use",
    "assessment:generate",
    "assessment:manage",
    "diagnostics:read_students",
    "grievance:read_assigned",
    "attendance:record",
    "analytics:read_students",
    "notification:read_own",
  ],
  institution_admin: [
    "user:manage",
    "institution:manage_structure",
    "institution:manage_settings",
    "audit:read",
    "jobs:monitor",
    "ai_traces:read",
    "records:manage",
    "attendance:record",
    "document:upload",
    "document:read",
    "document:manage",
    "knowledge_map:read",
    "knowledge_map:edit",
    "copilot:use",
    "assessment:manage",
    "diagnostics:read_students",
    "grievance:review",
    "grievance:cluster_manage",
    "analytics:read_students",
    "analytics:read_institution",
    "placement:read_students",
    "notification:read_own",
  ],
  placement_officer: [
    "placement:read_students",
    "placement:manage_roles",
    "analytics:read_institution",
    "notification:read_own",
  ],
};

export function hasPermission(role: UserRole | undefined | null, permission: Permission): boolean {
  if (!role) return false;
  return ROLE_PERMISSIONS[role]?.includes(permission) ?? false;
}

export function hasAnyPermission(role: UserRole | undefined | null, ...perms: Permission[]): boolean {
  return perms.some((p) => hasPermission(role, p));
}

// scope

/**
 * Everything the resource policies need to know about the actor beyond their
 * identity. Loaded from MongoDB by the API (and by the worker for jobs that act
 * on behalf of a user). All ids are strings.
 */
export interface ActorScope {
  departmentId?: string;
  /** Student: courses/subjects they are enrolled in this session. */
  enrolledCourseIds: string[];
  enrolledSubjectIds: string[];
  /** Faculty: courses/subjects they are assigned to teach. */
  assignedCourseIds: string[];
  assignedSubjectIds: string[];
  /** Faculty: students (user ids) in their assigned subjects. */
  assignedStudentIds: string[];
  /** Placement officer: departments whose students they may view (empty = all). */
  placementDepartmentIds: string[];
}

export function emptyScope(partial: Partial<ActorScope> = {}): ActorScope {
  return {
    enrolledCourseIds: [],
    enrolledSubjectIds: [],
    assignedCourseIds: [],
    assignedSubjectIds: [],
    assignedStudentIds: [],
    placementDepartmentIds: [],
    ...partial,
  };
}

// documents

export interface DocumentAccessInfo {
  id: string;
  uploadedBy: string;
  visibility: DocumentVisibility;
  departmentId?: string | null;
  courseId?: string | null;
  subjectId?: string | null;
}

/**
 * Can the actor read this document, and therefore have its chunks retrieved by
 * the Copilot? This function is the single definition used both for API reads and
 * for building the Qdrant retrieval filter.
 */
export function canReadDocument(actor: Actor, scope: ActorScope, doc: DocumentAccessInfo): boolean {
  if (!hasPermission(actor.role, "document:read")) return false;
  if (actor.role === "institution_admin") return true;
  if (doc.uploadedBy === actor.id) return true;

  if (doc.visibility === "staff_only") return actor.role === "faculty";

  switch (doc.visibility) {
    case "institution":
      return true;
    case "department":
      return !!doc.departmentId && !!scope.departmentId && doc.departmentId === scope.departmentId;
    case "course":
      return (
        !!doc.courseId &&
        (scope.enrolledCourseIds.includes(doc.courseId) || scope.assignedCourseIds.includes(doc.courseId))
      );
    case "subject":
      return (
        !!doc.subjectId &&
        (scope.enrolledSubjectIds.includes(doc.subjectId) || scope.assignedSubjectIds.includes(doc.subjectId))
      );
    default:
      return false;
  }
}

/** Upload/replace/delete/re-index. Faculty only within subjects they teach. */
export function canManageDocument(actor: Actor, scope: ActorScope, doc: DocumentAccessInfo): boolean {
  if (!hasPermission(actor.role, "document:manage")) return false;
  if (actor.role === "institution_admin") return true;
  if (actor.role === "faculty") {
    if (doc.uploadedBy === actor.id) return true;
    return !!doc.subjectId && scope.assignedSubjectIds.includes(doc.subjectId);
  }
  return false;
}

export function canUploadToSubject(actor: Actor, scope: ActorScope, subjectId: string): boolean {
  if (!hasPermission(actor.role, "document:upload")) return false;
  if (actor.role === "institution_admin") return true;
  return actor.role === "faculty" && scope.assignedSubjectIds.includes(subjectId);
}

/** Which visibilities an actor may *assign* when uploading (students never upload). */
export function allowedUploadVisibilities(actor: Actor): DocumentVisibility[] {
  if (actor.role === "institution_admin") return ["institution", "department", "course", "subject", "staff_only"];
  if (actor.role === "faculty") return ["subject", "course", "staff_only"];
  return [];
}

// knowledge map

/** Who may see a subject's knowledge map: enrolled students, the faculty assigned to it, and admins. */
export function canReadKnowledgeMap(actor: Actor, scope: ActorScope, subjectId: string): boolean {
  if (!hasPermission(actor.role, "knowledge_map:read")) return false;
  if (actor.role === "institution_admin") return true;
  if (actor.role === "faculty") return scope.assignedSubjectIds.includes(subjectId);
  if (actor.role === "student") return scope.enrolledSubjectIds.includes(subjectId);
  return false;
}

/** Who may edit it: admins, and faculty only for subjects they are assigned to. */
export function canEditKnowledgeMap(actor: Actor, scope: ActorScope, subjectId: string): boolean {
  if (!hasPermission(actor.role, "knowledge_map:edit")) return false;
  if (actor.role === "institution_admin") return true;
  return actor.role === "faculty" && scope.assignedSubjectIds.includes(subjectId);
}

// students

/** The slices of a student's record, so we can grant partial access. */
export type StudentRecordSlice =
  | "profile"
  | "academics"
  | "attendance"
  | "diagnostics"
  | "placement"
  | "grievances";

export interface StudentRef {
  userId: string;
  departmentId?: string | null;
}

/**
 * Which slices of a student's record the actor may read. Returns an empty array
 * for "no access" so callers can both check and project fields from one call.
 */
export function studentSlicesVisibleTo(actor: Actor, scope: ActorScope, student: StudentRef): StudentRecordSlice[] {
  if (actor.role === "student") {
    return actor.id === student.userId
      ? ["profile", "academics", "attendance", "diagnostics", "placement", "grievances"]
      : [];
  }
  if (actor.role === "institution_admin") {
    return ["profile", "academics", "attendance", "diagnostics", "placement"];
  }
  if (actor.role === "faculty") {
    return scope.assignedStudentIds.includes(student.userId)
      ? ["profile", "academics", "attendance", "diagnostics"]
      : [];
  }
  if (actor.role === "placement_officer") {
    const depts = scope.placementDepartmentIds;
    const inScope = depts.length === 0 || (!!student.departmentId && depts.includes(student.departmentId));
    return inScope ? ["profile", "academics", "placement"] : [];
  }
  return [];
}

export function canViewStudentSlice(
  actor: Actor,
  scope: ActorScope,
  student: StudentRef,
  slice: StudentRecordSlice,
): boolean {
  return studentSlicesVisibleTo(actor, scope, student).includes(slice);
}

// grievances

export interface GrievanceAccessInfo {
  submittedBy: string;
  assignedTo?: string | null;
  status: GrievanceStatus;
}

export function canViewGrievance(actor: Actor, g: GrievanceAccessInfo): boolean {
  if (actor.role === "institution_admin") return hasPermission(actor.role, "grievance:review");
  if (actor.role === "student") return g.submittedBy === actor.id;
  if (actor.role === "faculty") return g.assignedTo === actor.id;
  return false;
}

/** Only administrators make classification / routing / resolution decisions. */
export function canDecideGrievance(actor: Actor): boolean {
  return hasPermission(actor.role, "grievance:review");
}

/** Assigned faculty may add a response and move status forward, nothing else. */
export function canRespondToGrievance(actor: Actor, g: GrievanceAccessInfo): boolean {
  if (canDecideGrievance(actor)) return true;
  return actor.role === "faculty" && g.assignedTo === actor.id && g.status !== "closed" && g.status !== "rejected";
}

// assessments

export interface AssessmentAccessInfo {
  createdBy: string;
  subjectId: string;
  status: "generating" | "draft" | "published" | "archived" | "failed";
}

export function canManageAssessment(actor: Actor, scope: ActorScope, a: AssessmentAccessInfo): boolean {
  if (!hasPermission(actor.role, "assessment:manage")) return false;
  if (actor.role === "institution_admin") return true;
  return actor.role === "faculty" && (a.createdBy === actor.id || scope.assignedSubjectIds.includes(a.subjectId));
}

export function canGenerateAssessmentFor(actor: Actor, scope: ActorScope, subjectId: string): boolean {
  if (!hasPermission(actor.role, "assessment:generate")) return false;
  return actor.role === "faculty" && scope.assignedSubjectIds.includes(subjectId);
}

export function canAttemptAssessment(actor: Actor, scope: ActorScope, a: AssessmentAccessInfo): boolean {
  if (!hasPermission(actor.role, "assessment:attempt")) return false;
  return a.status === "published" && scope.enrolledSubjectIds.includes(a.subjectId);
}

// navigation

export interface NavItem {
  key: string;
  label: string;
  href: string;
  roles: readonly UserRole[];
}

/** Role-aware navigation. The pages behind these links enforce permissions again. */
export const NAV_ITEMS: readonly NavItem[] = [
  { key: "dashboard", label: "Dashboard", href: "", roles: ["student", "faculty", "institution_admin", "placement_officer"] },
  { key: "copilot", label: "Academic Copilot", href: "/copilot", roles: ["student", "faculty", "institution_admin"] },
  { key: "documents", label: "Documents", href: "/documents", roles: ["student", "faculty", "institution_admin"] },
  { key: "knowledge", label: "Knowledge Map", href: "/knowledge", roles: ["student", "faculty", "institution_admin"] },
  { key: "assessments", label: "Assessments", href: "/assessments", roles: ["student", "faculty", "institution_admin"] },
  { key: "diagnostics", label: "Learning Analytics", href: "/diagnostics", roles: ["student", "faculty"] },
  { key: "grievances", label: "Grievances", href: "/grievances", roles: ["student", "faculty", "institution_admin"] },
  { key: "twin", label: "Semester Digital Twin", href: "/twin", roles: ["student"] },
  { key: "placement", label: "Placement", href: "/placement", roles: ["student", "placement_officer", "institution_admin"] },
  { key: "students", label: "Students", href: "/students", roles: ["faculty", "institution_admin", "placement_officer"] },
  { key: "users", label: "Users & Roles", href: "/users", roles: ["institution_admin"] },
  { key: "academics", label: "Academic Structure", href: "/structure", roles: ["institution_admin"] },
  { key: "settings", label: "Policies & Settings", href: "/settings", roles: ["institution_admin"] },
  { key: "jobs", label: "AI Jobs", href: "/jobs", roles: ["institution_admin"] },
  { key: "audit", label: "Audit Log", href: "/audit", roles: ["institution_admin"] },
];

export function navFor(role: UserRole): NavItem[] {
  return NAV_ITEMS.filter((i) => i.roles.includes(role));
}

// Better Auth access control
const domainStatements = {
  institution: ["manage_structure", "manage_settings"],
  audit: ["read"],
  jobs: ["monitor"],
  ai_traces: ["read"],
  records: ["manage"],
  attendance: ["record"],
  document: ["upload", "read", "manage"],
  knowledge_map: ["read", "edit"],
  copilot: ["use"],
  assessment: ["generate", "manage", "attempt"],
  diagnostics: ["read_own", "read_students"],
  grievance: ["submit", "read_own", "review", "read_assigned", "cluster_manage"],
  analytics: ["read_own", "read_students", "read_institution"],
  twin: ["use"],
  placement: ["read_own", "manage_own", "read_students", "manage_roles"],
  notification: ["read_own"],
} as const;

export const acStatement = {
  ...defaultStatements,
  ...domainStatements,
} as const;

export const ac = createAccessControl(acStatement);

function roleStatements(role: UserRole): Record<string, string[]> {
  const out: Record<string, string[]> = {};
  for (const perm of ROLE_PERMISSIONS[role]) {
    const [resource, action] = perm.split(":");
    if (!resource || !action || resource === "user") continue;
    (out[resource] ??= []).push(action);
  }
  return out;
}

/** Better Auth roles backed by AcadiaSphere's permission catalogue. */
export const acRoles = {
  student: ac.newRole(roleStatements("student")),
  faculty: ac.newRole(roleStatements("faculty")),
  placement_officer: ac.newRole(roleStatements("placement_officer")),
  institution_admin: ac.newRole({
    ...adminAc.statements,
    ...roleStatements("institution_admin"),
  }),
};
