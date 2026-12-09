"use client";

import { Alert, Button, Input, Modal, Textarea, useToast } from "@acadia/ui";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { useGrievanceMutation } from "@/hooks/queries";
import { api } from "@/lib/api";
import { fmtBytes } from "@/lib/format";
import { useGrievancesBase, type GrievanceRow } from "./shared";

const MIN = 15;
const MAX = 4000;
const MAX_FILE = 5 * 1024 * 1024;

/** A student describes a problem in their own words. The AI triage that follows is only a suggestion for the administrators. */
export function SubmitDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const router = useRouter();
  const toast = useToast();
  const base = useGrievancesBase();
  const [description, setDescription] = useState("");
  const [location, setLocation] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [fileError, setFileError] = useState<string | null>(null);

  const submit = useGrievanceMutation(async () => {
    const form = new FormData();
    form.set("description", description.trim());
    if (location.trim()) form.set("location", location.trim());
    if (file) form.set("attachment", file);
    const r = await api.upload<GrievanceRow>("/grievances", form);
    toast.success("Grievance submitted", `Your reference is ${r.data.referenceId}. You’ll be notified when it’s reviewed.`);
    setDescription("");
    setLocation("");
    setFile(null);
    onClose();
    router.push(`${base}/${r.data.id}`);
    return r;
  });
  const errs = submit.error?.fieldErrors ?? {};
  const length = description.trim().length;
  const ready = length >= MIN && length <= MAX && !fileError;

  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (ready) void submit.run();
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      wide
      title="Raise a grievance"
      description="Describe what’s wrong, where, and since when. Administrators read every grievance; you can add more details later in the conversation."
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" form="grievance-form" loading={submit.busy} disabled={!ready}>
            Submit grievance
          </Button>
        </>
      }
    >
      <form id="grievance-form" onSubmit={onSubmit} className="space-y-4">
        {submit.error && !Object.keys(errs).length ? <Alert tone="danger" title="Couldn’t submit">{submit.error.message}</Alert> : null}
        <Textarea
          label="What happened?"
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          rows={7}
          maxLength={MAX}
          required
          error={errs.description}
          hint={length < MIN ? `At least ${MIN} characters (${length} so far). Say what, where and since when.` : `${length} / ${MAX}`}
        />
        <Input label="Where?" hint="Optional. A room, building or place, such as “Boys hostel mess” or “CSE lab 3”." value={location} onChange={(e) => setLocation(e.target.value)} maxLength={120} error={errs.location} />
        <div>
          <Input
            label="Attach a photo or PDF"
            type="file"
            accept="image/png,image/jpeg,application/pdf"
            hint={`Optional. PNG, JPEG or PDF, up to ${fmtBytes(MAX_FILE)}.`}
            error={fileError ?? undefined}
            onChange={(e) => {
              const f = e.target.files?.[0] ?? null;
              setFile(f);
              setFileError(f && f.size > MAX_FILE ? `That file is ${fmtBytes(f.size)}. The limit is ${fmtBytes(MAX_FILE)}.` : null);
            }}
          />
        </div>
      </form>
    </Modal>
  );
}
