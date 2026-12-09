import type { Redis } from "ioredis";
import { connectMongo, type MongoHandle } from "./db";
import type { ApiEnv } from "./env";
import type { Logger } from "./logger";
import { Mailer } from "./email";
import { Cache, RateLimiter, createRedis } from "./redis";

export interface Services {
  mongo: MongoHandle;
  redis: Redis;
  mailer: Mailer;
  cache: Cache;
  limiter: RateLimiter;
  /** Releases every connection. Safe to call once during graceful shutdown. */
  close(): Promise<void>;
}

/** Builds external clients from validated env. */
export async function createServices(env: ApiEnv, log: Logger): Promise<Services> {
  const mongo = await connectMongo(env.MONGODB_URI, env.MONGODB_DATABASE, log);
  const redis = createRedis(env.REDIS_URL, `acadia-${env.QUEUE_PREFIX}`);
  const mailer = new Mailer({
    host: env.SMTP_HOST,
    port: env.SMTP_PORT,
    secure: env.SMTP_SECURE,
    user: env.SMTP_USER,
    password: env.SMTP_PASSWORD,
    from: env.EMAIL_FROM,
  });
  return {
    mongo,
    redis,
    mailer,
    cache: new Cache(redis, env.QUEUE_PREFIX),
    limiter: new RateLimiter(redis, env.QUEUE_PREFIX),
    close: async () => {
      mailer.close();
      await redis.quit().catch(() => undefined);
      await mongo.close();
    },
  };
}
