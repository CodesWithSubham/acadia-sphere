"use client";

import {
  BarList,
  buttonClasses,
  Card,
  CardBody,
  CardHeader,
  Stat,
} from "@acadia/ui";
import Link from "next/link";
import { Async, CardSkeleton } from "@/components/common";
import { fmtNum, fmtPct, humanize } from "@/lib/format";
import {
  MOCK_ADMIN_INSTITUTION,
  MOCK_ADMIN_JOBS,
  MOCK_ADMIN_SYSTEM,
  MOCK_DEPARTMENTS,
  mockLoaded,
} from "@/lib/mock-data";
import { ROLE_LABEL, roleHome } from "@/lib/roles";
import { useSession } from "@/lib/session";
import { AttentionList, StatRow, Welcome } from "./shared";

interface Institution {
  scope: "institution";
  users: Record<string, number>;
  students: number;
  documents: Record<string, number>;
  assessments: Record<string, number>;
  grievances: {
    total: number;
    byStatus: Record<string, number>;
    open: number;
    averageResolutionHours: number | null;
  };
  attendance: {
    academicSession: string | null;
    studentsWithData: number;
    belowThreshold: number;
    thresholdPercent: number;
  };
  academics: {
    studentsWithResults: number;
    averageCgpa: number | null;
    studentsWithBacklogs: number;
    byDepartment: {
      departmentId: string | null;
      students: number;
      averageCgpa: number | null;
      studentsWithBacklogs: number;
    }[];
  };
}
interface System {
  dependencies: Record<string, boolean>;
  ai: {
    ollamaReachable: boolean;
    chatModelInstalled: boolean;
    embeddingModelInstalled: boolean;
  };
}

const hours = (h: number | null) =>
  h === null ? "—" : h < 48 ? `${fmtNum(h, 0)} h` : `${fmtNum(h / 24, 1)} days`;

