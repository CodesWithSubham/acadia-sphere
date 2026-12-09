"use client";

import { GRIEVANCE_CATEGORIES, PRIORITIES, type GrievanceCategory, type GrievanceStatus, type Priority } from "@acadia/types";
import { Alert, Badge, Button, Card, CardBody, CardHeader, Checkbox, ConfirmDialog, Input, Modal, PageHeader, Select, Textarea, useToast } from "@acadia/ui";
import { ArrowLeft, Download, RefreshCw, Send } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { Async, CardSkeleton, Detail, StatusBadge } from "@/components/common";
import { useGrievanceDetailQuery, useGrievanceMutation, useUsersQuery } from "@/hooks/queries";
import { api } from "@/lib/api";
import { fmtDateTime, fmtPct, timeAgo } from "@/lib/format";
import { useSession } from "@/lib/session";
import {
  ACTION_LABEL, CATEGORY_LABEL, needsNote, PRIORITY_LABEL, PriorityBadge, statusLabel, useGrievancesBase, useIssuesBase,
  type GrievanceRow,
} from "../../_components/shared";

interface Message {
  id: string;
  by: string;
  message: string;
  visibleToStudent?: boolean;
  at: string;
}
interface HistoryItem {
  from: GrievanceStatus | null;
  to: GrievanceStatus;
  note: string | null;
  at: string;
  by: string;
}
interface Classification {
  source: "ai" | "admin" | "keyword" | string;
  category: GrievanceCategory;
  priority: Priority;
  summary: string;
  department: string | null;
  keywords: string[];
  confidence: number | null;
  rationale: string | null;
  note: string | null;
  model: string | null;
  at: string;
}
interface Similar {
  id: string;
  referenceId: string;
  summary: string | null;
  status: GrievanceStatus;
  category: GrievanceCategory | null;
  clusterId: string | null;
  score: number;
}
interface Detail extends GrievanceRow {
  nextStatuses: GrievanceStatus[];
  history: HistoryItem[];
  messages: Message[];
  classifications?: Classification[];
  similar?: Similar[];
  cluster?: { id: string; title: string; status: string; memberCount: number } | null;
}
interface Staff {
  id: string;
  name: string;
  email: string;
  role: string;
}

export function GrievanceDetail({ id }: { id: string }) {
  const { user, can } = useSession();
  const base = useGrievancesBase();
  const isAdmin = can("grievance:review");
  const isStudent = user.role === "student";
  const g = useGrievanceDetailQuery<Detail>(id);

  const back = (
    <Link href={base} className="inline-flex items-center gap-1.5 text-sm text-ink-2 hover:text-ink">
      <ArrowLeft size={14} aria-hidden /> All grievances
    </Link>
  );

  return (
    <Async state={g} skeleton={<CardSkeleton rows={5} />}>
      {(d) => (
        <>
          <PageHeader
            back={back}
            title={d.referenceId}
            description={
              <span className="flex flex-wrap items-center gap-2">
                <StatusBadge status={d.status} label={statusLabel(d.status)} />
                {d.category ? <Badge>{CATEGORY_LABEL[d.category]}</Badge> : null}
                {!isStudent && d.priority ? <PriorityBadge value={d.priority} /> : null}
                <span>Raised {fmtDateTime(d.createdAt)}</span>
              </span>
            }
          />
          <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_21rem]">
            <div className="space-y-5">
              <Card>
                <CardHeader title="The complaint" />
                <CardBody className="space-y-3">
                  <p className="whitespace-pre-wrap text-[15px] leading-relaxed text-ink">{d.description}</p>
                  <dl className="grid gap-3 sm:grid-cols-2">
                    {d.location ? <Detail label="Where">{d.location}</Detail> : null}
                    {d.assignedDepartment ? <Detail label="Handled by">{d.assignedDepartment}</Detail> : null}
                    {d.resolvedAt ? <Detail label="Resolved">{fmtDateTime(d.resolvedAt)}</Detail> : null}
                  </dl>
                  {d.hasAttachment ? (
                    <a href={`/api/v1/grievances/${d.id}/attachment`} className="inline-flex items-center gap-1.5 text-sm font-medium text-brand-text hover:underline">
                      <Download size={14} aria-hidden /> Download attachment
                    </a>
                  ) : null}
                </CardBody>
              </Card>

              <Conversation d={d} onSent={g.reload} />
              <Timeline items={d.history} isStudent={isStudent} />
            </div>

            <div className="space-y-5">
              <ActionsCard d={d} onChanged={g.reload} isAdmin={isAdmin} />
              {isAdmin ? <TriageCard d={d} onChanged={g.reload} /> : null}
              {isStudent ? <StudentHelp status={d.status} /> : null}
              {isAdmin && d.similar && d.similar.length > 0 ? <SimilarCard items={d.similar} /> : null}
            </div>
          </div>
        </>
      )}
    </Async>
  );
}

