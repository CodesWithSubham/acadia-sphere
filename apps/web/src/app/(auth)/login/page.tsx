"use client";

import { Alert, Button, Input } from "@acadia/ui";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useState, type FormEvent } from "react";
import { AuthShell } from "@/components/auth-shell";
import { usePublicConfigQuery } from "@/hooks/queries";
import { authClient } from "@/lib/auth-client";
import { safeNext } from "@/lib/safe-next";

const URL_ERRORS: Record<string, string> = {
  invalid_token: "That verification link is invalid or has expired. Sign in and we’ll send a new one.",
  token_expired: "That link has expired. Sign in and we’ll send a new one.",
  access_denied: "Google sign-in was cancelled.",
  unable_to_create_user: "We couldn’t create your account from that Google sign-in.",
};

function LoginForm() {
  const router = useRouter();
  const params = useSearchParams();
  const next = safeNext(params.get("next"));
  const urlError = params.get("error");
  const justReset = params.get("reset") === "1";
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(urlError ? (URL_ERRORS[urlError] ?? "Sign-in didn’t complete. Try again.") : null);
  const [unverified, setUnverified] = useState(false);
  const [resent, setResent] = useState(false);
  const publicConfig = usePublicConfigQuery();
  const google = publicConfig.data?.googleSignIn ?? false;

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    setUnverified(false);
    const { error: err } = await authClient.signIn.email({ email: email.trim(), password, callbackURL: next });
    setBusy(false);
    if (!err) return router.replace(next);
    if (err.status === 403 || /verif/i.test(err.message ?? "") || err.code === "EMAIL_NOT_VERIFIED") {
      setUnverified(true);
      setError("Verify your email address first. We’ve just sent you a new link.");
    } else if (err.status === 429) setError("Too many sign-in attempts. Wait a few seconds and try again.");
    else if (err.status === 401 || err.status === 400) setError("That email and password don’t match an account.");
    else setError("We couldn’t sign you in. Try again in a moment.");
  }

  async function resend() {
    const { error: err } = await authClient.sendVerificationEmail({ email: email.trim(), callbackURL: "/" });
    if (!err) setResent(true);
  }

  return (
    <AuthShell
      title="Sign in"
      subtitle="Use the email address your institution registered."
      footer={
        <>
          New here?{" "}
          <Link href="/register" className="prose-link">
            Create an account
          </Link>
        </>
      }
    >
      <form onSubmit={submit} className="flex flex-col gap-4" noValidate>
        {justReset && !error ? <Alert tone="ok">Password updated. Sign in with the new one.</Alert> : null}
        {error ? <Alert tone={unverified ? "warn" : "danger"}>{error}</Alert> : null}
        {resent ? <Alert tone="ok">Verification email sent. Check your inbox.</Alert> : null}
        <Input label="Email" type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
        <Input label="Password" type="password" autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} />
        <div className="flex justify-end">
          <Link href="/forgot-password" className="prose-link text-[13px]">
            Forgot your password?
          </Link>
        </div>
        <Button type="submit" loading={busy} disabled={!email || !password}>
          Sign in
        </Button>
        {unverified && !resent ? (
          <Button variant="secondary" onClick={resend}>
            Send the verification email again
          </Button>
        ) : null}
        {google ? (
          <>
            <div className="flex items-center gap-3 text-xs text-ink-3">
              <span className="h-px flex-1 bg-line" /> or <span className="h-px flex-1 bg-line" />
            </div>
            <Button variant="secondary" onClick={() => void authClient.signIn.social({ provider: "google", callbackURL: next })}>
              Continue with Google
            </Button>
          </>
        ) : null}
      </form>
    </AuthShell>
  );
}

export default function LoginPage() {
  return (
    <Suspense>
      <LoginForm />
    </Suspense>
  );
}