export function AdminDashboard() {
  const { user } = useSession();
  const home = roleHome(user.role);
  // TODO: <Fetch live institution analytics via useApi<Institution>("/analytics/institution")>
  const inst = mockLoaded<Institution>(MOCK_ADMIN_INSTITUTION);
  // TODO: <Fetch departments via useApi<{ id: string; name: string; code: string }[]>("/departments")>
  const depts = mockLoaded(MOCK_DEPARTMENTS);
  // TODO: <Fetch jobs summary via useApi<{ summary: Record<string, number> }>("/admin/jobs", { pageSize: 1 }, { pollMs: 30000 })>
  const jobs = mockLoaded<{ summary: Record<string, number> }>(MOCK_ADMIN_JOBS);
  // TODO: <Fetch system status via useApi<System>("/admin/system", undefined, { pollMs: 30000 })>
  const system = mockLoaded<System>(MOCK_ADMIN_SYSTEM);
  const deptName = (id: string | null) =>
    depts.data?.find((d) => d.id === id)?.code ?? "No department";

  const down = system.data
    ? Object.values(system.data.dependencies).filter((up) => !up).length +
      (system.data.ai.ollamaReachable ? 0 : 1)
    : 0;

  return (
    <>
      <Welcome subtitle="Bengal Institute of Technology at a glance." />
      <Async state={inst} skeleton={<CardSkeleton rows={4} />}>
        {(d) => {
          const waiting =
            (d.grievances.byStatus.submitted ?? 0) +
            (d.grievances.byStatus.pending_review ?? 0);
          const activeUsers = Object.values(d.users).reduce((a, b) => a + b, 0);
          return (
            <>
              <StatRow>
                <Stat
                  label="Active users"
                  value={fmtNum(activeUsers)}
                  hint={`${fmtNum(d.students)} students`}
                />
                <Stat
                  label="Open complaints"
                  value={d.grievances.open}
                  hint={`Average resolution ${hours(d.grievances.averageResolutionHours)}`}
                  tone={waiting > 0 ? "warn" : undefined}
                />
                <Stat
                  label="Below attendance requirement"
                  value={
                    d.attendance.studentsWithData
                      ? fmtNum(d.attendance.belowThreshold)
                      : "—"
                  }
                  hint={
                    d.attendance.studentsWithData
                      ? `of ${fmtNum(d.attendance.studentsWithData)} students, under ${d.attendance.thresholdPercent}%`
                      : "No attendance recorded"
                  }
                  tone={d.attendance.belowThreshold > 0 ? "warn" : undefined}
                />
                <Stat
                  label="Average CGPA"
                  value={
                    d.academics.averageCgpa === null
                      ? "—"
                      : fmtNum(d.academics.averageCgpa, 2)
                  }
                  hint={`${fmtNum(d.academics.studentsWithBacklogs)} with backlogs`}
                />
              </StatRow>

              <div className="grid gap-5 lg:grid-cols-2">
                <Card>
                  <CardHeader title="Needs your attention" />
                  <AttentionList
                    items={[
                      {
                        key: "review",
                        count: waiting,
                        text: "complaints are waiting for your review",
                        href: `${home}/grievances`,
                        tone: "danger",
                      },
                      {
                        key: "docs",
                        count: d.documents.failed ?? 0,
                        text: "documents couldn’t be processed",
                        href: `${home}/documents`,
                        tone: "danger",
                      },
                      {
                        key: "docs-wait",
                        count:
                          (d.documents.pending ?? 0) +
                          (d.documents.processing ?? 0),
                        text: "documents are still being read",
                        href: `${home}/documents`,
                      },
                      {
                        key: "drafts",
                        count: d.assessments.draft ?? 0,
                        text: "assessments are drafts, not yet published",
                        href: `${home}/assessments`,
                      },
                      {
                        key: "jobs",
                        count: jobs.data?.summary.failed ?? 0,
                        text: "background jobs failed",
                        href: `${home}/jobs`,
                        tone: "danger",
                      },
                      {
                        key: "down",
                        count: down,
                        text:
                          down === 1
                            ? "service is not reachable"
                            : "services are not reachable",
                        href: `${home}/jobs`,
                        tone: "danger",
                      },
                    ]}
                  />
                </Card>
                <Card>
                  <CardHeader
                    title="People"
                    description="Active accounts by role."
                    actions={
                      <Link
                        href={`${home}/users`}
                        className={buttonClasses("secondary", "sm")}
                      >
                        Manage users
                      </Link>
                    }
                  />
                  <CardBody>
                    <BarList
                      items={Object.entries(d.users)
                        .sort((a, b) => b[1] - a[1])
                        .map(([role, n]) => ({
                          label:
                            ROLE_LABEL[role as keyof typeof ROLE_LABEL] ??
                            humanize(role),
                          value: n,
                        }))}
                    />
                  </CardBody>
                </Card>
              </div>

              <Card className="mt-5">
                <CardHeader
                  title="Results by department"
                  description="Average CGPA of students who have recorded results, and how many have backlogs."
                />
                <CardBody>
                  {d.academics.byDepartment.length === 0 ? (
                    <p className="text-sm text-ink-3">
                      No results recorded yet.
                    </p>
                  ) : (
                    <BarList
                      max={10}
                      items={d.academics.byDepartment.map((x) => ({
                        label: `${deptName(x.departmentId)} · ${x.students} students`,
                        value: x.averageCgpa ?? 0,
                        display:
                          x.averageCgpa === null
                            ? "—"
                            : `${fmtNum(x.averageCgpa, 2)}${x.studentsWithBacklogs ? ` · ${x.studentsWithBacklogs} with backlogs` : ""}`,
                      }))}
                    />
                  )}
                </CardBody>
              </Card>

              <div className="mt-5 grid gap-5 lg:grid-cols-2">
                <Card>
                  <CardHeader
                    title="Complaints by status"
                    actions={
                      <Link
                        href={`${home}/grievances`}
                        className={buttonClasses("secondary", "sm")}
                      >
                        Open grievances
                      </Link>
                    }
                  />
                  <CardBody>
                    {d.grievances.total === 0 ? (
                      <p className="text-sm text-ink-3">No complaints yet.</p>
                    ) : (
                      <BarList
                        items={Object.entries(d.grievances.byStatus)
                          .sort((a, b) => b[1] - a[1])
                          .map(([s, n]) => ({ label: humanize(s), value: n }))}
                      />
                    )}
                  </CardBody>
                </Card>
                <Card>
                  <CardHeader
                    title="Learning material"
                    description="Documents and assessments across every subject."
                    actions={
                      <Link
                        href={`${home}/documents`}
                        className={buttonClasses("secondary", "sm")}
                      >
                        Open documents
                      </Link>
                    }
                  />
                  <CardBody className="space-y-4">
                    <div>
                      <div className="mb-1.5 text-[13px] font-medium text-ink-2">
                        Documents
                      </div>
                      {Object.keys(d.documents).length === 0 ? (
                        <p className="text-sm text-ink-3">None yet.</p>
                      ) : (
                        <BarList
                          items={Object.entries(d.documents).map(([s, n]) => ({
                            label: humanize(s),
                            value: n,
                          }))}
                        />
                      )}
                    </div>
                    <div>
                      <div className="mb-1.5 text-[13px] font-medium text-ink-2">
                        Assessments
                      </div>
                      {Object.keys(d.assessments).length === 0 ? (
                        <p className="text-sm text-ink-3">None yet.</p>
                      ) : (
                        <BarList
                          items={Object.entries(d.assessments).map(
                            ([s, n]) => ({ label: humanize(s), value: n }),
                          )}
                        />
                      )}
                    </div>
                  </CardBody>
                </Card>
              </div>
              <p className="mt-4 text-xs text-ink-3">
                Attendance rate used: {fmtPct(d.attendance.thresholdPercent)}{" "}
                minimum. Change it under Policies and settings.
              </p>
            </>
          );
        }}
      </Async>
    </>
  );
}
