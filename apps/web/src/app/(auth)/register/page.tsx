"use client";

import { Alert, Button, Input, useToast } from "@acadia/ui";
import Link from "next/link";
import { useState } from "react";
import { AuthShell } from "@/components/auth-shell";

export default function RegisterPage() {
  const toast = useToast();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [busy] = useState(false);
  const [error] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  const mismatch = confirm.length > 0 && confirm !== password;
  const tooShort = password.length > 0 && password.length < 10;

  async function submit(e: React.SubmitEvent) {
    e.preventDefault();
    if (password.length < 10 || mismatch) return;
    // TODO: <Register account via authClient.signUp.email({ name: name.trim(), email: email.trim(), password, callbackURL: "/" })>
    toast.info("TODO: <Implement account registration>");
    setDone(true);
  }

  if (done) {
    return (
      <AuthShell
        title="Check your email"
        subtitle={
          <>
            We sent a verification link to{" "}
            <strong className="font-semibold text-ink">{email}</strong>. Open it
            to finish creating your account.
          </>
        }
        footer={
          <Link href="/login" className="prose-link">
            Back to sign in
          </Link>
        }
      >
        <Alert tone="sea">
          The link works for 24 hours. If nothing arrives in a few minutes,
          check your spam folder, then try signing in to get a new one.
        </Alert>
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
        <Input
          label="Full name"
          autoComplete="name"
          required
          value={name}
          onChange={(e) => setName(e.target.value)}
        />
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
          autoComplete="new-password"
          required
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          hint="At least 10 characters."
          error={tooShort ? "Use at least 10 characters." : undefined}
        />
        <Input
          label="Confirm password"
          type="password"
          autoComplete="new-password"
          required
          value={confirm}
          onChange={(e) => setConfirm(e.target.value)}
          error={mismatch ? "The passwords don’t match." : undefined}
        />
        <Button
          type="submit"
          loading={busy}
          disabled={
            !name.trim() ||
            !email ||
            password.length < 10 ||
            password !== confirm
          }
        >
          Create account
        </Button>
      </form>
    </AuthShell>
  );
}
