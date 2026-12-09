import { pingMongo } from "@acadia/server-core";
import { Router } from "express";
import { ok } from "../http/helpers";

export function healthRoutes(): Router {
  const r = Router();
  r.get("/health", (_req, res) => {
    res.json({ ok: true, status: "alive", time: new Date().toISOString() });
  });
  /** What the sign-in page needs before anyone is signed in. Booleans only: no client ids, no hosts. */
  r.get("/public-config", (req, res) => {
    ok(res, { googleSignIn: !!(req.ctx.env.GOOGLE_CLIENT_ID && req.ctx.env.GOOGLE_CLIENT_SECRET) });
  });
  r.get("/health/ready", async (req, res) => {
    const [mongo, redis] = await Promise.all([
      pingMongo(),
      req.ctx.svc.redis.ping().then(() => true).catch(() => false),
    ]);
    const ready = mongo && redis;
    res.status(ready ? 200 : 503).json({ ok: ready, dependencies: { mongo, redis } });
  });
  return r;
}
