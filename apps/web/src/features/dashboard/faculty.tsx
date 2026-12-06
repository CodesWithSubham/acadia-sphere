"use client";

import {
  Badge,
  buttonClasses,
  Card,
  CardBody,
  CardHeader,
  EmptyState,
  Stat,
} from "@acadia/ui";
import Link from "next/link";
import { Async, CardSkeleton, StatusBadge } from "@/components/common";
import { useSubjects, type SubjectOption } from "@/components/pickers";
import { fmtDate, fmtNum, fmtPct } from "@/lib/format";
import {
  MOCK_FACULTY_DRAFTS,
  MOCK_FACULTY_GRIEVANCES,
  MOCK_SUBJECT_ANALYTICS,
  mockLoaded,
} from "@/lib/mock-data";
import { roleHome } from "@/lib/roles";
import { useSession } from "@/lib/session";
import type { AssessmentRow } from "@/features/assessments/shared";
import { statusLabel, type GrievanceRow } from "@/features/grievances/shared";
import { AttentionList, StatRow, Welcome } from "./shared";

interface SubjectAnalytics {
  academicSession: string | null;
  enrolledStudents: number;
  attendance: {
    recorded: number;
    averagePercent: number | null;
    shortage: number;
    watch: number;
    thresholdPercent: number;
  };
  assessments: {
    published: number;
    attempts: number;
    averagePercent: number | null;
  };
  weakestTopics: { topic: string; averageScore: number; students: number }[];
  strongestTopics: { topic: string; averageScore: number; students: number }[];
  privacy: string;
}

export function FacultyDashboard() {
  const { user } = useSession();
  const home = roleHome(user.role);
  const subjects = useSubjects();
  // TODO: <Fetch draft assessments via useApi<AssessmentRow[]>("/assessments", { status: "draft", pageSize: 5 })>
  const drafts = mockLoaded<AssessmentRow[]>(MOCK_FACULTY_DRAFTS);
  // TODO: <Fetch assigned grievances via useApi<GrievanceRow[]>("/grievances", { pageSize: 20 })>
  const complaints = mockLoaded<GrievanceRow[]>(MOCK_FACULTY_GRIEVANCES);
  const mine =
    complaints.data?.filter(
      (g) => g.status === "assigned" || g.status === "in_progress",
    ) ?? [];
  const unanswered = mine.filter((g) => g.status === "assigned");

  return (
    <>
      <Welcome
        subtitle={
          user.department
            ? `${user.department.name}. Here’s how your subjects are doing.`
            : "Here’s how your subjects are doing."
        }
      />

      <StatRow>
        <Stat
          label="Subjects you teach"
          value={subjects.data ? subjects.data.length : "—"}
        />
        <Stat
          label="Drafts to review"
          value={drafts.data ? (drafts.meta?.total ?? drafts.data.length) : "—"}
          hint="Assessments not yet published"
          tone={drafts.data && drafts.data.length > 0 ? "warn" : undefined}
        />
        <Stat
          label="Complaints assigned to you"
          value={complaints.data ? mine.length : "—"}
          hint={
            complaints.data ? `${unanswered.length} not started` : undefined
          }
          tone={unanswered.length > 0 ? "warn" : undefined}
        />
        <Stat
          label="Documents"
          value={
            <Link
              href={`${home}/documents`}
              className="text-[18px] underline-offset-2 hover:underline"
            >
              Manage
            </Link>
          }
          hint="Notes, syllabi, question papers"
        />
      </StatRow>

      <h2 className="mb-3 font-display text-xl font-semibold">Your subjects</h2>
      <Async state={subjects} skeleton={<CardSkeleton rows={3} />}>
        {(rows) =>
          rows.length === 0 ? (
            <Card>
              <EmptyState title="No subjects assigned yet">
                An administrator assigns subjects to you. Until then there’s
                nothing to show here.
              </EmptyState>
            </Card>
          ) : (
            <div className="grid gap-5 lg:grid-cols-2">
              {rows.map((s) => (
                <SubjectCard key={s.id} subject={s} home={home} />
              ))}
            </div>
          )
        }
      </Async>

      <div className="mt-6 grid gap-5 lg:grid-cols-2">
        <Card>
          <CardHeader title="Needs your attention" />
          <AttentionList
            items={[
              {
                key: "drafts",
                count: drafts.meta?.total ?? drafts.data?.length ?? 0,
                text: "assessments are drafted and waiting for your review",
                href: `${home}/assessments`,
              },
              {
                key: "new",
                count: unanswered.length,
                text: "complaints assigned to you haven’t been started",
                href: `${home}/grievances`,
                tone: "danger",
              },
            ]}
          />
        </Card>
        <Card>
          <CardHeader
            title="Complaints assigned to you"
            actions={
              mine.length ? (
                <Link
                  href={`${home}/grievances`}
                  className={buttonClasses("secondary", "sm")}
                >
                  Open all
                </Link>
              ) : undefined
            }
          />
          <CardBody className="p-0">
            <Async state={complaints} skeleton={<CardSkeleton rows={2} />}>
              {() =>
                mine.length === 0 ? (
                  <p className="px-5 py-4 text-sm text-ink-2">
                    None right now.
                  </p>
                ) : (
                  <ul className="divide-y divide-line">
                    {mine.slice(0, 5).map((g) => (
                      <li key={g.id}>
                        <Link
                          href={`${home}/grievances/${g.id}`}
                          className="block px-5 py-3 text-sm hover:bg-surface-2 focus-visible:bg-surface-2"
                        >
                          <div className="flex items-center justify-between gap-3">
                            <span className="font-medium text-ink">
                              {g.referenceId}
                            </span>
                            <StatusBadge
                              status={g.status}
                              label={statusLabel(g.status)}
                            />
                          </div>
                          <p className="mt-1 line-clamp-2 text-ink-2">
                            {g.summary ?? g.description}
                          </p>
                          <p className="mt-1 text-xs text-ink-3">
                            Raised {fmtDate(g.createdAt)}
                          </p>
                        </Link>
                      </li>
                    ))}
                  </ul>
                )
              }
            </Async>
          </CardBody>
        </Card>
      </div>
    </>
  );
}

