"use client";

import { Alert, Button, Card, CardBody, CardHeader, Input, PageHeader, Table, TableWrap, Td, Th, useToast } from "@acadia/ui";
import { Plus, Trash2 } from "lucide-react";
import { useEffect, useState } from "react";
import { Async, CardSkeleton, Require } from "@/components/common";
import { useAdminMutation, useAdminSettingsQuery } from "@/hooks/queries";
import { api } from "@/lib/api";
import { fmtDateTime } from "@/lib/format";

interface Band {
  minPercent: number;
  letter: string;
  points: number;
}
interface Settings {
  attendanceThresholdPercent: number;
  attendanceWarnMarginPercent: number;
  gradeScale: Band[];
  passGradePoints: number;
  aiRetentionDays: number;
  updatedAt: string | null;
  usingDefaults: boolean;
}
interface Draft {
  attendance: string;
  margin: string;
  pass: string;
  retention: string;
  scale: { minPercent: string; letter: string; points: string }[];
}

const toDraft = (s: Settings): Draft => ({
  attendance: String(s.attendanceThresholdPercent),
  margin: String(s.attendanceWarnMarginPercent),
  pass: String(s.passGradePoints),
  retention: String(s.aiRetentionDays),
  scale: s.gradeScale.map((b) => ({ minPercent: String(b.minPercent), letter: b.letter, points: String(b.points) })),
});

/** What the whole institution counts as “at risk”, “pass” and “grade”. These drive the Digital Twin and every risk alert. */
export function SettingsPage() {
  const res = useAdminSettingsQuery<Settings>();
  return (
    <Require permission="institution:manage_settings">
      <PageHeader title="Policies and settings" description="The rules behind attendance warnings, grades and pass marks. Every change is recorded in the audit log." />
      <Async state={res} skeleton={<CardSkeleton rows={5} />}>
        {(s) => <Form key={s.updatedAt ?? "default"} s={s} onSaved={res.reload} />}
      </Async>
    </Require>
  );
}

