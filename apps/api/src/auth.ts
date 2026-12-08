import { ac, acRoles } from "@acadia/permissions";
import { Course, Department, passwordResetEmail, UserProfile, verificationEmail, type ApiEnv, type Logger, type Mailer, type MongoHandle } from "@acadia/server-core";
import { betterAuth } from "better-auth";
import { mongodbAdapter } from "better-auth/adapters/mongodb";
import { admin } from "better-auth/plugins/admin";
import { customSession } from "better-auth/plugins/custom-session";

/**
 * Better Auth owns identity (users, sessions, accounts, verification tokens) in its own
 * MongoDB collections. Role lives in `UserProfile` and is read from MongoDB on every request.
 */
export function createAuth(env: ApiEnv, mongo: MongoHandle, mailer: Mailer, log: Logger) {
  const production = env.NODE_ENV === "production";
  const send = (kind: string, to: string, build: () => { subject: string; text: string; html?: string | undefined }) => {
    void mailer.send({ to, ...build() }).catch((err: unknown) => log.error({ kind, err: (err as Error).message }, "auth email failed to send"));
  };

  return betterAuth({
    appName: "AcadiaSphere",
    baseURL: env.BETTER_AUTH_URL,
    secret: env.BETTER_AUTH_SECRET,
    // No `client` is passed: Atlas free tier or local dev may not use transactions cleanly across adapters.
    database: mongodbAdapter(mongo.db),
    trustedOrigins: env.WEB_ORIGIN,
    emailAndPassword: {
      enabled: true,
      minPasswordLength: 10,
      maxPasswordLength: 128,
      requireEmailVerification: true,
      resetPasswordTokenExpiresIn: 3600,
      revokeSessionsOnPasswordReset: true,
      sendResetPassword: async ({ user, url }) => send("reset", user.email, () => passwordResetEmail(user.name || "there", url)),
    },
    emailVerification: {
      sendOnSignUp: true,
      sendOnSignIn: true,
      autoSignInAfterVerification: true,
      expiresIn: 24 * 3600,
      sendVerificationEmail: async ({ user, url }) => send("verify", user.email, () => verificationEmail(user.name || "there", url)),
    },
    ...(env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET
      ? { socialProviders: { google: { clientId: env.GOOGLE_CLIENT_ID, clientSecret: env.GOOGLE_CLIENT_SECRET } } }
      : {}),
    account: { accountLinking: { enabled: true, trustedProviders: ["google"] } },
    session: { expiresIn: 7 * 24 * 3600, updateAge: 24 * 3600 },
    rateLimit: { enabled: env.NODE_ENV !== "test", window: 60, max: 30, storage: "database" },
    advanced: {
      cookiePrefix: "acadia",
      useSecureCookies: production,
      defaultCookieAttributes: { httpOnly: true, sameSite: "lax", secure: production },
    },
    plugins: [
      admin({
        ac,
        roles: acRoles,
        defaultRole: "student",
        adminRoles: ["institution_admin"],
      }),
      customSession(async ({ user, session }) => {
        const p = await UserProfile.findOne({ userId: user.id }).lean();
        const [dept, course] = p
          ? await Promise.all([
              p.departmentId ? Department.findById(p.departmentId).select("name code").lean() : null,
              p.courseId ? Course.findById(p.courseId).select("name code").lean() : null,
            ])
          : [null, null];
        return {
          session,
          user: {
            ...user,
            role: p?.role ?? ((user as { role?: string }).role as "student" | "faculty" | "institution_admin" | "placement_officer" | undefined) ?? "student",
            active: p ? p.active !== false : true,
            rollNumber: p?.rollNumber ?? null,
            semester: p?.semester ?? null,
            phone: p?.phone ?? null,
            bio: p?.bio ?? null,
            department: dept ? { id: String(dept._id), name: dept.name, code: dept.code } : null,
            course: course ? { id: String(course._id), name: course.name, code: course.code } : null,
          },
        };
      }),
    ],
    databaseHooks: {
      user: {
        create: {
          after: async (user) => {
            const email = user.email.toLowerCase();
            const role = env.BOOTSTRAP_ADMIN_EMAIL && email === env.BOOTSTRAP_ADMIN_EMAIL.toLowerCase() ? "institution_admin" : "student";
            await UserProfile.updateOne({ userId: user.id }, { $setOnInsert: { userId: user.id, email, name: user.name || email.split("@")[0], role, active: true } }, { upsert: true });
            if (role === "institution_admin") {
              await mongo.db.collection("user").updateOne({ email }, { $set: { role } }).catch(() => undefined);
            }
          },
        },
      },
    },
  });
}

export type Auth = ReturnType<typeof createAuth>;
