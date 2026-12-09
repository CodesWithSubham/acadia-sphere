"use client";

import { Alert, Button, Input } from "@acadia/ui";
import Link from "next/link";
import { useState, type FormEvent } from "react";
import { AuthShell } from "@/components/auth-shell";
import { authClient } from "@/lib/auth-client";

export default function RegisterPage() {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  const mismatch = confirm.length > 0 && confirm !== password;
  const tooShort = password.length > 0 && password.length < 10;

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (password.length < 10 || mismatch) return;
    setBusy(true);
    setError(null);
    const { error: err } = await authClient.signUp.email({ name: name.trim(), email: email.trim(), password, callbackURL: "/" });
    setBusy(false);
    if (!err) return setDone(true);
    if (err.status === 429) setError("Too many attempts. Wait a minute and try again.");
    else if (err.status === 422 || err.code === "USER_ALREADY_EXISTS") setError("An account with that email may already exist. Try signing in or resetting your password.");
    else setError(err.message || "We couldn’t create the account. Check the details and try again.");
  }

  if (done) {
    return (
      <AuthShell
        title="Check your email"
        subtitle={
          <>
            We sent a verification link to <strong className="font-semibold text-ink">{email}</strong>. Open it to finish creating your account.
          </>
        }
        footer={
          <Link href="/login" className="prose-link">
            Back to sign in
          </Link>
        }
      >
        <Alert tone="sea">The link works for 24 hours. If nothing arrives in a few minutes, check your spam folder, then try signing in to get a new one.</Alert>
      </AuthShell>
    );
  }

  return (
    <AuthShell
      title="Create your account"
      subtitle="New accounts start as students. An administrator changes roles for staff."
      footer={
        <>
          Already registered?{" "}
          <Link href="/login" className="prose-link">
            Sign in
          </Link>
        </>
      }
    >
      <form onSubmit={submit} className="flex flex-col gap-4" noValidate>
        {error ? <Alert tone="danger">{error}</Alert> : null}
        <Input label="Full name" autoComplete="name" required value={name} onChange={(e) => setName(e.target.value)} />
        <Input label="Email" type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
        <Input label="Password" type="password" autoComplete="new-password" required value={password} onChange={(e) => setPassword(e.target.value)} hint="At least 10 characters." error={tooShort ? "Use at least 10 characters." : undefined} />
        <Input label="Confirm password" type="password" autoComplete="new-password" required value={confirm} onChange={(e) => setConfirm(e.target.value)} error={mismatch ? "The passwords don’t match." : undefined} />
        <Button type="submit" loading={busy} disabled={!name.trim() || !email || password.length < 10 || password !== confirm}>
          Create account
        </Button>
      </form>
    </AuthShell>
  );
}