// conversation
function Conversation({ d, onSent }: { d: Detail; onSent: () => void }) {
  const { user } = useSession();
  const isStudent = user.role === "student";
  const [text, setText] = useState("");
  const [visible, setVisible] = useState(true);
  const closed = d.status === "closed" || (isStudent && d.status === "rejected");
  const send = useGrievanceMutation(async () => {
    const r = await api.post(`/grievances/${d.id}/messages`, { message: text.trim(), visibleToStudent: isStudent ? true : visible });
    setText("");
    onSent();
    return r;
  });
  const errs = send.error?.fieldErrors ?? {};

  return (
    <Card>
      <CardHeader title="Conversation" description={isStudent ? "Replies from the people handling this appear here." : "Notes marked as internal are never shown to the student."} />
      <CardBody className="space-y-4">
        {d.messages.length === 0 ? (
          <p className="text-sm text-ink-3">No messages yet.</p>
        ) : (
          <ol className="space-y-3" aria-label="Messages">
            {d.messages.map((m) => {
              const mine = isStudent && m.by === "you";
              const internal = m.visibleToStudent === false;
              return (
                <li key={m.id} className={`rounded-md border p-3 text-sm ${internal ? "border-warn/40 bg-warn-soft" : mine ? "border-brand/30 bg-brand-soft" : "border-line bg-surface-2"}`}>
                  <div className="flex flex-wrap items-center justify-between gap-2 text-[13px]">
                    <span className="font-medium text-ink">{m.by === "you" ? "You" : m.by === "student" ? "Student" : m.by === "staff" ? "Staff" : m.by === "system" ? "System" : m.by}</span>
                    <span className="flex items-center gap-2 text-ink-3">
                      {internal ? <Badge tone="warn">Internal note</Badge> : null}
                      <time dateTime={m.at}>{timeAgo(m.at)}</time>
                    </span>
                  </div>
                  <p className="mt-1.5 whitespace-pre-wrap text-ink">{m.message}</p>
                </li>
              );
            })}
          </ol>
        )}

        {closed ? (
          <p className="text-sm text-ink-3">{d.status === "closed" ? "This grievance is closed, so the conversation is finished." : "This grievance was rejected. Contact the administration if you disagree."}</p>
        ) : (
          <form
            className="space-y-3 border-t border-line pt-4"
            onSubmit={(e) => {
              e.preventDefault();
              if (text.trim().length >= 2) void send.run();
            }}
          >
            {send.error && !errs.message ? <Alert tone="danger">{send.error.message}</Alert> : null}
            <Textarea label={isStudent ? "Add a message" : "Reply"} value={text} onChange={(e) => setText(e.target.value)} rows={3} maxLength={2000} error={errs.message} hint={`${text.length} / 2000`} />
            <div className="flex flex-wrap items-center justify-between gap-3">
              {!isStudent ? <Checkbox label="Show to the student" hint="Untick to leave an internal note." checked={visible} onChange={(e) => setVisible(e.target.checked)} /> : <span />}
              <Button type="submit" loading={send.busy} disabled={text.trim().length < 2}>
                <Send size={15} aria-hidden /> Send
              </Button>
            </div>
          </form>
        )}
      </CardBody>
    </Card>
  );
}

function Timeline({ items, isStudent }: { items: HistoryItem[]; isStudent: boolean }) {
  return (
    <Card>
      <CardHeader title="What has happened" />
      <CardBody>
        <ol className="space-y-4" aria-label="Status history">
          {[...items].reverse().map((h, i) => (
            <li key={i} className="flex gap-3">
              <span className="mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full bg-brand" aria-hidden />
              <div className="min-w-0 text-sm">
                <p className="text-ink">
                  <span className="font-medium">{statusLabel(h.to)}</span>
                  {h.from && h.from !== h.to ? <span className="text-ink-3"> (from {statusLabel(h.from).toLowerCase()})</span> : null}
                </p>
                {h.note ? <p className="mt-0.5 text-ink-2">{h.note}</p> : null}
                <p className="mt-0.5 text-[13px] text-ink-3">
                  {fmtDateTime(h.at)}
                  {!isStudent || h.by !== "student" ? ` · ${h.by === "you" ? "you" : h.by}` : ""}
                </p>
              </div>
            </li>
          ))}
        </ol>
      </CardBody>
    </Card>
  );
}

