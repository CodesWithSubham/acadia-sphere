"use client";

import {
  Badge,
  buttonClasses,
  Card,
  CardBody,
  CardHeader,
  EmptyState,
  OrbitRings,
  Stat,
} from "@acadia/ui";
import Link from "next/link";
import { Async, CardSkeleton, StatusBadge } from "@/components/common";
import { fmtNum, fmtPct } from "@/lib/format";
import {
  MOCK_MY_ANALYTICS,
  MOCK_TWIN_OVERVIEW,
  mockLoaded,
} from "@/lib/mock-data";
import { roleHome } from "@/lib/roles";
import { useSession } from "@/lib/session";

interface Risk {
  kind: string;
  level: string;
  title: string;
  explanation: string;
  recommendation: string;
}
interface TwinOverview {
  term: {
    academicSession: string;
    semesterNumber: number;
    subjectCount: number;
  } | null;
  academics: {
    cgpa: number | null;
    backlogs: number;
    creditsEarned: number;
    semesters: { semester: number; sgpa: number }[];
  };
  attendance: {
    thresholdPercent: number;
    overall: { percent: number | null; status: string } | null;
    shortageSubjects: string[];
  };
  risks: { overall: string; count: number; top: Risk[] };
  forecast: {
    available: boolean;
    reason?: string;
    predictedSgpa?: number;
    lower?: number;
    upper?: number;
    nextSemester?: number;
  };
  placement: { score: number; band: string; roleKey: string } | null;
}
interface MyAnalytics {
  assessments: {
    attempts: number;
    averagePercent: number | null;
    recent: { assessment: string; percent: number | null; at: string | null }[];
    weakestTopics: { topic: string; latest: number; attempts: number }[];
  };
  grievances: { total: number; open: number; resolved: number };
  copilot: { conversations: number };
}

const greeting = () => {
  const h = new Date().getHours();
  return h < 12 ? "Good morning" : h < 17 ? "Good afternoon" : "Good evening";
};

