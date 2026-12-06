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
import { fmtNum, fmtPct } from "@/lib/format";
import {
  MOCK_DEPARTMENTS,
  MOCK_OFFICER_ANALYTICS,
  mockLoaded,
} from "@/lib/mock-data";
import { roleHome } from "@/lib/roles";
import { useSession } from "@/lib/session";
import { StatRow, Welcome } from "./shared";

interface Analytics {
  students: number;
  assessed: number;
  averageScore: number | null;
  bands: Record<string, number>;
  topMissingSkills: {
    skill: string;
    students: number;
    percentOfAssessed: number;
  }[];
  byDepartment: {
    departmentId: string | null;
    students: number;
    assessed: number;
    averageScore: number | null;
  }[];
  note: string;
}
const BAND_COLOR: Record<string, string> = {
  "Placement ready": "var(--ok)",
  "Almost ready": "var(--chart-2)",
  Developing: "var(--chart-3)",
  "Early stage": "var(--danger)",
  "Not assessed": "var(--chart-5)",
};
const BAND_ORDER = [
  "Placement ready",
  "Almost ready",
  "Developing",
  "Early stage",
  "Not assessed",
];

export function OfficerDashboard() {
  const { user } = useSession();
  const home = roleHome(user.role);
  // TODO: <Fetch live placement analytics via useApi<Analytics>("/placement/analytics")>
  const a = mockLoaded<Analytics>(MOCK_OFFICER_ANALYTICS);
  // TODO: <Fetch departments via useApi<{ id: string; name: string; code: string }[]>("/departments")>
  const depts = mockLoaded(MOCK_DEPARTMENTS);
  const deptName = (id: string | null) =>
    depts.data?.find((d) => d.id === id)?.code ?? "No department";

  return (
    <>
      <Welcome subtitle="How ready students are for the roles they’re aiming at." />
      <Async state={a} skeleton={<CardSkeleton rows={4} />}>
        {(d) => {
          const ready = d.bands["Placement ready"] ?? 0;
          return (
            <>
              <StatRow>
                <Stat label="Students you can see" value={fmtNum(d.students)} />
                <Stat
                  label="With a readiness score"
                  value={fmtNum(d.assessed)}
                  hint={
                    d.students
                      ? `${fmtPct((d.assessed / d.students) * 100)} of students`
                      : undefined
                  }
                />
                <Stat
                  label="Average score"
                  value={
                    d.averageScore === null ? "—" : fmtNum(d.averageScore, 1)
                  }
                  hint="Out of 100"
                />
                <Stat
                  label="Placement ready"
                  value={fmtNum(ready)}
                  tone={ready > 0 ? "ok" : undefined}
                />
              </StatRow>
              <div className="grid gap-5 lg:grid-cols-2">
                <Card>
                  <CardHeader
                    title="Where students stand"
                    actions={
                      <Link
                        href={`${home}/placement`}
                        className={buttonClasses("secondary", "sm")}
                      >
                        Open Placement
                      </Link>
                    }
                  />
                  <CardBody>
                    <BarList
                      items={BAND_ORDER.map((b) => ({
                        label: b,
                        value: d.bands[b] ?? 0,
                        color: BAND_COLOR[b] ?? "var(--chart-5)",
                      }))}
                    />
                  </CardBody>
                </Card>
                <Card>
                  <CardHeader
                    title="Skills missing most often"
                    description="Share of scored students who don’t yet show the skill."
                  />
                  <CardBody>
                    {d.topMissingSkills.length === 0 ? (
                      <p className="text-sm text-ink-3">
                        Nothing to show until students add their skills.
                      </p>
                    ) : (
                      <BarList
                        max={100}
                        items={d.topMissingSkills.slice(0, 6).map((s) => ({
                          label: s.skill,
                          value: s.percentOfAssessed,
                          display: `${s.percentOfAssessed}%`,
                        }))}
                      />
                    )}
                  </CardBody>
                </Card>
              </div>
              <Card className="mt-5">
                <CardHeader title="Average readiness by department" />
                <CardBody>
                  {d.byDepartment.length === 0 ? (
                    <p className="text-sm text-ink-3">No students yet.</p>
                  ) : (
                    <BarList
                      max={100}
                      items={d.byDepartment.map((x) => ({
                        label: `${deptName(x.departmentId)} · ${x.assessed} of ${x.students} scored`,
                        value: x.averageScore ?? 0,
                        display:
                          x.averageScore === null
                            ? "—"
                            : fmtNum(x.averageScore, 1),
                      }))}
                    />
                  )}
                </CardBody>
              </Card>
              <p className="mt-4 max-w-3xl text-xs text-ink-3">{d.note}</p>
            </>
          );
        }}
      </Async>
    </>
  );
}
