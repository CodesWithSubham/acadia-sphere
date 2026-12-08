import { emptyScope, type ActorScope } from "@acadia/permissions";
import type { Actor } from "@acadia/types";
import { AcademicSession, Enrollment, FacultyAssignment, Subject, UserProfile } from "./models";

const ids = (list: unknown[]): string[] => [...new Set(list.map(String))];

/**
 * Loads everything the resource policies need to know about the actor. Always read from
 * MongoDB (never from the session cookie) so enrolment or assignment changes apply immediately.
 */
export async function loadActorScope(actor: Actor): Promise<ActorScope> {
  const profile = await UserProfile.findOne({ userId: actor.id }).select("departmentId courseId").lean();
  const departmentId = profile?.departmentId ? String(profile.departmentId) : actor.departmentId;
  const base = emptyScope(departmentId ? { departmentId } : {});

  const currentSession = (await AcademicSession.findOne({ current: true }).select("name").lean())?.name;
  const sessionFilter = currentSession ? { academicSession: currentSession } : {};

  if (actor.role === "student") {
    const enrollments = await Enrollment.find({ studentId: actor.id, ...sessionFilter }).select("courseId subjectIds").lean();
    return {
      ...base,
      enrolledCourseIds: ids(enrollments.map((e) => e.courseId)),
      enrolledSubjectIds: ids(enrollments.flatMap((e) => e.subjectIds ?? [])),
    };
  }

  if (actor.role === "faculty") {
    const assignments = await FacultyAssignment.find({ facultyId: actor.id, ...sessionFilter }).select("subjectId").lean();
    const subjectIds = ids(assignments.map((a) => a.subjectId));
    if (subjectIds.length === 0) return base;
    const [subjects, enrollments] = await Promise.all([
      Subject.find({ _id: { $in: subjectIds } }).select("courseId").lean(),
      Enrollment.find({ subjectIds: { $in: subjectIds }, ...sessionFilter }).select("studentId").lean(),
    ]);
    return {
      ...base,
      assignedSubjectIds: subjectIds,
      assignedCourseIds: ids(subjects.map((s) => s.courseId)),
      assignedStudentIds: ids(enrollments.map((e) => e.studentId)),
    };
  }

  if (actor.role === "placement_officer") {
    return { ...base, placementDepartmentIds: departmentId ? [departmentId] : [] };
  }

  return base;
}

/** The identity of a user as the backend sees it, loaded fresh from MongoDB. */
export async function loadActor(userId: string): Promise<Actor | undefined> {
  const p = await UserProfile.findOne({ userId, active: true }).select("userId email name role departmentId").lean();
  if (!p) return undefined;
  return { id: p.userId, email: p.email, name: p.name, role: p.role, ...(p.departmentId ? { departmentId: String(p.departmentId) } : {}) };
}
