import { existsSync } from "node:fs";
import { resolve } from "node:path";
import { AI_DEFAULTS } from "@acadia/config";
import { z } from "zod";

/**
 * Environment validation. Run at startup: a missing or malformed variable stops the
 * process with a message that names the variable but NEVER prints its value.
 */
export class EnvError extends Error {
  constructor(readonly problems: string[]) {
    super(`Invalid environment configuration:\n${problems.map((p) => `  - ${p}`).join("\n")}`);
    this.name = "EnvError";
  }
}

/** An empty `FOO=` line in a .env file should behave like an unset variable. */
const blank = <T extends z.ZodType>(schema: T) => z.preprocess((v) => (v === "" ? undefined : v), schema);
const bool = z.enum(["true", "false"]).transform((v) => v === "true");
const url = z.string().url();

const common = {
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  LOG_LEVEL: z.enum(["fatal", "error", "warn", "info", "debug", "trace", "silent"]).default("info"),
  /** Prefix for BullMQ queues and Redis keys. Use a per-developer value to isolate work on shared Redis. */
  QUEUE_PREFIX: z.string().regex(/^[a-zA-Z0-9_-]{1,40}$/, "letters, digits, - and _ only (max 40)").default("acadia"),

  MONGODB_URI: z.string().regex(/^mongodb(\+srv)?:\/\//, "must start with mongodb:// or mongodb+srv://"),
  MONGODB_DATABASE: z.string().min(1).default("acadia_dev"),

  REDIS_URL: z.string().regex(/^rediss?:\/\//, "must start with redis:// or rediss://"),

  // TODO: <Make Qdrant, R2, AI, and ML env vars required when those feature modules are wired>
  QDRANT_URL: blank(url.optional()),
  QDRANT_API_KEY: blank(z.string().min(1).optional()),
  QDRANT_COLLECTION: z.string().min(1).default("acadia_dev_documents"),

  R2_ACCOUNT_ID: blank(z.string().optional()),
  R2_ACCESS_KEY_ID: blank(z.string().min(1).optional()),
  R2_SECRET_ACCESS_KEY: blank(z.string().min(1).optional()),
  R2_BUCKET: z.string().min(1).default("acadia-dev"),
  R2_ENDPOINT: blank(url.optional()),

  AI_PROVIDER: z.enum(["ollama", "openai", "google", "nvidia", "openrouter", "groq", "custom"]).default("ollama"),
  AI_BASE_URL: blank(url.optional()),
  AI_API_KEY: blank(z.string().optional()),
  AI_CHAT_MODEL: z.string().min(1).default(AI_DEFAULTS.chatModel),
  AI_EMBEDDING_MODEL: z.string().min(1).default(AI_DEFAULTS.embeddingModel),

  ML_SERVICE_URL: url.default("http://localhost:8000"),
  ML_SERVICE_TOKEN: blank(z.string().min(16, "must be at least 16 characters").optional()),
};

const smtp = {
  SMTP_HOST: blank(z.string().optional()),
  SMTP_PORT: z.coerce.number().int().min(1).max(65535).default(465),
  SMTP_SECURE: bool.default(true),
  SMTP_USER: blank(z.string().optional()),
  SMTP_PASSWORD: blank(z.string().optional()),
  EMAIL_FROM: z.string().min(3).default("AcadiaSphere <no-reply@acadiasphere.local>"),
};

const apiSchema = z
  .object({
    ...common,
    ...smtp,
    PORT: z.coerce.number().int().min(1).max(65535).default(4000),
    /** Comma-separated list of browser origins allowed for credentialed CORS. */
    WEB_ORIGIN: z
      .string()
      .min(1)
      .transform((s) => s.split(",").map((o) => o.trim().replace(/\/$/, "")).filter(Boolean))
      .refine((list) => list.length > 0 && list.every((o) => /^https?:\/\/[^\s/]+$/.test(o)), "must be one or more http(s) origins without a path"),
    BETTER_AUTH_SECRET: z.string().min(32, "must be at least 32 characters (openssl rand -base64 32)"),
    BETTER_AUTH_URL: url,
    GOOGLE_CLIENT_ID: blank(z.string().optional()),
    GOOGLE_CLIENT_SECRET: blank(z.string().optional()),
    /** An email that is promoted to institution_admin on first sign-up or via seed:admin. */
    BOOTSTRAP_ADMIN_EMAIL: blank(z.email().optional()),
    BOOTSTRAP_ADMIN_PASSWORD: blank(z.string().min(10).optional()),
    /** Sign-in/sign-up/reset POSTs allowed per IP per 15 minutes (defence in depth on top of Better Auth's own limits). */
    AUTH_RATE_LIMIT_MAX: blank(z.coerce.number().int().min(3).max(1000).optional()),
  })
  .superRefine((v, ctx) => {
    if (!!v.GOOGLE_CLIENT_ID !== !!v.GOOGLE_CLIENT_SECRET) {
      ctx.addIssue({ code: "custom", path: ["GOOGLE_CLIENT_ID"], message: "GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET must be set together (or both left empty)" });
    }
    if (v.NODE_ENV === "production") {
      if (!v.BETTER_AUTH_URL.startsWith("https://")) ctx.addIssue({ code: "custom", path: ["BETTER_AUTH_URL"], message: "must use https in production" });
      if (v.WEB_ORIGIN.some((o) => !o.startsWith("https://"))) ctx.addIssue({ code: "custom", path: ["WEB_ORIGIN"], message: "must use https in production" });
    }
  });

export type ApiEnv = z.infer<typeof apiSchema>;

function parse<S extends z.ZodType>(schema: S, source: NodeJS.ProcessEnv | Record<string, string | undefined>): z.infer<S> {
  const result = schema.safeParse(source);
  if (result.success) return result.data;
  const problems = result.error.issues.map((issue) => {
    const name = String(issue.path[0] ?? "env");
    const missing = issue.code === "invalid_type" && source[name] === undefined;
    return `${name}: ${missing ? "required" : issue.message}`;
  });
  throw new EnvError(problems);
}

export const loadApiEnv = (source: NodeJS.ProcessEnv | Record<string, string | undefined> = process.env): ApiEnv => parse(apiSchema, source);

/** Loads `.env` from the working directory (Node's built-in parser) if it exists. Never overrides real env vars. */
export function loadDotEnv(file = ".env"): boolean {
  const path = resolve(process.cwd(), file);
  if (!existsSync(path)) return false;
  const before = { ...process.env };
  process.loadEnvFile(path);
  for (const [k, v] of Object.entries(before)) if (v !== undefined) process.env[k] = v; // real env wins
  return true;
}