// actions
function ActionsCard({ d, onChanged, isAdmin }: { d: Detail; onChanged: () => void; isAdmin: boolean }) {
  const toast = useToast();
  const [target, setTarget] = useState<GrievanceStatus | null>(null);
  const [note, setNote] = useState("");
  const [reclassify, setReclassify] = useState(false);
  const [assign, setAssign] = useState(false);

  const change = useGrievanceMutation<unknown, GrievanceStatus>(async (to) => {
    const r = await api.patch(`/grievances/${d.id}/status`, { status: to, ...(note.trim() ? { note: note.trim() } : {}) });
    toast.success(`Marked ${statusLabel(to).toLowerCase()}`);
    setTarget(null);
    setNote("");
    onChanged();
    return r;
  });

  const next = d.nextStatuses;
  const noteRequired = target ? needsNote(d.status, target) : false;
  if (next.length === 0) {
    return (
      <Card className="p-5">
        <p className="text-sm text-ink-2">{d.status === "closed" ? "This grievance is closed." : "There’s nothing for you to do on this grievance right now."}</p>
      </Card>
    );
  }
  return (
    <Card>
      <CardHeader title={isAdmin ? "Decide" : "What you can do"} />
      <CardBody className="flex flex-col gap-2">
        {next.map((s) => (
          <Button
            key={s}
            variant={s === "approved" || s === "resolved" || s === "closed" ? "primary" : "secondary"}
            onClick={() => (s === "reclassified" && isAdmin ? setReclassify(true) : s === "assigned" && isAdmin ? setAssign(true) : setTarget(s))}
          >
            {ACTION_LABEL[s] ?? statusLabel(s)}
          </Button>
        ))}
      </CardBody>

      <ConfirmDialog
        open={target !== null}
        title={target ? (ACTION_LABEL[target] ?? statusLabel(target)) : ""}
        confirmLabel={target ? (ACTION_LABEL[target] ?? "Confirm") : "Confirm"}
        danger={target === "rejected"}
        busy={change.busy}
        onClose={() => {
          setTarget(null);
          change.clear();
        }}
        onConfirm={() => {
          if (target && (!noteRequired || note.trim())) void change.run(target);
        }}
      >
        <Textarea
          label={noteRequired ? "Reason (required)" : target === "resolved" ? "What was done? (optional)" : "Note (optional)"}
          hint={target === "rejected" ? "The student sees this reason." : target === "resolved" ? "The student is told it’s resolved and can confirm or reopen it." : undefined}
          value={note}
          onChange={(e) => setNote(e.target.value)}
          rows={3}
          maxLength={1000}
        />
        {change.error ? <p className="mt-2 text-danger-text">{change.error.message}</p> : null}
      </ConfirmDialog>
      {isAdmin ? <ReclassifyDialog open={reclassify} d={d} onClose={() => setReclassify(false)} onDone={onChanged} /> : null}
      {isAdmin ? <AssignDialog open={assign} d={d} onClose={() => setAssign(false)} onDone={onChanged} /> : null}
    </Card>
  );
}

function ReclassifyDialog({ open, d, onClose, onDone }: { open: boolean; d: Detail; onClose: () => void; onDone: () => void }) {
  const toast = useToast();
  const [category, setCategory] = useState<GrievanceCategory>(d.category ?? "other");
  const [priority, setPriority] = useState<Priority>(d.priority ?? "medium");
  const [note, setNote] = useState("");
  const save = useGrievanceMutation(async () => {
    const r = await api.post(`/grievances/${d.id}/reclassify`, { category, priority, ...(note.trim() ? { note: note.trim() } : {}) });
    toast.success("Reclassified", "AI won’t overwrite your decision.");
    onClose();
    onDone();
    return r;
  });
  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Reclassify this grievance"
      description="Your choice replaces the AI suggestion and is kept in the record."
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" form="reclassify-form" loading={save.busy}>
            Save classification
          </Button>
        </>
      }
    >
      <form
        id="reclassify-form"
        className="space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          void save.run();
        }}
      >
        {save.error ? <Alert tone="danger">{save.error.message}</Alert> : null}
        <div className="grid gap-4 sm:grid-cols-2">
          <Select label="Category" value={category} onChange={(e) => setCategory(e.target.value as GrievanceCategory)}>
            {GRIEVANCE_CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {CATEGORY_LABEL[c]}
              </option>
            ))}
          </Select>
          <Select label="Priority" value={priority} onChange={(e) => setPriority(e.target.value as Priority)}>
            {PRIORITIES.map((p) => (
              <option key={p} value={p}>
                {PRIORITY_LABEL[p]}
              </option>
            ))}
          </Select>
        </div>
        <Textarea label="Note" hint="Optional. Why you changed it." value={note} onChange={(e) => setNote(e.target.value)} rows={2} maxLength={500} />
      </form>
    </Modal>
  );
}

