"use client";

import { Card, EmptyState, Input, PageHeader, Pagination, Table, TableWrap, Td, Th } from "@acadia/ui";
import { useState } from "react";
import { Async, CardSkeleton, Require } from "@/components/common";
import { useAdminAuditQuery } from "@/hooks/queries";
import { fmtDateTime, humanize } from "@/lib/format";

interface Entry {
  id: string;
  at: string;
  actor: { id: string; role: string | null; name: string | null };
  action: string;
  target: { type: string; id: string | null } | null;
  summary: string | null;
  changes: Record<string, unknown> | null;
  requestId: string | null;
}
const PAGE_SIZE = 25;

/** Every sensitive action, who did it and when. Read-only: nothing here can be edited or deleted. */
export function AuditPage() {
  const [action, setAction] = useState("");
  const [targetType, setTargetType] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [page, setPage] = useState(1);
  const res = useAdminAuditQuery<Entry[]>({
    page,
    pageSize: PAGE_SIZE,
    action,
    targetType,
    from: from ? new Date(`${from}T00:00:00`).toISOString() : undefined,
    to: to ? new Date(`${to}T23:59:59`).toISOString() : undefined,
  });
  const reset = (set: (v: string) => void) => (v: string) => {
    set(v);
    setPage(1);
  };

  return (
    <Require permission="audit:read">
      <PageHeader title="Audit log" description="A permanent record of changes to users, structure, policy, grievances and documents. It can be read but never edited." />
      <Card className="mb-4 grid gap-3 p-4 sm:grid-cols-2 lg:grid-cols-4">
        <Input label="Action starts with" value={action} onChange={(e) => reset(setAction)(e.target.value)} placeholder="grievance." hint="For example user., settings., cluster." />
        <Input label="About" value={targetType} onChange={(e) => reset(setTargetType)(e.target.value)} placeholder="grievance" hint="Kind of record, like user or document." />
        <Input label="From" type="date" value={from} onChange={(e) => reset(setFrom)(e.target.value)} />
        <Input label="To" type="date" value={to} onChange={(e) => reset(setTo)(e.target.value)} />
      </Card>
      <Async state={res} skeleton={<CardSkeleton rows={6} />}>
        {(rows) =>
          rows.length === 0 ? (
            <Card>
              <EmptyState title="Nothing recorded for those filters">Try a shorter action prefix or a wider date range.</EmptyState>
            </Card>
          ) : (
            <Card>
              <TableWrap>
                <Table>
                  <thead>
                    <tr>
                      <Th>When</Th>
                      <Th>Who</Th>
                      <Th>What happened</Th>
                    </tr>
                  </thead>
                  <tbody>
                    {rows.map((e) => (
                      <tr key={e.id}>
                        <Td className="whitespace-nowrap align-top text-ink-2">{fmtDateTime(e.at)}</Td>
                        <Td className="align-top">
                          <div className="font-medium text-ink">{e.actor.name ?? "Former user"}</div>
                          <div className="text-xs text-ink-3">{e.actor.role ? humanize(e.actor.role) : ""}</div>
                        </Td>
                        <Td className="max-w-xl align-top">
                          <div className="text-ink">{e.summary ?? humanize(e.action)}</div>
                          <div className="mt-0.5 text-xs text-ink-3">
                            <code className="rounded bg-surface-2 px-1 py-0.5">{e.action}</code>
                            {e.target ? <span> · {e.target.type}{e.target.id ? ` ${String(e.target.id).slice(-8)}` : ""}</span> : null}
                          </div>
                          {e.changes && Object.keys(e.changes).length > 0 ? (
                            <details className="mt-1 text-xs text-ink-2">
                              <summary className="cursor-pointer text-ink-3">Details</summary>
                              <pre className="mt-1 max-h-48 overflow-auto whitespace-pre-wrap rounded bg-surface-2 p-2 text-[12px]">{JSON.stringify(e.changes, null, 2)}</pre>
                            </details>
                          ) : null}
                        </Td>
                      </tr>
                    ))}
                  </tbody>
                </Table>
              </TableWrap>
            </Card>
          )
        }
      </Async>
      <div className="mt-4">
        <Pagination page={page} pageSize={PAGE_SIZE} total={res.meta?.total ?? 0} onPage={setPage} />
      </div>
    </Require>
  );
}
