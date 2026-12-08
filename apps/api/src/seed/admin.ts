import { randomBytes } from "node:crypto";
import { createLogger, createServices, ensureIndexes, EnvError, loadApiEnv, loadDotEnv, UserProfile } from "@acadia/server-core";
import { createAuth } from "../auth";

interface SeedAuthContext {
  password: { hash(p: string): Promise<string> };
  internalAdapter: {
    findUserByEmail(email: string): Promise<{ user: { id: string; emailVerified: boolean } } | null>;
    createUser(u: { email: string; name: string; emailVerified: boolean }): Promise<{ id: string }>;
    linkAccount(a: { userId: string; providerId: string; accountId: string; password: string }): Promise<unknown>;
    updatePassword(userId: string, hash: string): Promise<unknown>;
    findCredentialAccount(userId: string): Promise<unknown>;
  };
}

/**
 * Temporary bootstrap script to create ONE pre-verified `institution_admin` account.
 * Other role accounts (`student`, `faculty`, `placement_officer`) should be created from
 * the Admin -> Users & Roles dashboard UI.
 *
 * Usage: pnpm --filter @acadia/api seed:admin
 */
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
  if (env.NODE_ENV === "production") {
    console.error("Refusing to run temporary admin bootstrap in production (NODE_ENV=production).");
    process.exit(1);
  }

  const email = (env.BOOTSTRAP_ADMIN_EMAIL ?? "admin@acadiasphere.local").toLowerCase();
  const password = env.BOOTSTRAP_ADMIN_PASSWORD ?? `AcadiaAdmin!${randomBytes(6).toString("hex")}`;

  const log = createLogger("seed-admin", "warn");
  const svc = await createServices(env, log);
  try {
    await ensureIndexes();
    const auth = createAuth(env, svc.mongo, svc.mailer, log);
    const authCtx = (await auth.$context) as unknown as SeedAuthContext;
    const hash = await authCtx.password.hash(password);

    const existing = await authCtx.internalAdapter.findUserByEmail(email);
    let userId: string;
    if (!existing) {
      const created = await authCtx.internalAdapter.createUser({
        email,
        name: "Institution Administrator",
        emailVerified: true,
      });
      userId = created.id;
      await authCtx.internalAdapter.linkAccount({
        userId,
        providerId: "credential",
        accountId: userId,
        password: hash,
      });
    } else {
      userId = existing.user.id;
      await svc.mongo.db.collection("user").updateOne({ email }, { $set: { emailVerified: true, role: "institution_admin" } });
      if (await authCtx.internalAdapter.findCredentialAccount(userId)) {
        await authCtx.internalAdapter.updatePassword(userId, hash);
      } else {
        await authCtx.internalAdapter.linkAccount({ userId, providerId: "credential", accountId: userId, password: hash });
      }
    }

    await UserProfile.updateOne(
      { userId },
      {
        $set: {
          userId,
          email,
          name: "Institution Administrator",
          role: "institution_admin",
          active: true,
        },
      },
      { upsert: true },
    );
    await svc.mongo.db.collection("user").updateOne({ email }, { $set: { role: "institution_admin", banned: false, emailVerified: true } });

    console.log("\nTemporary Institution Admin bootstrapped:");
    console.log(`  Email:    ${email}`);
    console.log(`  Password: ${password}`);
    console.log("Sign in at /login and create student/faculty/placement_officer accounts from /admin/users.\n");
  } finally {
    await svc.close();
  }
}

void main().catch((err) => {
  console.error("seed:admin failed:", err instanceof Error ? err.message : err);
  process.exit(1);
});