function AssignDialog({ open, d, onClose, onDone }: { open: boolean; d: Detail; onClose: () => void; onDone: () => void }) {
  const toast = useToast();
  const faculty = useUsersQuery<Staff[]>({ role: "faculty", active: true, pageSize: 100 }, open);
  const admins = useUsersQuery<Staff[]>({ role: "institution_admin", active: true, pageSize: 100 }, open);
  const [assignee, setAssignee] = useState("");
  const [department, setDepartment] = useState("");
  const [note, setNote] = useState("");
  const staff = [...(faculty.data ?? []), ...(admins.data ?? [])];
  const save = useGrievanceMutation(async () => {
    const r = await api.post(`/grievances/${d.id}/assign`, { ...(assignee ? { assignedTo: assignee } : {}), ...(department.trim() ? { assignedDepartment: department.trim() } : {}), ...(note.trim() ? { note: note.trim() } : {}) });
    toast.success("Assigned", assignee ? "They’ve been notified." : undefined);
    onClose();
    onDone();
    return r;
  });
  const ready = !!assignee || !!department.trim();
  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Assign this grievance"
      description="The person you choose can reply and update progress. They won’t see who raised it."
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" form="assign-form" loading={save.busy} disabled={!ready}>
            Assign
          </Button>
        </>
      }
    >
      <form
        id="assign-form"
        className="space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          if (ready) void save.run();
        }}
      >
        {save.error ? <Alert tone="danger">{save.error.message}</Alert> : null}
        <Select label="Staff member" value={assignee} onChange={(e) => setAssignee(e.target.value)} hint={faculty.loading || admins.loading ? "Loading staff…" : undefined}>
          <option value="">No one yet</option>
          {staff.map((s) => (
            <option key={s.id} value={s.id}>
              {s.name} ({s.role === "faculty" ? "faculty" : "administrator"})
            </option>
          ))}
        </Select>
        <Input label="Department or office" hint={d.suggestedRouting ? `AI suggested: ${d.suggestedRouting}` : "Optional."} value={department} onChange={(e) => setDepartment(e.target.value)} maxLength={120} placeholder={d.suggestedRouting ?? ""} />
        <Textarea label="Note" hint="Optional. Context for whoever picks this up." value={note} onChange={(e) => setNote(e.target.value)} rows={2} maxLength={500} />
      </form>
    </Modal>
  );
}