function SubjectCard({
  subject,
  home,
}: {
  subject: SubjectOption;
  home: string;
}) {
  // TODO: <Fetch live subject analytics via useApi<SubjectAnalytics>(`/analytics/subjects/${subject.id}`)>
  const analyticsData = MOCK_SUBJECT_ANALYTICS[subject.id] ?? {
    academicSession: "2026-27",
    enrolledStudents: 0,
    attendance: {
      recorded: 0,
      averagePercent: null,
      shortage: 0,
      watch: 0,
      thresholdPercent: 75,
    },
    assessments: { published: 0, attempts: 0, averagePercent: null },
    weakestTopics: [],
    strongestTopics: [],
    privacy: "",
  };
  const a = mockLoaded<SubjectAnalytics>(analyticsData);
  return (
    <Card>
      <CardHeader
        title={subject.name}
        description={
          <>
            {subject.code} · semester {subject.semesterNumber}
            {a.data?.academicSession ? ` · ${a.data.academicSession}` : ""}
          </>
        }
        actions={
          <Link
            href={`${home}/students`}
            className={buttonClasses("secondary", "sm")}
          >
            Students
            <span className="sr-only"> in {subject.name}</span>
          </Link>
        }
      />
      <CardBody>
        <Async state={a} skeleton={<div className="h-28" aria-busy="true" />}>
          {(d) => (
            <div className="space-y-4">
              <div className="grid grid-cols-3 gap-4">
                <Stat label="Students" value={d.enrolledStudents} />
                <Stat
                  label="Avg attendance"
                  value={
                    d.attendance.averagePercent === null
                      ? "—"
                      : fmtPct(d.attendance.averagePercent)
                  }
                  hint={d.attendance.recorded ? undefined : "Not recorded yet"}
                />
                <Stat
                  label="Avg quiz score"
                  value={
                    d.assessments.averagePercent === null
                      ? "—"
                      : fmtPct(d.assessments.averagePercent)
                  }
                  hint={`${fmtNum(d.assessments.attempts)} attempts, ${d.assessments.published} published`}
                />
              </div>
              {d.attendance.shortage + d.attendance.watch > 0 ? (
                <p className="flex flex-wrap items-center gap-2 text-sm text-ink-2">
                  {d.attendance.shortage > 0 ? (
                    <Badge tone="danger">
                      {d.attendance.shortage} below{" "}
                      {d.attendance.thresholdPercent}%
                    </Badge>
                  ) : null}
                  {d.attendance.watch > 0 ? (
                    <Badge tone="warn">
                      {d.attendance.watch} close to the limit
                    </Badge>
                  ) : null}
                </p>
              ) : null}
              <div>
                <div className="mb-1.5 text-[13px] font-medium text-ink-2">
                  Topics students find hardest
                </div>
                {d.weakestTopics.length === 0 ? (
                  <p className="text-sm text-ink-3">
                    Not enough results yet. Topic averages need at least 3
                    students.
                  </p>
                ) : (
                  <ul className="space-y-1.5 text-sm">
                    {d.weakestTopics.slice(0, 3).map((t) => (
                      <li
                        key={t.topic}
                        className="flex items-baseline justify-between gap-3"
                      >
                        <span className="min-w-0 text-ink">{t.topic}</span>
                        <span className="shrink-0 tabular-nums text-ink-2">
                          {fmtPct(t.averageScore)} · {t.students} students
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          )}
        </Async>
      </CardBody>
    </Card>
  );
}
