"use client";

import { Alert, Button, Input } from "@acadia/ui";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useState, type FormEvent } from "react";
import { AuthShell } from "@/components/auth-shell";
import { authClient } from "@/lib/auth-client";

function ResetForm() {
  const router = useRouter();
  const params = useSearchParams();
  const token = params.get("token");
  const invalid = params.get("error") === "INVALID_TOKEN" || !token;
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const mismatch = confirm.length > 0 && confirm !== password;

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!token || password.length < 10 || mismatch) return;
    setBusy(true);
    setError(null);
    const { error: err } = await authClient.resetPassword({ newPassword: password, token });
    setBusy(false);
    if (!err) return router.replace("/login?reset=1");
    setError(err.status === 400 ? "This reset link is invalid or has expired. Ask for a new one." : (err.message ?? "We couldn’t reset the password. Try again."));
  }

  if (invalid)
    return (
      <AuthShell
        title="This link doesn’t work"
        footer={
          <Link href="/forgot-password" className="prose-link">
            Request a new reset link
          </Link>
        }
      >
        <Alert tone="warn">Reset links expire after one hour and work once.</Alert>
      </AuthShell>
    );

  return (
    <AuthShell title="Choose a new password" subtitle="You’ll be signed out everywhere else.">
      <form onSubmit={submit} className="flex flex-col gap-4" noValidate>
        {error ? <Alert tone="danger">{error}</Alert> : null}
        <Input label="New password" type="password" autoComplete="new-password" required value={password} onChange={(e) => setPassword(e.target.value)} hint="At least 10 characters." error={password.length > 0 && password.length < 10 ? "Use at least 10 characters." : undefined} />
        <Input label="Confirm new password" type="password" autoComplete="new-password" required value={confirm} onChange={(e) => setConfirm(e.target.value)} error={mismatch ? "The passwords don’t match." : undefined} />
        <Button type="submit" loading={busy} disabled={password.length < 10 || password !== confirm}>
          Save password
        </Button>
      </form>
    </AuthShell>
  );
}

export default function ResetPasswordPage() {
  return (
    <Suspense>
      <ResetForm />
    </Suspense>
  );
}
