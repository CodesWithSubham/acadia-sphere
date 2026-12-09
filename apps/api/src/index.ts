import { createLogger, createServices, ensureIndexes, EnvError, loadApiEnv, loadDotEnv } from "@acadia/server-core";
import { createApp } from "./app";
import { createAuth } from "./auth";
import type { AppContext } from "./context";

async function main(): Promise<void> {
  loadDotEnv();
  let env;
  try {
    env = loadApiEnv();
  } catch (err) {
    if (err instanceof EnvError) {
      console.error(err.message);
      process.exit(1);
    }
    throw err;
  }
  const log = createLogger("api", env.LOG_LEVEL);
  const svc = await createServices(env, log);
  await ensureIndexes();

  const auth = createAuth(env, svc.mongo, svc.mailer, log);
  const ctx: AppContext = { env, log, svc, auth };
  const app = createApp(ctx);
  const server = app.listen(env.PORT, () => log.info({ port: env.PORT, env: env.NODE_ENV }, "api listening"));
  server.requestTimeout = 120_000;
  server.headersTimeout = 65_000;
  server.keepAliveTimeout = 61_000;

  let closing = false;
  const shutdown = async (signal: string) => {
    if (closing) return;
    closing = true;
    log.info({ signal }, "shutting down");
    const force = setTimeout(() => process.exit(1), 15_000);
    force.unref();
    server.close(async () => {
      await svc.close().catch(() => undefined);
      process.exit(0);
    });
  };
  process.on("SIGTERM", () => void shutdown("SIGTERM"));
  process.on("SIGINT", () => void shutdown("SIGINT"));
  process.on("unhandledRejection", (reason) => log.error({ reason: reason instanceof Error ? reason.message : String(reason) }, "unhandled rejection"));
}

void main().catch((err) => {
  console.error("fatal:", err instanceof Error ? err.message : err);
  process.exit(1);
});
