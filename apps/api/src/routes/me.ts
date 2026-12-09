import { navFor, ROLE_PERMISSIONS } from "@acadia/permissions";
import { conflict, Course, Department, UserProfile } from "@acadia/server-core";
import { updateMyProfile } from "@acadia/validators";
import { Router } from "express";
import { actorOf, audit, ok, parse } from "../http/helpers";

export function meRoutes(): Router {
  const r = Router();

  const shape = async (userId: string) => {
    const p = await UserProfile.findOne({ userId }).lean();
    if (!p) return null;
    const [dept, course] = await Promise.all([
      p.departmentId ? Department.findById(p.departmentId).select("name code").lean() : null,
      p.courseId ? Course.findById(p.courseId).select("name code").lean() : null,
    ]);
    return {
      id: p.userId,
      email: p.email,
      name: p.name,
      role: p.role,
      rollNumber: p.rollNumber ?? null,
      semester: p.semester ?? null,
      phone: p.phone ?? null,
      bio: p.bio ?? null,
      department: dept ? { id: String(dept._id), name: dept.name, code: dept.code } : null,
      course: course ? { id: String(course._id), name: course.name, code: course.code } : null,
    };
  };

  r.get("/me", async (req, res) => {
    const actor = actorOf(req);
    ok(res, { user: await shape(actor.id), permissions: ROLE_PERMISSIONS[actor.role], nav: navFor(actor.role) });
  });

  r.patch("/me", async (req, res) => {
    const actor = actorOf(req);
    const body = parse(updateMyProfile, req.body);
    // role/department/active are NOT editable here: only administrators change them.
    const set: Record<string, unknown> = {};
    for (const k of ["name", "phone", "semester", "rollNumber", "bio"] as const) if (body[k] !== undefined) set[k] = body[k];
    try {
      await UserProfile.updateOne({ userId: actor.id }, { $set: set }, { runValidators: true });
    } catch (err) {
      if ((err as { code?: number }).code === 11000) throw conflict("That roll number is already registered to another account.");
      throw err;
    }
    await audit(req, "profile.update", { type: "user", id: actor.id }, "Profile updated", Object.keys(set));
    ok(res, { user: await shape(actor.id) });
  });

  return r;
}
