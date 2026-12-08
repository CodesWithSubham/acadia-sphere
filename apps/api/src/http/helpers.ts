import { randomUUID } from "node:crypto";
import { hasPermission, type ActorScope, type Permission } from "@acadia/permissions";
import { AppError, AuditLog, badRequest, forbidden, loadActorScope, rateLimited, unauthorized, UserProfile } from "@acadia/server-core";
import type { PageMeta } from "@acadia/types";
import { fromNodeHeaders } from "better-auth/node";
import type { NextFunction, Request, RequestHandler, Response } from "express";
import type { z } from "zod";

export function ok<T>(res: Response, data: T, meta?: PageMeta, status = 200): void {
  res.status(status).json({ ok: true, data, ...(meta ? { meta } : {}), requestId: res.req.id });
}

export function pageMeta(page: number, pageSize: number, total: number): PageMeta {
  return { page, pageSize, total, totalPages: Math.max(1, Math.ceil(total / pageSize)) };
}

export function parse<S extends z.ZodType>(schema: S, value: unknown): z.infer<S> {
  const r = schema.safeParse(value);
  if (r.success) return r.data;
  throw badRequest("Some fields are invalid.", r.error.issues.slice(0, 8).map((i) => ({ field: i.path.join(".") || "(body)", message: i.message })));
}

export const requestId: RequestHandler = (req, res, next) => {
  const incoming = req.header("x-request-id");
  req.id = incoming && /^[A-Za-z0-9._-]{8,64}$/.test(incoming) ? incoming : randomUUID();
  res.setHeader("x-request-id", req.id);
  next();
};

export const authenticate: RequestHandler = async (req, _res, next) => {
  try {
    const session = await req.ctx.auth.api.getSession({ headers: fromNodeHeaders(req.headers) });
    if (!session?.user) throw unauthorized();
    if ((session.user as { banned?: boolean | null }).banned) {
      throw new AppError(403, "ACCOUNT_DISABLED", "This account has been deactivated. Contact your administrator.");
    }
    let profile = await UserProfile.findOne({ userId: session.user.id }).lean();
    if (!profile) {
      await UserProfile.updateOne({ userId: session.user.id }, { $setOnInsert: { userId: session.user.id, email: session.user.email.toLowerCase(), name: session.user.name || session.user.email, role: "student", active: true } }, { upsert: true });
      profile = await UserProfile.findOne({ userId: session.user.id }).lean();
    }
    if (!profile) throw unauthorized();
    if (!profile.active) throw new AppError(403, "ACCOUNT_DISABLED", "This account has been deactivated. Contact your administrator.");
    req.actor = { id: profile.userId, role: profile.role, email: profile.email, name: profile.name, ...(profile.departmentId ? { departmentId: String(profile.departmentId) } : {}) };
    if (!profile.lastSeenAt || Date.now() - profile.lastSeenAt.getTime() > 10 * 60_000) void UserProfile.updateOne({ userId: profile.userId }, { $set: { lastSeenAt: new Date() } }).catch(() => undefined);
    next();
  } catch (err) {
    next(err);
  }
};

export function actorOf(req: Request) {
  if (!req.actor) throw unauthorized();
  return req.actor;
}

export async function scopeOf(req: Request): Promise<ActorScope> {
  req.scopeCache ??= await loadActorScope(actorOf(req));
  return req.scopeCache;
}

export const requirePermission = (...perms: Permission[]): RequestHandler => (req, _res, next) => {
  const actor = req.actor;
  if (!actor) return next(unauthorized());
  if (!perms.some((p) => hasPermission(actor.role, p))) return next(forbidden());
  next();
};

export const rateLimit = (bucket: string, limit: { windowSeconds: number; max: number }, by: "user" | "ip" = "user"): RequestHandler => async (req, res, next) => {
  try {
    const subject = by === "user" ? (req.actor?.id ?? req.ip ?? "anon") : (req.ip ?? "anon");
    const r = await req.ctx.svc.limiter.hit(bucket, subject, limit.windowSeconds, limit.max);
    res.setHeader("RateLimit-Limit", String(limit.max));
    res.setHeader("RateLimit-Remaining", String(Math.max(0, limit.max - r.count)));
    if (!r.allowed) {
      res.setHeader("Retry-After", String(r.retryAfterSeconds));
      throw rateLimited(r.retryAfterSeconds);
    }
    next();
  } catch (err) {
    if (err instanceof AppError) return next(err);
    req.ctx.log.warn({ err: (err as Error).message, bucket }, "rate limiter unavailable");
    if (req.method === "GET") return next();
    next(new AppError(503, "UPSTREAM_UNAVAILABLE", "The service is temporarily unavailable."));
  }
};

export const csrfGuard: RequestHandler = (req, _res, next) => {
  if (["GET", "HEAD", "OPTIONS"].includes(req.method)) return next();
  const origin = req.header("origin");
  if (origin && !req.ctx.env.WEB_ORIGIN.includes(origin.replace(/\/$/, ""))) return next(new AppError(403, "BAD_ORIGIN", "Request origin is not allowed."));
  next();
};

export async function audit(req: Request, action: string, target?: { type: string; id: string }, summary?: string, changes?: unknown): Promise<void> {
  try {
    await AuditLog.create({
      actorId: req.actor?.id ?? "anonymous",
      actorRole: req.actor?.role ?? "system",
      action,
      ...(target ? { targetType: target.type, targetId: target.id } : {}),
      ...(summary ? { summary: summary.slice(0, 400) } : {}),
      ...(changes !== undefined ? { changes } : {}),
      ...(req.ip ? { ip: req.ip.slice(0, 64) } : {}),
      requestId: req.id,
    });
  } catch (err) {
    req.ctx.log.error({ err: (err as Error).message, action }, "audit write failed");
  }
}

export type Handler = (req: Request, res: Response, next: NextFunction) => Promise<void> | void;
