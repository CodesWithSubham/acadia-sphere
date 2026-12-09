import { AuditLog, escapeRegex, UserProfile } from "@acadia/server-core";
import { paginationQuery } from "@acadia/validators";
import { Router } from "express";
import { z } from "zod";
import { ok, pageMeta, parse, requirePermission } from "../http/helpers";

const auditQuery = paginationQuery.extend({
  action: z.string().trim().max(80).optional(),
  actorId: z.string().trim().max(64).optional(),
  targetType: z.string().trim().max(60).optional(),
  targetId: z.string().trim().max(80).optional(),
  from: z.coerce.date().optional(),
  to: z.coerce.date().optional(),
});

export function adminRoutes(): Router {
  const r = Router();

  // audit log (append-only; read-only here)
  r.get("/admin/audit", requirePermission("audit:read"), async (req, res) => {
    const q = parse(auditQuery, req.query);
    const filter: Record<string, unknown> = {};
    if (q.action) filter.action = { $regex: `^${escapeRegex(q.action)}` };
    if (q.actorId) filter.actorId = q.actorId;
    if (q.targetType) filter.targetType = q.targetType;
    if (q.targetId) filter.targetId = q.targetId;
    if (q.from || q.to) filter.createdAt = { ...(q.from ? { $gte: q.from } : {}), ...(q.to ? { $lte: q.to } : {}) };
    const [rows, total] = await Promise.all([
      AuditLog.find(filter).sort({ createdAt: -1 }).skip((q.page - 1) * q.pageSize).limit(q.pageSize).lean(),
      AuditLog.countDocuments(filter),
    ]);
    const names = new Map(
      (await UserProfile.find({ userId: { $in: [...new Set(rows.map((x) => x.actorId))] } }).select("userId name").lean()).map((p) => [p.userId, p.name]),
    );
    ok(
      res,
      rows.map((x) => ({
        id: String(x._id),
        at: x.createdAt,
        actor: { id: x.actorId, role: x.actorRole, name: names.get(x.actorId) ?? (x.actorId === "system" ? "System" : null) },
        action: x.action,
        target: x.targetType ? { type: x.targetType, id: x.targetId ?? null } : null,
        summary: x.summary ?? null,
        changes: x.changes ?? null,
        requestId: x.requestId ?? null,
      })),
      pageMeta(q.page, q.pageSize, total),
    );
  });

  return r;
}
