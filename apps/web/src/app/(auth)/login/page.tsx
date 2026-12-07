"use client";

import { Alert, Button, Input, useToast } from "@acadia/ui";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import { AuthShell } from "@/components/auth-shell";
import { usePublicConfigQuery } from "@/hooks/queries";

const URL_ERRORS: Record<string, string> = {
  invalid_token:
    "That verification link is invalid or has expired. Sign in and we'll send a new one.",
  token_expired: "That link has expired. Sign in and we'll send a new one.",
  access_denied: "Google sign-in was cancelled.",
  unable_to_create_user:
    "We couldn't create your account from that Google sign-in.",
};

function LoginForm() {
  const params = useSearchParams();
  const toast = useToast();
  const urlError = params.get("error");
  const justReset = params.get("reset") === "1";
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy] = useState(false);
  const [error] = useState<string | null>(
    urlError
      ? (URL_ERRORS[urlError] ?? "Sign-in didn't complete. Try again.")
      : null,
  );
  const [unverified] = useState(false);
  const [resent, setResent] = useState(false);
  const publicConfig = usePublicConfigQuery();
  const google = publicConfig.data?.googleSignIn ?? false;

  async function submit(e: React.SubmitEvent) {
    e.preventDefault();
    // TODO: <Sign in via authClient.signIn.email({ email: email.trim(), password, callbackURL: safeNext(params.get("next")) })>
    toast.info("TODO: <Implement email/password sign in>");
  }

  async function resend() {
    // TODO: <Resend verification email via authClient.sendVerificationEmail({ email: email.trim(), callbackURL: "/" })>
    setResent(true);
    toast.info("TODO: <Implement resend verification email>");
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
        {justReset && !error ? (
          <Alert tone="ok">Password updated. Sign in with the new one.</Alert>
        ) : null}
        {error ? (
          <Alert tone={unverified ? "warn" : "danger"}>{error}</Alert>
        ) : null}
        {resent ? (
          <Alert tone="ok">Verification email sent. Check your inbox.</Alert>
        ) : null}
        <Input
          label="Email"
          type="email"
          autoComplete="email"
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
        />
        <Input
          label="Password"
          type="password"
          autoComplete="current-password"
          required
          value={password}
          onChange={(e) => setPassword(e.target.value)}
        />
        <div className="flex justify-end">
          <Link href="/forgot-password" className="prose-link text-[13px]">
            Forgot your password?
          </Link>
        </div>
        <Button type="submit" loading={busy} disabled={!email || !password}>
          Sign in
        </Button>
        {unverified && !resent ? (
          <Button type="button" variant="secondary" onClick={resend}>
            Send the verification email again
          </Button>
        ) : null}
        {google ? (
          <>
            <div className="flex items-center gap-3 text-xs text-ink-3">
              <span className="h-px flex-1 bg-line" /> or{" "}
              <span className="h-px flex-1 bg-line" />
            </div>
            <Button
              type="button"
              variant="secondary"
              onClick={() => {
                // TODO: <Sign in with Google via authClient.signIn.social({ provider: "google", callbackURL: next })>
                toast.info("TODO: <Implement Google sign in>");
              }}
            >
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
