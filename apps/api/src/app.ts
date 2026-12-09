import { RATE_LIMITS } from "@acadia/config";
import { toNodeHandler } from "better-auth/node";
import cors from "cors";
import express, { type Express } from "express";
import helmet from "helmet";
import type { AppContext } from "./context";
import { errorHandler, notFoundHandler } from "./http/errors";
import { authenticate, csrfGuard, rateLimit, requestId } from "./http/helpers";
import { adminRoutes } from "./routes/admin";
import { healthRoutes } from "./routes/health";
import { meRoutes } from "./routes/me";
import { recordsRoutes } from "./routes/records";
import { structureRoutes } from "./routes/structure";
import { userRoutes } from "./routes/users";

export function createApp(ctx: AppContext): Express {
  const app = express();
  app.disable("x-powered-by");

  app.use((req, _res, next) => {
    req.ctx = ctx;
    next();
  });
  app.use(requestId);
  app.use(helmet({ contentSecurityPolicy: false, crossOriginResourcePolicy: { policy: "same-site" } }));
  app.use(cors({ origin: ctx.env.WEB_ORIGIN, credentials: true, methods: ["GET", "POST", "PUT", "PATCH", "DELETE"], allowedHeaders: ["content-type", "x-request-id"], exposedHeaders: ["x-request-id", "retry-after"] }));
  app.use((req, res, next) => {
    const started = Date.now();
    res.on("finish", () => {
      if (req.path === "/api/v1/health") return;
      ctx.log.info({ requestId: req.id, method: req.method, path: req.path, status: res.statusCode, ms: Date.now() - started, ...(req.actor ? { userId: req.actor.id, role: req.actor.role } : {}) }, "request");
    });
    next();
  });

  // Better Auth must see the raw body, so it is mounted BEFORE express.json().
  app.use("/api/auth", csrfGuard, (req, res, next) => (req.method === "POST" ? rateLimit("auth", { windowSeconds: RATE_LIMITS.auth.windowSeconds, max: ctx.env.AUTH_RATE_LIMIT_MAX ?? RATE_LIMITS.auth.max }, "ip")(req, res, next) : next()));
  app.all("/api/auth/*splat", toNodeHandler(ctx.auth));

  app.use(express.json({ limit: "256kb" }));

  const v1 = express.Router();
  v1.use(healthRoutes());
  v1.use(csrfGuard);
  v1.use(authenticate);
  v1.use(rateLimit("api", RATE_LIMITS.general));
  v1.use(meRoutes());
  v1.use(userRoutes());
  v1.use(structureRoutes());
  v1.use(recordsRoutes());
  v1.use(adminRoutes());
  app.use("/api/v1", v1);

  app.use(notFoundHandler);
  app.use(errorHandler);
  return app;
}