function Form({ s, onSaved }: { s: Settings; onSaved: () => void }) {
  const toast = useToast();
  const [d, setD] = useState<Draft>(() => toDraft(s));
  const [note, setNote] = useState<string | null>(null);

  const save = useAdminMutation(async () => {
    const body = {
      attendanceThresholdPercent: Number(d.attendance),
      attendanceWarnMarginPercent: Number(d.margin),
      passGradePoints: Number(d.pass),
      aiRetentionDays: Number(d.retention),
      gradeScale: d.scale.map((b) => ({ minPercent: Number(b.minPercent), letter: b.letter.trim(), points: Number(b.points) })),
    };
    const r = await api.put<{ note?: string }>("/admin/settings", body);
    setNote(r.data.note ?? null);
    toast.success("Settings saved");
    onSaved();
    return r;
  });
  const errs = save.error?.fieldErrors ?? {};
  const num = (v: string) => v.trim() !== "" && Number.isFinite(Number(v));
  const scaleOk = d.scale.length >= 2 && d.scale.every((b) => num(b.minPercent) && num(b.points) && b.letter.trim() !== "");
  const ready = num(d.attendance) && num(d.margin) && num(d.pass) && num(d.retention) && scaleOk;
  const dirty = JSON.stringify(d) !== JSON.stringify(toDraft(s));

  const setBand = (i: number, patch: Partial<Draft["scale"][number]>) => setD({ ...d, scale: d.scale.map((b, j) => (j === i ? { ...b, ...patch } : b)) });

  return (
    <form
      className="space-y-5"
      onSubmit={(e) => {
        e.preventDefault();
        if (ready) void save.run();
      }}
    >
      {s.usingDefaults ? (
        <Alert tone="sea" title="Using the built-in defaults">
          Nobody has changed these yet. Saving stores your own version.
        </Alert>
      ) : s.updatedAt ? (
        <p className="text-sm text-ink-3">Last changed {fmtDateTime(s.updatedAt)}.</p>
      ) : null}
      {save.error && !Object.keys(errs).length ? (
        <Alert tone="danger" title="Couldn’t save">
          {save.error.message}
        </Alert>
      ) : null}
      {note ? (
        <Alert tone="warn" title="Worth knowing">
          {note}
        </Alert>
      ) : null}

      <Card>
        <CardHeader title="Attendance" description="Students are warned when their attendance gets close to the minimum and flagged once it drops below it." />
        <CardBody className="grid gap-4 sm:grid-cols-2">
          <Input label="Minimum attendance (%)" type="number" min={0} max={100} step="0.5" value={d.attendance} onChange={(e) => setD({ ...d, attendance: e.target.value })} error={errs.attendanceThresholdPercent} hint="Below this a student is at risk of being barred from exams." />
          <Input label="Warning margin (%)" type="number" min={0} max={30} step="0.5" value={d.margin} onChange={(e) => setD({ ...d, margin: e.target.value })} error={errs.attendanceWarnMarginPercent} hint="Warn this many points above the minimum." />
        </CardBody>
      </Card>

      <Card>
        <CardHeader title="Grades" description="How a percentage becomes a letter and grade points. The bands apply to results entered from now on; recorded results keep their grades." />
        <CardBody className="space-y-4">
          <Input label="Pass mark (grade points)" type="number" min={0} max={10} step="0.5" value={d.pass} onChange={(e) => setD({ ...d, pass: e.target.value })} error={errs.passGradePoints} hint="A subject at or above this many grade points counts as passed." containerClassName="max-w-xs" />
          <TableWrap>
            <Table>
              <thead>
                <tr>
                  <Th>From (%)</Th>
                  <Th>Letter</Th>
                  <Th>Grade points</Th>
                  <Th>
                    <span className="sr-only">Remove</span>
                  </Th>
                </tr>
              </thead>
              <tbody>
                {d.scale.map((b, i) => (
                  <tr key={i}>
                    <Td className="w-40">
                      <Input label={`Band ${i + 1} starts at`} hideLabel type="number" min={0} max={100} value={b.minPercent} onChange={(e) => setBand(i, { minPercent: e.target.value })} />
                    </Td>
                    <Td className="w-32">
                      <Input label={`Band ${i + 1} letter`} hideLabel value={b.letter} maxLength={3} onChange={(e) => setBand(i, { letter: e.target.value })} />
                    </Td>
                    <Td className="w-40">
                      <Input label={`Band ${i + 1} grade points`} hideLabel type="number" min={0} max={10} step="0.5" value={b.points} onChange={(e) => setBand(i, { points: e.target.value })} />
                    </Td>
                    <Td className="text-right">
                      <Button type="button" variant="ghost" size="sm" disabled={d.scale.length <= 2} onClick={() => setD({ ...d, scale: d.scale.filter((_, j) => j !== i) })} aria-label={`Remove band ${i + 1}`}>
                        <Trash2 size={14} aria-hidden />
                      </Button>
                    </Td>
                  </tr>
                ))}
              </tbody>
            </Table>
          </TableWrap>
          {errs.gradeScale ? <p className="text-sm text-danger-text">{errs.gradeScale}</p> : null}
          <Button type="button" variant="secondary" size="sm" disabled={d.scale.length >= 15} onClick={() => setD({ ...d, scale: [...d.scale, { minPercent: "", letter: "", points: "" }] })}>
            <Plus size={14} aria-hidden /> Add a band
          </Button>
          <p className="text-[13px] text-ink-3">List bands from the highest to the lowest. The last one should start at 0 so every mark gets a grade.</p>
        </CardBody>
      </Card>

      <Card>
        <CardHeader title="AI records" />
        <CardBody>
          <Input label="Keep AI activity records for (days)" type="number" min={1} max={365} value={d.retention} onChange={(e) => setD({ ...d, retention: e.target.value })} error={errs.aiRetentionDays} hint="Only metadata is kept: which feature, model and outcome. Older records are deleted automatically." containerClassName="max-w-xs" />
        </CardBody>
      </Card>

      <div className="flex items-center gap-3">
        <Button type="submit" loading={save.busy} disabled={!ready || !dirty}>
          Save settings
        </Button>
        {dirty ? (
          <Button type="button" variant="ghost" onClick={() => setD(toDraft(s))}>
            Discard changes
          </Button>
        ) : null}
      </div>
    </form>
  );
}
