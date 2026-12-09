import {
  AcademicSession,
  AppError,
  conflict,
  Course,
  Department,
  Enrollment,
  escapeRegex,
  FacultyAssignment,
  notFound,
  Subject,
  UserProfile,
} from "@acadia/server-core";
import {
  courseInput,
  departmentInput,
  enrollmentInput,
  facultyAssignmentInput,
  paginationQuery,
  subjectInput,
} from "@acadia/validators";
import { Router } from "express";
import { z } from "zod";
import { actorOf, audit, ok, pageMeta, parse, requirePermission, scopeOf } from "../http/helpers";

const oid = z.string().regex(/^[a-f\d]{24}$/i, "Invalid id");
const idParam = z.object({ id: oid });
const sessionName = z.string().trim().regex(/^\d{4}-\d{2,4}$/, "Use a format like 2026-27");

export function structureRoutes(): Router {
  const r = Router();
  const manage = requirePermission("institution:manage_structure");

  // read (all roles)
  r.get("/departments", async (_req, res) => {
    ok(res, (await Department.find().sort({ name: 1 }).lean()).map((d) => ({ id: String(d._id), name: d.name, code: d.code })));
  });

  r.get("/courses", async (_req, res) => {
    ok(res, (await Course.find().sort({ name: 1 }).lean()).map((c) => ({ id: String(c._id), departmentId: String(c.departmentId), name: c.name, code: c.code, durationSemesters: c.durationSemesters })));
  });

  r.get("/academic-sessions", async (_req, res) => {
    ok(res, (await AcademicSession.find().sort({ name: -1 }).lean()).map((s) => ({ id: String(s._id), name: s.name, current: !!s.current, startDate: s.startDate ?? null, endDate: s.endDate ?? null })));
  });

  /** Subjects visible to the caller: students see what they are enrolled in, faculty what they teach, admins everything. */
  r.get("/subjects", async (req, res) => {
    const actor = actorOf(req);
    const scope = await scopeOf(req);
    const q = parse(paginationQuery.extend({ courseId: oid.optional(), semesterNumber: z.coerce.number().int().min(1).max(16).optional(), pageSize: z.coerce.number().int().min(1).max(200).default(100) }), req.query);
    const filter: Record<string, unknown> = {};
    if (actor.role === "student") filter._id = { $in: scope.enrolledSubjectIds };
    else if (actor.role === "faculty") filter._id = { $in: scope.assignedSubjectIds };
    else if (actor.role !== "institution_admin") filter._id = { $in: [] };
    if (q.courseId) filter.courseId = q.courseId;
    if (q.semesterNumber) filter.semesterNumber = q.semesterNumber;
    if (q.q) filter.name = new RegExp(escapeRegex(q.q), "i");
    const [items, total] = await Promise.all([Subject.find(filter).sort({ semesterNumber: 1, name: 1 }).skip((q.page - 1) * q.pageSize).limit(q.pageSize).lean(), Subject.countDocuments(filter)]);
    ok(res, items.map((s) => ({ id: String(s._id), courseId: String(s.courseId), departmentId: s.departmentId ? String(s.departmentId) : null, semesterNumber: s.semesterNumber, name: s.name, code: s.code, credits: s.credits, kind: s.kind })), pageMeta(q.page, q.pageSize, total));
  });

  // departments
  r.post("/departments", manage, async (req, res) => {
    const body = parse(departmentInput, req.body);
    const d = await Department.create(body);
    await audit(req, "department.create", { type: "department", id: String(d._id) }, body.name);
    ok(res, { id: String(d._id), name: d.name, code: d.code }, undefined, 201);
  });
  r.patch("/departments/:id", manage, async (req, res) => {
    const { id } = parse(idParam, req.params);
    const body = parse(departmentInput.partial(), req.body);
    const d = await Department.findByIdAndUpdate(id, { $set: body }, { returnDocument: "after", runValidators: true });
    if (!d) throw notFound("Department not found.");
    await audit(req, "department.update", { type: "department", id }, d.name, body);
    ok(res, { id, name: d.name, code: d.code });
  });
  r.delete("/departments/:id", manage, async (req, res) => {
    const { id } = parse(idParam, req.params);
    if ((await Course.exists({ departmentId: id })) || (await UserProfile.exists({ departmentId: id }))) throw conflict("This department still has courses or users. Move or remove them first.");
    if (!(await Department.findByIdAndDelete(id))) throw notFound("Department not found.");
    await audit(req, "department.delete", { type: "department", id });
    ok(res, { deleted: true });
  });

  // courses
  r.post("/courses", manage, async (req, res) => {
    const body = parse(courseInput, req.body);
    if (!(await Department.exists({ _id: body.departmentId }))) throw new AppError(400, "BAD_REQUEST", "Unknown department.");
    const c = await Course.create(body);
    await audit(req, "course.create", { type: "course", id: String(c._id) }, body.name);
    ok(res, { id: String(c._id), name: c.name, code: c.code }, undefined, 201);
  });
  r.patch("/courses/:id", manage, async (req, res) => {
    const { id } = parse(idParam, req.params);
    const body = parse(courseInput.partial(), req.body);
    const c = await Course.findByIdAndUpdate(id, { $set: body }, { returnDocument: "after", runValidators: true });
    if (!c) throw notFound("Course not found.");
    await audit(req, "course.update", { type: "course", id }, c.name, body);
    ok(res, { id, name: c.name, code: c.code });
  });
  r.delete("/courses/:id", manage, async (req, res) => {
    const { id } = parse(idParam, req.params);
    if ((await Subject.exists({ courseId: id })) || (await Enrollment.exists({ courseId: id }))) throw conflict("This course still has subjects or enrolments.");
    if (!(await Course.findByIdAndDelete(id))) throw notFound("Course not found.");
    await audit(req, "course.delete", { type: "course", id });
    ok(res, { deleted: true });
  });

  // subjects
  r.post("/subjects", manage, async (req, res) => {
    const body = parse(subjectInput, req.body);
    const course = await Course.findById(body.courseId).select("departmentId").lean();
    if (!course) throw new AppError(400, "BAD_REQUEST", "Unknown course.");
    const s = await Subject.create({ ...body, departmentId: course.departmentId });
    await audit(req, "subject.create", { type: "subject", id: String(s._id) }, `${s.code} ${s.name}`);
    ok(res, { id: String(s._id), name: s.name, code: s.code }, undefined, 201);
  });
  r.patch("/subjects/:id", manage, async (req, res) => {
    const { id } = parse(idParam, req.params);
    const body = parse(subjectInput.partial(), req.body);
    const s = await Subject.findByIdAndUpdate(id, { $set: body }, { returnDocument: "after", runValidators: true });
    if (!s) throw notFound("Subject not found.");
    await audit(req, "subject.update", { type: "subject", id }, `${s.code} ${s.name}`, body);
    ok(res, { id, name: s.name, code: s.code });
  });
  r.delete("/subjects/:id", manage, async (req, res) => {
    const { id } = parse(idParam, req.params);
    if ((await Enrollment.exists({ subjectIds: id })) || (await FacultyAssignment.exists({ subjectId: id }))) throw conflict("This subject has enrolments or assigned faculty. Remove those first.");
    if (!(await Subject.findByIdAndDelete(id))) throw notFound("Subject not found.");
    await audit(req, "subject.delete", { type: "subject", id });
    ok(res, { deleted: true });
  });

  // academic sessions
  r.post("/academic-sessions", manage, async (req, res) => {
    const body = parse(z.object({ name: sessionName, current: z.boolean().default(false), startDate: z.coerce.date().optional(), endDate: z.coerce.date().optional() }), req.body);
    if (body.current) await AcademicSession.updateMany({}, { $set: { current: false } });
    const s = await AcademicSession.create(body);
    await audit(req, "session.create", { type: "session", id: String(s._id) }, s.name);
    ok(res, { id: String(s._id), name: s.name, current: !!s.current }, undefined, 201);
  });
  r.post("/academic-sessions/:id/make-current", manage, async (req, res) => {
    const { id } = parse(idParam, req.params);
    const s = await AcademicSession.findById(id);
    if (!s) throw notFound("Academic session not found.");
    await AcademicSession.updateMany({}, { $set: { current: false } });
    await AcademicSession.updateOne({ _id: id }, { $set: { current: true } });
    await audit(req, "session.make_current", { type: "session", id }, s.name);
    ok(res, { current: s.name });
  });

  // enrolments
  const currentSession = async (): Promise<string> => {
    const s = await AcademicSession.findOne({ current: true }).select("name").lean();
    if (!s) throw new AppError(409, "CONFLICT", "No current academic session is set.");
    return s.name;
  };

  r.get("/enrollments", manage, async (req, res) => {
    const q = parse(paginationQuery.extend({ studentId: z.string().max(64).optional(), subjectId: oid.optional(), academicSession: sessionName.optional() }), req.query);
    const filter: Record<string, unknown> = {};
    if (q.studentId) filter.studentId = q.studentId;
    if (q.subjectId) filter.subjectIds = q.subjectId;
    if (q.academicSession) filter.academicSession = q.academicSession;
    const [items, total] = await Promise.all([Enrollment.find(filter).sort({ createdAt: -1 }).skip((q.page - 1) * q.pageSize).limit(q.pageSize).lean(), Enrollment.countDocuments(filter)]);
    ok(res, items.map((e) => ({ id: String(e._id), studentId: e.studentId, courseId: String(e.courseId), semesterNumber: e.semesterNumber, academicSession: e.academicSession, subjectIds: e.subjectIds.map(String) })), pageMeta(q.page, q.pageSize, total));
  });

  r.put("/enrollments", manage, async (req, res) => {
    const body = parse(enrollmentInput.extend({ academicSession: sessionName.optional() }), req.body);
    const student = await UserProfile.findOne({ userId: body.studentId, role: "student" }).select("_id name").lean();
    if (!student) throw new AppError(400, "BAD_REQUEST", "Unknown student.");
    const found = await Subject.countDocuments({ _id: { $in: body.subjectIds }, courseId: body.courseId });
    if (found !== new Set(body.subjectIds).size) throw new AppError(400, "BAD_REQUEST", "Every subject must belong to the selected course.");
    const session = body.academicSession ?? (await currentSession());
    const e = await Enrollment.findOneAndUpdate({ studentId: body.studentId, academicSession: session, semesterNumber: body.semesterNumber }, { $set: { courseId: body.courseId, subjectIds: body.subjectIds } }, { upsert: true, returnDocument: "after", setDefaultsOnInsert: true });
    await UserProfile.updateOne({ userId: body.studentId }, { $set: { courseId: body.courseId, semester: body.semesterNumber } });
    await audit(req, "enrollment.upsert", { type: "enrollment", id: String(e._id) }, `${student.name}: semester ${body.semesterNumber}, ${session}`, { subjects: body.subjectIds.length });
    ok(res, { id: String(e._id) });
  });

  r.delete("/enrollments/:id", manage, async (req, res) => {
    const { id } = parse(idParam, req.params);
    if (!(await Enrollment.findByIdAndDelete(id))) throw notFound("Enrolment not found.");
    await audit(req, "enrollment.delete", { type: "enrollment", id });
    ok(res, { deleted: true });
  });

  // faculty assignments
  r.get("/faculty-assignments", async (req, res) => {
    const actor = actorOf(req);
    if (actor.role !== "institution_admin" && actor.role !== "faculty") throw new AppError(403, "FORBIDDEN", "You do not have permission to do that.");
    const filter = actor.role === "faculty" ? { facultyId: actor.id } : {};
    const items = await FacultyAssignment.find(filter).sort({ createdAt: -1 }).limit(500).lean();
    ok(res, items.map((a) => ({ id: String(a._id), facultyId: a.facultyId, subjectId: String(a.subjectId), academicSession: a.academicSession })));
  });

  r.post("/faculty-assignments", manage, async (req, res) => {
    const body = parse(facultyAssignmentInput, req.body);
    const faculty = await UserProfile.findOne({ userId: body.facultyId, role: "faculty" }).select("name").lean();
    if (!faculty) throw new AppError(400, "BAD_REQUEST", "Unknown faculty member.");
    const subject = await Subject.findById(body.subjectId).select("code name").lean();
    if (!subject) throw new AppError(400, "BAD_REQUEST", "Unknown subject.");
    const a = await FacultyAssignment.findOneAndUpdate(body, { $setOnInsert: body }, { upsert: true, returnDocument: "after" });
    await audit(req, "faculty_assignment.create", { type: "faculty_assignment", id: String(a._id) }, `${faculty.name} teaches ${subject.code} ${subject.name} (${body.academicSession})`);
    ok(res, { id: String(a._id) }, undefined, 201);
  });

  r.delete("/faculty-assignments/:id", manage, async (req, res) => {
    const { id } = parse(idParam, req.params);
    const removed = await FacultyAssignment.findByIdAndDelete(id);
    if (!removed) throw notFound("Assignment not found.");
    const [faculty, subject] = await Promise.all([UserProfile.findOne({ userId: removed.facultyId }).select("name").lean(), Subject.findById(removed.subjectId).select("code name").lean()]);
    await audit(req, "faculty_assignment.delete", { type: "faculty_assignment", id }, `${faculty?.name ?? "A faculty member"} no longer teaches ${subject ? `${subject.code} ${subject.name}` : "a removed subject"} (${removed.academicSession})`);
    ok(res, { deleted: true });
  });

  return r;
}
