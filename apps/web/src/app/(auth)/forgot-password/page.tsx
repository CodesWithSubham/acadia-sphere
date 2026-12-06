"use client";

import { Alert, Button, Input, useToast } from "@acadia/ui";
import Link from "next/link";
import { useState } from "react";
import { AuthShell } from "@/components/auth-shell";

export default function ForgotPasswordPage() {
  const toast = useToast();
  const [email, setEmail] = useState("");
  const [busy] = useState(false);
  const [sent, setSent] = useState(false);
  const [error] = useState<string | null>(null);

  async function submit(e: React.SubmitEvent) {
    e.preventDefault();
    // TODO: <Request reset link via authClient.requestPasswordReset({ email: email.trim(), redirectTo: "/reset-password" })>
    toast.info("TODO: <Implement forgot password request>");
    setSent(true);
  }

  return (
    <AuthShell
      title="Reset your password"
      subtitle="Enter your email and we’ll send a link that works for one hour."
      footer={
        <Link href="/login" className="prose-link">
          Back to sign in
        </Link>
      }
    >
      {sent ? (
        <Alert tone="ok" title="Check your inbox">
          If that address has an account, a reset link is on its way.
        </Alert>
      ) : (
        <form onSubmit={submit} className="flex flex-col gap-4" noValidate>
          {error ? <Alert tone="danger">{error}</Alert> : null}
          <Input
            label="Email"
            type="email"
            autoComplete="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
          <Button type="submit" loading={busy} disabled={!email}>
            Send reset link
          </Button>
        </form>
      )}
    </AuthShell>
  );
}
