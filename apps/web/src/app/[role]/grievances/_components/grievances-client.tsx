"use client";

import { GRIEVANCE_CATEGORIES, GRIEVANCE_STATUSES, PRIORITIES } from "@acadia/types";
import { Badge, Button, buttonClasses, Card, EmptyState, Input, PageHeader, Pagination, Select, Table, TableWrap, Tabs, Td, Th } from "@acadia/ui";
import { Paperclip, Plus } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { Async, CardSkeleton, Require, StatusBadge } from "@/components/common";
import { useGrievancesQuery } from "@/hooks/queries";
import { fmtDate, timeAgo } from "@/lib/format";
import { useSession } from "@/lib/session";
import { IssuesPanel } from "./issues-panel";
import { OverviewPanel } from "./overview-panel";
import { CATEGORY_LABEL, PRIORITY_LABEL, PriorityBadge, snippet, statusLabel, useGrievancesBase, type GrievanceRow } from "./shared";
import { SubmitDialog } from "./submit-dialog";

const PAGE_SIZE = 15;
type Tab = "complaints" | "issues" | "overview";

export function GrievancesPage({ initialTab = "complaints" }: { initialTab?: Tab }) {
  const { user, can } = useSession();
  const isAdmin = can("grievance:review");
  const [tab, setTab] = useState<Tab>(isAdmin ? initialTab : "complaints");
  const [submitting, setSubmitting] = useState(false);

  const description =
    user.role === "student"
      ? "Raise a problem on campus and follow what happens to it. Administrators review every grievance."
      : user.role === "faculty"
        ? "Grievances an administrator has assigned to you. You can reply and update progress; the student’s identity isn’t shown."
        : "Review what AI triage suggested, decide, assign, and watch for problems that keep coming back.";

  return (
    <Require permission={["grievance:submit", "grievance:read_own", "grievance:read_assigned", "grievance:review"]}>
      <PageHeader
        title="Grievances"
        description={description}
        actions={
          can("grievance:submit") ? (
            <Button onClick={() => setSubmitting(true)}>
              <Plus size={16} aria-hidden /> Raise a grievance
            </Button>
          ) : undefined
        }
      />
      {isAdmin ? (
        <>
          <Tabs
            label="Grievance views"
            value={tab}
            onChange={setTab}
            tabs={[
              { value: "complaints", label: "Complaints" },
              { value: "issues", label: "Recurring issues" },
              { value: "overview", label: "Overview" },
            ]}
          />
          <div className="mt-5">{tab === "complaints" ? <ComplaintList /> : tab === "issues" ? <IssuesPanel /> : <OverviewPanel />}</div>
        </>
      ) : (
        <ComplaintList />
      )}
      <SubmitDialog open={submitting} onClose={() => setSubmitting(false)} />
    </Require>
  );
}

