import { randomBytes } from "node:crypto";
import { AppError, conflict, Department, escapeRegex, forbidden, notFound, UserProfile } from "@acadia/server-core";
import { adminCreateUser, adminUpdateUser, paginationQuery, queryBoolean, userRole } from "@acadia/validators";
import { Router } from "express";
import { z } from "zod";
import { actorOf, audit, ok, pageMeta, parse, requirePermission } from "../http/helpers";

const view = (p: { userId: string; email: string; name: string; role: string; active?: boolean | null; departmentId?: unknown; rollNumber?: string | null; semester?: number | null; lastSeenAt?: Date | null; createdAt?: Date }) => ({
  id: p.userId,
  email: p.email,
  name: p.name,
  role: p.role,
  active: p.active !== false,
  departmentId: p.departmentId ? String(p.departmentId) : null,
  rollNumber: p.rollNumber ?? null,
  semester: p.semester ?? null,
  lastSeenAt: p.lastSeenAt ?? null,
  createdAt: p.createdAt ?? null,
});

export function userRoutes(): Router {
  const r = Router();
  r.use("/users", requirePermission("user:manage"));

  r.get("/users", async (req, res) => {
    const q = parse(paginationQuery.extend({ role: userRole.optional(), active: queryBoolean.optional() }), req.query);
    const filter: Record<string, unknown> = {};
    if (q.role) filter.role = q.role;
    if (q.active !== undefined) filter.active = q.active;
    if (q.q) {
      const rx = new RegExp(escapeRegex(q.q), "i");
      filter.$or = [{ name: rx }, { email: rx }, { rollNumber: rx }];
    }
    const [items, total] = await Promise.all([
      UserProfile.find(filter).sort({ name: 1 }).skip((q.page - 1) * q.pageSize).limit(q.pageSize).lean(),
      UserProfile.countDocuments(filter),
    ]);
    ok(res, items.map(view), pageMeta(q.page, q.pageSize, total));
  });

  r.post("/users", async (req, res) => {
    const body = parse(adminCreateUser, req.body);
    if (body.departmentId && !(await Department.exists({ _id: body.departmentId }))) throw new AppError(400, "BAD_REQUEST", "Unknown department.");
    if (await UserProfile.exists({ email: body.email })) throw conflict("A user with this email already exists.");
    const { auth, env } = req.ctx;
    const password = body.password ?? randomBytes(24).toString("base64url");
    await auth.api.signUpEmail({ body: { name: body.name, email: body.email, password, callbackURL: env.WEB_ORIGIN[0] } }).catch((err: unknown) => {
      throw new AppError(409, "CONFLICT", (err as { message?: string }).message?.slice(0, 120) || "The account could not be created.");
    });
    await UserProfile.updateOne({ email: body.email }, { $set: { role: body.role, ...(body.departmentId ? { departmentId: body.departmentId } : {}), ...(body.rollNumber ? { rollNumber: body.rollNumber } : {}) } });
    await req.ctx.svc.mongo.db.collection("user").updateOne({ email: body.email.toLowerCase() }, { $set: { role: body.role } }).catch(() => undefined);
    if (!body.password) await auth.api.requestPasswordReset({ body: { email: body.email, redirectTo: `${env.WEB_ORIGIN[0]}/reset-password` } }).catch(() => undefined);
    const created = await UserProfile.findOne({ email: body.email }).lean();
    await audit(req, "user.create", { type: "user", id: created?.userId ?? body.email }, `Created ${body.role} account`, { role: body.role });
    ok(res, created ? view(created) : null, undefined, 201);
  });

  r.patch("/users/:userId", async (req, res) => {
    const actor = actorOf(req);
    const userId = parse(z.object({ userId: z.string().min(1).max(64) }), req.params).userId;
    const body = parse(adminUpdateUser, req.body);
    const target = await UserProfile.findOne({ userId });
    if (!target) throw notFound("User not found.");
    if (target.role === "institution_admin" && target.active && ((body.role && body.role !== "institution_admin") || body.active === false)) {
      if (userId === actor.id) throw forbidden("You cannot remove your own administrator access.");
      if ((await UserProfile.countDocuments({ role: "institution_admin", active: true })) <= 1) throw forbidden("At least one active administrator is required.");
    }
    if (body.departmentId && !(await Department.exists({ _id: body.departmentId }))) throw new AppError(400, "BAD_REQUEST", "Unknown department.");
    const set: Record<string, unknown> = {};
    const unset: Record<string, ""> = {};
    if (body.role) set.role = body.role;
    if (body.active !== undefined) set.active = body.active;
    if (body.departmentId === null) unset.departmentId = "";
    else if (body.departmentId) set.departmentId = body.departmentId;
    await UserProfile.updateOne({ userId }, { ...(Object.keys(set).length ? { $set: set } : {}), ...(Object.keys(unset).length ? { $unset: unset } : {}) });
    if (body.role || body.active !== undefined) {
      await req.ctx.svc.mongo.db.collection("user").updateOne(
        { id: userId },
        { $set: { ...(body.role ? { role: body.role } : {}), ...(body.active !== undefined ? { banned: !body.active } : {}) } },
      ).catch(() => undefined);
    }
    if (body.active === false || (body.role && body.role !== target.role)) {
      await req.ctx.svc.mongo.db.collection("session").deleteMany({ userId });
    }
    await audit(req, "user.update", { type: "user", id: userId }, "User updated", { from: { role: target.role, active: target.active }, to: body });
    const updated = await UserProfile.findOne({ userId }).lean();
    ok(res, updated ? view(updated) : null);
  });

  return r;
}
