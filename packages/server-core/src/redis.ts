import { createHash } from "node:crypto";
import { Redis } from "ioredis";
import { RateLimiterRedis, RateLimiterRes } from "rate-limiter-flexible";
import { rateLimited } from "./errors";

/**
 * BullMQ requires `maxRetriesPerRequest: null`; the same setting is fine for the rate limiter and cache.
 * Upstash needs TLS, which ioredis enables automatically for `rediss://` URLs.
 */
export function createRedis(url: string, name: string): Redis {
  return new Redis(url, { maxRetriesPerRequest: null, enableReadyCheck: true, connectionName: name, lazyConnect: false });
}

export interface RateLimitResult {
  allowed: boolean;
  count: number;
  retryAfterSeconds: number;
}

export class RateLimiter {
  private readonly limiters = new Map<string, RateLimiterRedis>();

  constructor(
    private readonly redis: Redis,
    private readonly prefix: string,
  ) {}

  private getLimiter(bucket: string, windowSeconds: number, max: number): RateLimiterRedis {
    const key = `${bucket}:${windowSeconds}:${max}`;
    let limiter = this.limiters.get(key);
    if (!limiter) {
      limiter = new RateLimiterRedis({
        storeClient: this.redis,
        keyPrefix: `${this.prefix}:rl:${bucket}`,
        points: max,
        duration: windowSeconds,
      });
      this.limiters.set(key, limiter);
    }
    return limiter;
  }

  async hit(bucket: string, subject: string, windowSeconds: number, max: number): Promise<RateLimitResult> {
    const limiter = this.getLimiter(bucket, windowSeconds, max);
    try {
      const res = await limiter.consume(subject);
      return {
        allowed: true,
        count: max - res.remainingPoints,
        retryAfterSeconds: 0,
      };
    } catch (err) {
      if (err instanceof RateLimiterRes) {
        return {
          allowed: false,
          count: max,
          retryAfterSeconds: Math.max(1, Math.ceil(err.msBeforeNext / 1000)),
        };
      }
      throw err;
    }
  }

  /** Throws a 429 `AppError` when the subject is over the limit. */
  async enforce(bucket: string, subject: string, limit: { windowSeconds: number; max: number }): Promise<void> {
    const r = await this.hit(bucket, subject, limit.windowSeconds, limit.max);
    if (!r.allowed) throw rateLimited(r.retryAfterSeconds);
  }
}

/** JSON cache. Keys MUST include everything that changes the answer, notably the viewer's permission scope. */
export class Cache {
  constructor(
    private readonly redis: Redis,
    private readonly prefix: string,
  ) {}

  /** Stable short hash for building keys from arbitrary parts (never put raw user text in a key). */
  static key(...parts: (string | number | readonly string[])[]): string {
    return createHash("sha256").update(JSON.stringify(parts)).digest("hex").slice(0, 32);
  }

  async get<T>(namespace: string, key: string): Promise<T | undefined> {
    try {
      const raw = await this.redis.get(`${this.prefix}:cache:${namespace}:${key}`);
      return raw ? (JSON.parse(raw) as T) : undefined;
    } catch {
      return undefined; // a cache failure must never break a request
    }
  }

  async set(namespace: string, key: string, value: unknown, ttlSeconds: number): Promise<void> {
    try {
      await this.redis.set(`${this.prefix}:cache:${namespace}:${key}`, JSON.stringify(value), "EX", ttlSeconds);
    } catch {
      /* best effort */
    }
  }
}