function ComplaintList() {
  const { user } = useSession();
  const base = useGrievancesBase();
  const isAdmin = user.role === "institution_admin";
  const isStudent = user.role === "student";
  const [status, setStatus] = useState("");
  const [category, setCategory] = useState("");
  const [priority, setPriority] = useState("");
  const [q, setQ] = useState("");
  const [page, setPage] = useState(1);

  const list = useGrievancesQuery<GrievanceRow[]>(
    { page, pageSize: PAGE_SIZE, status, category: isStudent ? undefined : category, priority: isStudent ? undefined : priority, q },
    true,
  );
  const reset = <T,>(set: (v: T) => void) => (v: T) => {
    set(v);
    setPage(1);
  };
  const filtered = !!(status || category || priority || q);

  return (
    <>
      <Card className="mb-4 grid gap-3 p-4 sm:grid-cols-2 lg:grid-cols-4">
        <Input label="Search" type="search" value={q} onChange={(e) => reset(setQ)(e.target.value)} placeholder={isAdmin ? "Reference like GRV-2026-… or words" : "Reference or words"} />
        <Select label="Status" value={status} onChange={(e) => reset(setStatus)(e.target.value)}>
          <option value="">Any status</option>
          {GRIEVANCE_STATUSES.map((s) => (
            <option key={s} value={s}>
              {statusLabel(s)}
            </option>
          ))}
        </Select>
        {!isStudent ? (
          <>
            <Select label="Category" value={category} onChange={(e) => reset(setCategory)(e.target.value)}>
              <option value="">Any category</option>
              {GRIEVANCE_CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {CATEGORY_LABEL[c]}
                </option>
              ))}
            </Select>
            <Select label="Priority" value={priority} onChange={(e) => reset(setPriority)(e.target.value)}>
              <option value="">Any priority</option>
              {PRIORITIES.map((p) => (
                <option key={p} value={p}>
                  {PRIORITY_LABEL[p]}
                </option>
              ))}
            </Select>
          </>
        ) : null}
      </Card>

      <Async state={list} skeleton={<CardSkeleton rows={5} />}>
        {(rows) =>
          rows.length === 0 ? (
            <Card>
              <EmptyState title={filtered ? "No grievances match those filters" : isStudent ? "You haven’t raised any grievances" : isAdmin ? "No grievances yet" : "Nothing has been assigned to you"}>
                {isStudent ? "If something on campus isn’t right, raise it here and you’ll see every step." : isAdmin ? "New grievances appear here as students raise them." : "When an administrator assigns a grievance to you it shows up here."}
              </EmptyState>
            </Card>
          ) : isAdmin ? (
            <>
              <Card>
                <TableWrap>
                  <Table>
                    <thead>
                      <tr>
                        <Th>Reference</Th>
                        <Th>Complaint</Th>
                        <Th>Category</Th>
                        <Th>Priority</Th>
                        <Th>Status</Th>
                        <Th>Raised</Th>
                      </tr>
                    </thead>
                    <tbody>
                      {rows.map((g) => (
                        <tr key={g.id}>
                          <Td className="whitespace-nowrap font-medium">
                            <Link href={`${base}/${g.id}`} className="text-brand-text hover:underline">
                              {g.referenceId}
                            </Link>
                          </Td>
                          <Td className="max-w-md">
                            <div className="text-ink">{snippet(g.summary || g.description, 110)}</div>
                            <div className="mt-0.5 flex flex-wrap items-center gap-x-2 text-xs text-ink-3">
                              {g.submittedBy ? <span>{g.submittedBy.name}</span> : null}
                              {g.location ? <span>{g.location}</span> : null}
                              {g.assignedTo ? <span>Assigned to {g.assignedTo.name}</span> : null}
                              {g.hasAttachment ? (
                                <span className="inline-flex items-center gap-1">
                                  <Paperclip size={11} aria-hidden /> Attachment
                                </span>
                              ) : null}
                              {g.clusterId ? <Badge tone="sea">Part of a recurring issue</Badge> : null}
                            </div>
                          </Td>
                          <Td>{g.category ? CATEGORY_LABEL[g.category] : "—"}</Td>
                          <Td>
                            <PriorityBadge value={g.priority} />
                          </Td>
                          <Td>
                            <StatusBadge status={g.status} label={statusLabel(g.status)} />
                          </Td>
                          <Td className="whitespace-nowrap text-ink-2">{timeAgo(g.createdAt)}</Td>
                        </tr>
                      ))}
                    </tbody>
                  </Table>
                </TableWrap>
              </Card>
              <div className="mt-4">
                <Pagination page={page} pageSize={PAGE_SIZE} total={list.meta?.total ?? rows.length} onPage={setPage} />
              </div>
            </>
          ) : (
            <>
              <ul className="space-y-3" aria-label="Grievances">
                {rows.map((g) => (
                  <li key={g.id}>
                    <Card className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <Link href={`${base}/${g.id}`} className="text-[15px] font-semibold text-ink hover:underline">
                            {g.referenceId}
                          </Link>
                          <StatusBadge status={g.status} label={statusLabel(g.status)} />
                          {g.category ? <Badge>{CATEGORY_LABEL[g.category]}</Badge> : null}
                          {!isStudent && g.priority ? <PriorityBadge value={g.priority} /> : null}
                        </div>
                        <p className="mt-1.5 text-sm text-ink-2">{snippet(g.summary || g.description, 180)}</p>
                        <p className="mt-1 text-[13px] text-ink-3">
                          {g.location ? `${g.location} · ` : ""}Raised {fmtDate(g.createdAt)}
                        </p>
                      </div>
                      <Link href={`${base}/${g.id}`} className={buttonClasses("secondary")}>
                        Open<span className="sr-only"> {g.referenceId}</span>
                      </Link>
                    </Card>
                  </li>
                ))}
              </ul>
              <div className="mt-4">
                <Pagination page={page} pageSize={PAGE_SIZE} total={list.meta?.total ?? rows.length} onPage={setPage} />
              </div>
            </>
          )
        }
      </Async>
    </>
  );
}
