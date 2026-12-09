import { studentSlicesVisibleTo } from "@acadia/permissions";
import { Department, escapeRegex, notFound, UserProfile } from "@acadia/server-core";
import { objectId, paginationQuery } from "@acadia/validators";
import { Router } from "express";
import { z } from "zod";
import { actorOf, ok, pageMeta, parse, requirePermission, scopeOf } from "../http/helpers";

const studentParam = z.object({ studentId: z.string().min(1).max(64) });
const studentDirectoryQuery = paginationQuery.extend({
  departmentId: objectId.optional(),
  semester: z.coerce.number().int().min(1).max(12).optional(),
});

const studentView = (p: { userId: string; name: string; rollNumber?: string | null; semester?: number | null }) => ({
  id: p.userId,
  name: p.name,
  rollNumber: p.rollNumber ?? null,
  semester: p.semester ?? null,
});

export function recordsRoutes(): Router {
  const r = Router();

  r.get("/students", requirePermission("diagnostics:read_students", "placement:read_students"), async (req, res) => {
    const q = parse(studentDirectoryQuery, req.query);
    const actor = actorOf(req);
    const scope = await scopeOf(req);
    const and: Record<string, unknown>[] = [{ role: "student", active: true }];
    if (actor.role === "faculty") and.push({ userId: { $in: scope.assignedStudentIds } });
    else if (actor.role === "placement_officer" && scope.placementDepartmentIds.length > 0) and.push({ departmentId: { $in: scope.placementDepartmentIds } });
    if (q.departmentId) and.push({ departmentId: q.departmentId });
    if (q.semester) and.push({ semester: q.semester });
    if (q.q) {
      const rx = new RegExp(escapeRegex(q.q), "i");
      and.push({ $or: [{ name: rx }, { rollNumber: rx }] });
    }
    const filter = { $and: and };
    const [items, total] = await Promise.all([
      UserProfile.find(filter).sort({ name: 1 }).skip((q.page - 1) * q.pageSize).limit(q.pageSize).select("userId name rollNumber departmentId semester").lean(),
      UserProfile.countDocuments(filter),
    ]);
    const departments = new Map(
      (await Department.find({ _id: { $in: items.map((i) => i.departmentId).filter(Boolean) } }).select("name code").lean()).map((d) => [String(d._id), d]),
    );
    const rows = items.flatMap((p) => {
      const ref = { userId: p.userId, departmentId: p.departmentId ? String(p.departmentId) : null };
      const slices = studentSlicesVisibleTo(actor, scope, ref);
      if (!slices.includes("profile")) return [];
      const dept = p.departmentId ? departments.get(String(p.departmentId)) : undefined;
      return [{ ...studentView(p), department: dept ? { id: String(dept._id), name: dept.name, code: dept.code } : null, slices: slices.filter((x) => x !== "profile") }];
    });
    ok(res, rows, pageMeta(q.page, q.pageSize, total));
  });

  r.get("/students/:studentId", requirePermission("diagnostics:read_students", "placement:read_students"), async (req, res) => {
    const { studentId } = parse(studentParam, req.params);
    const actor = actorOf(req);
    const scope = await scopeOf(req);
    const p = await UserProfile.findOne({ userId: studentId, role: "student", active: true }).select("userId name rollNumber departmentId semester").lean();
    const slices = p ? studentSlicesVisibleTo(actor, scope, { userId: p.userId, departmentId: p.departmentId ? String(p.departmentId) : null }) : [];
    if (!p || !slices.includes("profile")) throw notFound("Student not found.");
    const dept = p.departmentId ? await Department.findById(p.departmentId).select("name code").lean() : null;
    ok(res, { ...studentView(p), department: dept ? { id: String(dept._id), name: dept.name, code: dept.code } : null, slices: slices.filter((x) => x !== "profile") });
  });

  return r;
}