// triage
function TriageCard({ d, onChanged }: { d: Detail; onChanged: () => void }) {
  const toast = useToast();
  const issuesBase = useIssuesBase();
  const reanalyze = useGrievanceMutation(async () => {
    const r = await api.post(`/grievances/${d.id}/reanalyze`);
    toast.success("AI triage queued", "The suggestion refreshes in a moment.");
    onChanged();
    return r;
  });
  const latest = d.classifications?.[0];
  return (
    <Card>
      <CardHeader title="Who raised it and what AI suggested" />
      <CardBody className="space-y-4">
        {d.submittedBy ? (
          <dl className="space-y-3">
            <Detail label="Raised by">
              {d.submittedBy.name}
              {d.submittedBy.rollNumber ? ` (${d.submittedBy.rollNumber})` : ""}
              {d.submittedBy.email ? <div className="text-xs text-ink-3">{d.submittedBy.email}</div> : null}
            </Detail>
            {d.assignedTo ? <Detail label="Assigned to">{d.assignedTo.name}</Detail> : null}
          </dl>
        ) : null}
        <div className="border-t border-line pt-3">
          {d.aiStatus === "failed" ? <Alert tone="warn" title="AI triage didn’t finish">Classify this one yourself. You can also try the AI again.</Alert> : null}
          {d.aiStatus === "pending" ? <p className="text-sm text-ink-2">AI triage is running…</p> : null}
          {d.aiStatus === "overridden" ? <p className="mb-2 text-sm text-ink-2">You or another administrator set the classification, so AI won’t change it.</p> : null}
          {latest ? (
            <dl className="space-y-3">
              <Detail label="Suggested category">
                {CATEGORY_LABEL[latest.category]} · <PriorityBadge value={latest.priority} />
              </Detail>
              <Detail label="Summary">{latest.summary}</Detail>
              {latest.rationale ? <Detail label="Why">{latest.rationale}</Detail> : null}
              {latest.confidence !== null ? <Detail label="Confidence">{fmtPct(latest.confidence * 100)}{latest.confidence < 0.5 ? " (low, please check)" : ""}</Detail> : null}
              {d.suggestedRouting ? <Detail label="Suggested office">{d.suggestedRouting}</Detail> : null}
              {latest.keywords.length > 0 ? (
                <Detail label="Keywords">
                  <span className="flex flex-wrap gap-1.5">
                    {latest.keywords.map((k) => (
                      <Badge key={k}>{k}</Badge>
                    ))}
                  </span>
                </Detail>
              ) : null}
              <p className="text-[13px] text-ink-3">
                {latest.source === "ai" ? `Suggested by ${latest.model ?? "the AI model"}` : latest.source === "admin" ? "Set by an administrator" : "Matched by keywords"} · {timeAgo(latest.at)}
              </p>
            </dl>
          ) : null}
          {d.aiStatus !== "overridden" ? (
            <Button size="sm" variant="secondary" className="mt-3" loading={reanalyze.busy} onClick={() => void reanalyze.run()}>
              <RefreshCw size={14} aria-hidden /> Run AI triage again
            </Button>
          ) : null}
          {reanalyze.error ? <p className="mt-2 text-sm text-danger-text">{reanalyze.error.message}</p> : null}
        </div>
        {d.cluster ? (
          <div className="border-t border-line pt-3 text-sm">
            <span className="text-ink-3">Part of a recurring issue: </span>
            <Link href={`${issuesBase}/${d.cluster.id}`} className="font-medium text-brand-text hover:underline">
              {d.cluster.title}
            </Link>{" "}
            <span className="text-ink-3">({d.cluster.memberCount} complaints)</span>
          </div>
        ) : null}
      </CardBody>
    </Card>
  );
}

function SimilarCard({ items }: { items: Similar[] }) {
  const base = useGrievancesBase();
  return (
    <Card>
      <CardHeader title="Similar complaints" description="Closest wording among other grievances." />
      <ul className="divide-y divide-line">
        {items.map((s) => (
          <li key={s.id} className="px-5 py-3 text-sm">
            <div className="flex items-center justify-between gap-2">
              <Link href={`${base}/${s.id}`} className="font-medium text-brand-text hover:underline">
                {s.referenceId}
              </Link>
              <span className="tabular-nums text-ink-3">{fmtPct(s.score * 100)} alike</span>
            </div>
            {s.summary ? <p className="mt-0.5 text-ink-2">{s.summary}</p> : null}
            <p className="mt-0.5 text-[13px] text-ink-3">
              {statusLabel(s.status)}
              {s.category ? ` · ${CATEGORY_LABEL[s.category]}` : ""}
            </p>
          </li>
        ))}
      </ul>
    </Card>
  );
}

function StudentHelp({ status }: { status: GrievanceStatus }) {
  const text: Partial<Record<GrievanceStatus, string>> = {
    submitted: "Your grievance has been received and is being checked.",
    pending_review: "An administrator will look at it, decide who should handle it, and update you here.",
    approved: "An administrator has accepted it and will route it to the right office.",
    reclassified: "An administrator updated how it’s categorised and will route it.",
    assigned: "It’s with the person or office who will fix it.",
    in_progress: "Work on it has started. You’ll hear back when there’s progress.",
    resolved: "It’s marked resolved. If the problem is really gone, confirm it. If not, reopen it and say what’s still wrong.",
    rejected: "It wasn’t taken forward. The reason is in the history.",
    closed: "You confirmed it’s resolved. Thank you.",
  };
  return (
    <Card className="p-5">
      <h2 className="text-sm font-semibold text-ink">What happens next</h2>
      <p className="mt-1.5 text-sm text-ink-2">{text[status] ?? "We’ll keep you posted here."}</p>
    </Card>
  );
}
