"use client";

import { Alert, Button, Card, CardBody, CardHeader, Checkbox, Input, PageHeader, Textarea, useToast } from "@acadia/ui";
import { useState, type FormEvent } from "react";
import { Detail } from "@/components/common";
import { useUpdateProfileMutation } from "@/hooks/queries";
import { ROLE_LABEL } from "@/lib/roles";
import { useSession, type Me } from "@/lib/session";

/** Your own details. Role, department and access are set by an administrator and are shown here read-only. */
export function ProfilePage() {
  const { user } = useSession();
  return (
    <>
      <PageHeader
        title="Your profile"
        description="Keep your contact details up to date. Only you and the administrators of your institution can see them."
      />
      <div className="grid gap-5 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <div className="space-y-5">
          <DetailsCard key={`${user.name}|${user.phone}|${user.bio}|${user.rollNumber}|${user.semester}`} user={user} />
          <PasswordCard />
        </div>
        <Card className="self-start">
          <CardHeader title="Your account" description="Set by your institution." />
          <CardBody>
            <dl className="space-y-3">
              <Detail label="Email">{user.email}</Detail>
              <Detail label="Role">{ROLE_LABEL[user.role]}</Detail>
              <Detail label="Department">
                {user.department ? `${user.department.name} (${user.department.code})` : "Not set"}
              </Detail>
              {user.role === "student" ? (
                <Detail label="Course">
                  {user.course ? `${user.course.name} (${user.course.code})` : "Not enrolled yet"}
                </Detail>
              ) : null}
            </dl>
            <p className="mt-4 text-[13px] text-ink-3">
              Need a change to your role, department or email? Ask an administrator.
            </p>
          </CardBody>
        </Card>
      </div>
    </>
  );
}

function DetailsCard({ user }: { user: Me }) {
  const { reload } = useSession();
  const [name, setName] = useState(user.name);
  const [phone, setPhone] = useState(user.phone ?? "");
  const [bio, setBio] = useState(user.bio ?? "");
  const [rollNumber, setRollNumber] = useState(user.rollNumber ?? "");
  const [semester, setSemester] = useState(user.semester ? String(user.semester) : "");
  const isStudent = user.role === "student";

  const body: Record<string, unknown> = {};
  if (name.trim() !== user.name) body.name = name.trim();
  if (phone.trim() !== (user.phone ?? "")) body.phone = phone.trim();
  if (bio.trim() !== (user.bio ?? "")) body.bio = bio.trim();
  if (isStudent && rollNumber.trim() !== (user.rollNumber ?? "")) body.rollNumber = rollNumber.trim();
  if (isStudent && semester !== (user.semester ? String(user.semester) : "") && semester !== "")
    body.semester = Number(semester);
  const dirty = Object.keys(body).length > 0;

  const save = useUpdateProfileMutation();
  const errs = save.error?.fieldErrors ?? {};
  const semesterOk =
    semester === "" || (Number.isInteger(Number(semester)) && Number(semester) >= 1 && Number(semester) <= 12);
  const ready = dirty && name.trim().length >= 2 && semesterOk;

  return (
    <Card>
      <CardHeader title="Details" />
      <CardBody>
        <form
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            if (ready && !save.busy) {
              void save.run(body).then((res) => {
                if (res) void reload();
              });
            }
          }}
        >
          {save.error && !Object.keys(errs).length ? <Alert tone="danger">{save.error.message}</Alert> : null}
          <Input
            label="Full name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            error={errs.name}
            required
            autoComplete="name"
          />
          <Input
            label="Phone"
            type="tel"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            error={errs.phone}
            maxLength={20}
            autoComplete="tel"
            hint="Optional."
          />
          {isStudent ? (
            <div className="grid gap-4 sm:grid-cols-2">
              <Input
                label="Roll number"
                value={rollNumber}
                onChange={(e) => setRollNumber(e.target.value)}
                error={errs.rollNumber}
                maxLength={40}
              />
              <Input
                label="Semester"
                type="number"
                min={1}
                max={12}
                value={semester}
                onChange={(e) => setSemester(e.target.value)}
                error={errs.semester ?? (semesterOk ? undefined : "Use a number from 1 to 12.")}
              />
            </div>
          ) : null}
          <Textarea
            label="About you"
            value={bio}
            onChange={(e) => setBio(e.target.value)}
            error={errs.bio}
            maxLength={500}
            rows={3}
            hint={`${bio.length} of 500 characters.`}
          />
          <div className="flex gap-3">
            <Button type="submit" loading={save.busy} disabled={!ready}>
              Save profile
            </Button>
            {dirty ? (
              <Button
                type="button"
                variant="ghost"
                onClick={() => {
                  setName(user.name);
                  setPhone(user.phone ?? "");
                  setBio(user.bio ?? "");
                  setRollNumber(user.rollNumber ?? "");
                  setSemester(user.semester ? String(user.semester) : "");
                  save.clear();
                }}
              >
                Discard changes
              </Button>
            ) : null}
          </div>
        </form>
      </CardBody>
    </Card>
  );
}

function PasswordCard() {
  const toast = useToast();
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [confirm, setConfirm] = useState("");
  const [others, setOthers] = useState(true);
  const [busy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const mismatch = confirm.length > 0 && confirm !== next;
  const ready = current.length > 0 && next.length >= 10 && next === confirm && next !== current;

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!ready || busy) return;
    // TODO: <Change password via authClient.changePassword({ currentPassword: current, newPassword: next, revokeOtherSessions: others })>
    setError(null);
    setCurrent("");
    setNext("");
    setConfirm("");
    toast.info("TODO: <Implement change password>");
  }

  return (
    <Card>
      <CardHeader
        title="Password"
        description="Use at least 10 characters. Signed in with Google? You can still set one here by using “Forgot password” on the sign-in page."
      />
      <CardBody>
        <form onSubmit={submit} className="space-y-4" noValidate>
          {error ? <Alert tone="danger">{error}</Alert> : null}
          <Input
            label="Current password"
            type="password"
            autoComplete="current-password"
            value={current}
            onChange={(e) => setCurrent(e.target.value)}
          />
          <Input
            label="New password"
            type="password"
            autoComplete="new-password"
            value={next}
            onChange={(e) => setNext(e.target.value)}
            error={
              next.length > 0 && next.length < 10
                ? "Use at least 10 characters."
                : next.length > 0 && next === current
                  ? "Choose a password you haven’t used here."
                  : undefined
            }
          />
          <Input
            label="Confirm new password"
            type="password"
            autoComplete="new-password"
            value={confirm}
            onChange={(e) => setConfirm(e.target.value)}
            error={mismatch ? "The passwords don’t match." : undefined}
          />
          <Checkbox
            label="Sign me out on my other devices"
            checked={others}
            onChange={(e) => setOthers(e.target.checked)}
          />
          <Button type="submit" loading={busy} disabled={!ready}>
            Change password
          </Button>
        </form>
      </CardBody>
    </Card>
  );
}
