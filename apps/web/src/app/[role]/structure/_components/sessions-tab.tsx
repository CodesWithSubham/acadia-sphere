"use client";

import { Badge, Button, Card, CardBody, CardHeader, Checkbox, EmptyState, Input, Modal, useToast } from "@acadia/ui";
import { CalendarPlus } from "lucide-react";
import { useState } from "react";
import { Async, CardSkeleton } from "@/components/common";
import { useAcademicMutation } from "@/hooks/queries";
import { api } from "@/lib/api";
import { fmtDate } from "@/lib/format";
import { FormShell } from "./structure-tab";
import { useSessions, type AcademicSessionRow } from "./shared";

/** Academic years. Exactly one is “current”; enrolments and faculty assignments default to it. */
export function SessionsTab() {
  const sessions = useSessions();
  const toast = useToast();
  const [adding, setAdding] = useState(false);
  const makeCurrent = useAcademicMutation<unknown, AcademicSessionRow>(async (s) => {
    const r = await api.post(`/academic-sessions/${s.id}/make-current`);
    toast.success(`${s.name} is now the current session`);
    return r;
  });

  return (
    <Card>
      <CardHeader
        title="Academic sessions"
        description="The current session is used when you enrol students or assign faculty without naming one."
        actions={
          <Button size="sm" onClick={() => setAdding(true)}>
            <CalendarPlus size={14} aria-hidden /> Add a session
          </Button>
        }
      />
      <CardBody className="p-0">
        {makeCurrent.error ? <p className="px-5 pt-3 text-sm text-danger-text">{makeCurrent.error.message}</p> : null}
        <Async state={sessions} skeleton={<CardSkeleton rows={3} />}>
          {(rows) =>
            rows.length === 0 ? (
              <EmptyState title="No academic sessions yet">Add one, such as 2026-27, and mark it current.</EmptyState>
            ) : (
              <ul className="divide-y divide-line">
                {rows.map((s) => (
                  <li key={s.id} className="flex flex-wrap items-center gap-3 px-5 py-3">
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2 font-medium text-ink">
                        {s.name}
                        {s.current ? <Badge tone="ok">Current</Badge> : null}
                      </div>
                      <div className="text-[13px] text-ink-3">{s.startDate || s.endDate ? `${fmtDate(s.startDate)} to ${fmtDate(s.endDate)}` : "No dates set"}</div>
                    </div>
                    {!s.current ? (
                      <Button variant="secondary" size="sm" loading={makeCurrent.busy} onClick={() => void makeCurrent.run(s)}>
                        Make current
                        <span className="sr-only"> {s.name}</span>
                      </Button>
                    ) : null}
                  </li>
                ))}
              </ul>
            )
          }
        </Async>
      </CardBody>
      <Modal open={adding} onClose={() => setAdding(false)} title="Add an academic session">
        {adding ? (
          <SessionForm
            onClose={() => setAdding(false)}
            onDone={() => {
              setAdding(false);
              sessions.reload();
            }}
          />
        ) : null}
      </Modal>
    </Card>
  );
}

function SessionForm({ onClose, onDone }: { onClose: () => void; onDone: () => void }) {
  const toast = useToast();
  const [name, setName] = useState("");
  const [start, setStart] = useState("");
  const [end, setEnd] = useState("");
  const [current, setCurrent] = useState(false);
  const save = useAcademicMutation(async () => {
    const r = await api.post("/academic-sessions", { name: name.trim(), current, ...(start ? { startDate: start } : {}), ...(end ? { endDate: end } : {}) });
    toast.success("Session added");
    onDone();
    return r;
  });
  const errs = save.error?.fieldErrors ?? {};
  const ready = /^\d{4}-\d{2,4}$/.test(name.trim());
  return (
    <FormShell error={save.error && !Object.keys(errs).length ? save.error.message : undefined} onSubmit={() => ready && void save.run()} onClose={onClose} busy={save.busy} ready={ready} label="Add session">
      <Input label="Name" hint="Use a format like 2026-27." value={name} onChange={(e) => setName(e.target.value)} error={errs.name} placeholder="2027-28" required />
      <div className="grid gap-4 sm:grid-cols-2">
        <Input label="Starts" type="date" value={start} onChange={(e) => setStart(e.target.value)} error={errs.startDate} />
        <Input label="Ends" type="date" value={end} onChange={(e) => setEnd(e.target.value)} error={errs.endDate} />
      </div>
      <Checkbox label="Make this the current session" checked={current} onChange={(e) => setCurrent(e.target.checked)} />
    </FormShell>
  );
}