export function StudentDashboard() {
  const { user } = useSession();
  const home = roleHome(user.role);
  // TODO: <Fetch live student overview via useApi<TwinOverview>("/twin/overview")>
  const twin = mockLoaded<TwinOverview>(MOCK_TWIN_OVERVIEW);
  // TODO: <Fetch live personal analytics via useApi<MyAnalytics>("/analytics/me")>
  const mine = mockLoaded<MyAnalytics>(MOCK_MY_ANALYTICS);

  return (
    <>
      <div className="mb-7">
        <h1 className="font-display text-[30px] font-semibold leading-tight tracking-tight sm:text-[34px]">
          {greeting()}, {user.name.split(" ")[0]}
        </h1>
        <p className="mt-1.5 text-[15px] text-ink-2">
          {user.course?.name ?? "Your course"}
          {twin.data?.term
            ? `, semester ${twin.data.term.semesterNumber} of ${twin.data.term.academicSession}`
            : ""}
        </p>
      </div>

      <div className="grid gap-5 lg:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)]">
        <Card>
          <CardHeader
            title="Where you stand"
            description="Each ring is calculated from your recorded results and attendance, with its own scale."
            actions={
              <Link
                href={`${home}/twin`}
                className={buttonClasses("secondary", "sm")}
              >
                Open Digital Twin
              </Link>
            }
          />
          <CardBody>
            <Async
              state={twin}
              skeleton={<div className="h-56" aria-busy="true" />}
            >
              {(t) => (
                <OrbitRings
                  rings={[
                    {
                      label: "Attendance",
                      fraction:
                        t.attendance.overall?.percent != null
                          ? t.attendance.overall.percent / 100
                          : null,
                      display:
                        t.attendance.overall?.percent != null
                          ? fmtPct(t.attendance.overall.percent, 1)
                          : "—",
                      detail: t.attendance.overall
                        ? t.attendance.overall.status === "shortage"
                          ? `Below the ${t.attendance.thresholdPercent}% requirement`
                          : `Requirement is ${t.attendance.thresholdPercent}%`
                        : "No attendance recorded yet",
                    },
                    {
                      label: "CGPA",
                      fraction:
                        t.academics.cgpa != null ? t.academics.cgpa / 10 : null,
                      display: fmtNum(t.academics.cgpa, 2),
                      detail:
                        t.academics.backlogs > 0
                          ? `${t.academics.backlogs} open backlog${t.academics.backlogs > 1 ? "s" : ""}`
                          : "No open backlogs",
                    },
                    {
                      label: "Placement readiness",
                      fraction: t.placement ? t.placement.score / 100 : null,
                      display: t.placement ? fmtNum(t.placement.score, 0) : "—",
                      detail: t.placement
                        ? `${t.placement.band}, for ${t.placement.roleKey.replace(/_/g, " ")}`
                        : "Add your skills in Placement to get one",
                    },
                  ]}
                />
              )}
            </Async>
          </CardBody>
        </Card>

        <Card>
          <CardHeader
            title="What needs attention"
            description="Plain rules on your own data. These are warnings, not predictions."
          />
          <Async state={twin} skeleton={<CardSkeleton />}>
            {(t) =>
              t.risks.top.length === 0 ? (
                <EmptyState title="Nothing is flagged">
                  Your attendance and results are inside the usual limits.
                </EmptyState>
              ) : (
                <ul className="divide-y divide-line">
                  {t.risks.top.map((r, i) => (
                    <li key={i} className="px-5 py-3.5">
                      <div className="flex items-center gap-2">
                        <StatusBadge
                          status={r.level}
                          label={`${r.level[0]!.toUpperCase()}${r.level.slice(1)}`}
                        />
                        <p className="text-sm font-medium">{r.title}</p>
                      </div>
                      <p className="mt-1 text-[13px] text-ink-2">
                        {r.recommendation}
                      </p>
                    </li>
                  ))}
                  {t.risks.count > t.risks.top.length ? (
                    <li className="px-5 py-3 text-[13px]">
                      <Link href={`${home}/twin`} className="prose-link">
                        See all {t.risks.count} flags
                      </Link>
                    </li>
                  ) : null}
                </ul>
              )
            }
          </Async>
        </Card>
      </div>

      <div className="mt-5 grid gap-5 md:grid-cols-3">
        <Card>
          <CardHeader
            title="Practice"
            actions={
              <Link
                href={`${home}/assessments`}
                className="prose-link text-[13px]"
              >
                Open
              </Link>
            }
          />
          <CardBody>
            <Async state={mine} skeleton={<CardSkeleton rows={2} />}>
              {(m) => (
                <Stat
                  label="Average score"
                  value={
                    m.assessments.averagePercent != null
                      ? fmtPct(m.assessments.averagePercent, 0)
                      : "—"
                  }
                  hint={
                    m.assessments.attempts > 0
                      ? `${m.assessments.attempts} submitted attempt${m.assessments.attempts > 1 ? "s" : ""}`
                      : "You haven’t attempted anything yet"
                  }
                />
              )}
            </Async>
          </CardBody>
        </Card>
        <Card>
          <CardHeader
            title="Grievances"
            actions={
              <Link
                href={`${home}/grievances`}
                className="prose-link text-[13px]"
              >
                Open
              </Link>
            }
          />
          <CardBody>
            <Async state={mine} skeleton={<CardSkeleton rows={2} />}>
              {(m) => (
                <Stat
                  label="Open"
                  value={m.grievances.open}
                  tone={m.grievances.open > 0 ? "warn" : undefined}
                  hint={`${m.grievances.resolved} resolved, ${m.grievances.total} in total`}
                />
              )}
            </Async>
          </CardBody>
        </Card>
        <Card>
          <CardHeader
            title="Copilot"
            actions={
              <Link href={`${home}/copilot`} className="prose-link text-[13px]">
                Open
              </Link>
            }
          />
          <CardBody>
            <Async state={mine} skeleton={<CardSkeleton rows={2} />}>
              {(m) => (
                <Stat
                  label="Conversations"
                  value={m.copilot.conversations}
                  hint="Answers always cite your course material"
                />
              )}
            </Async>
          </CardBody>
        </Card>
      </div>

      <Card className="mt-5">
        <CardHeader
          title="Weakest topics"
          description="From your assessment answers, mapped to your subject’s knowledge map."
        />
        <Async state={mine} skeleton={<CardSkeleton />}>
          {(m) =>
            m.assessments.weakestTopics.length === 0 ? (
              <EmptyState
                title="No weak topics yet"
                action={
                  <Link
                    href={`${home}/assessments`}
                    className={buttonClasses("primary", "sm")}
                  >
                    Take a practice quiz
                  </Link>
                }
              >
                Once you submit a practice quiz, the topics you miss most show
                up here with revision suggestions.
              </EmptyState>
            ) : (
              <ul className="divide-y divide-line">
                {m.assessments.weakestTopics.map((w, i) => (
                  <li
                    key={i}
                    className="flex items-center justify-between gap-3 px-5 py-3 text-sm"
                  >
                    <span>{w.topic}</span>
                    <Badge tone={w.latest < 40 ? "danger" : "warn"}>
                      {fmtPct(w.latest, 0)} on your last attempt
                    </Badge>
                  </li>
                ))}
              </ul>
            )
          }
        </Async>
      </Card>
    </>
  );
}
