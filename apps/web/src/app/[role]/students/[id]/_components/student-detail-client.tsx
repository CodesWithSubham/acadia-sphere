"use client";

import { Badge, Card, CardHeader, EmptyState, PageHeader, Stat, Table, TableWrap, Tabs, Td, Th } from "@acadia/ui";
import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { Async, CardSkeleton, StatusBadge } from "@/components/common";
import { MasteryPanel, type DiagnosticsOverview } from "@/components/mastery-panel";
import { PlacementStudentView } from "@/components/placement-student-view";
import {
  useStudentAcademicsQuery,
  useStudentAttendanceQuery,
  useStudentDetailQuery,
  useStudentDiagnosticsQuery,
} from "@/hooks/queries";
import { fmtNum, fmtPct } from "@/lib/format";
import { roleHome } from "@/lib/roles";
import { useSession } from "@/lib/session";
import type { StudentRow } from "../../_components/students-client";

type Tab = "diagnostics" | "academics" | "attendance" | "placement";
const TAB_LABEL: Record<Tab, string> = { diagnostics: "Learning", academics: "Results", attendance: "Attendance", placement: "Placement" };
const TAB_ORDER: Tab[] = ["diagnostics", "academics", "attendance", "placement"];

/** One student, split into the parts of their record the signed-in person is allowed to read. */
export function StudentDetail({ id }: { id: string }) {
  const { user } = useSession();
  // The API says which parts of this student's record are open to the caller.
  const dir = useStudentDetailQuery<StudentRow>(id);
  const row = dir.data;
  const tabs = TAB_ORDER.filter((t) => row?.slices.includes(t));
  const [picked, setPicked] = useState<Tab | null>(null);
  const tab = picked && tabs.includes(picked) ? picked : tabs[0];

  return (
    <>
      <PageHeader
        back={
          <Link href={`${roleHome(user.role)}/students`} className="inline-flex items-center gap-1.5 text-sm text-ink-2 hover:text-ink">
            <ArrowLeft size={14} aria-hidden /> All students
          </Link>
        }
        title={row?.name ?? "Student"}
        description={row ? `${row.rollNumber ?? "No roll number"}${row.department ? ` · ${row.department.name}` : ""}${row.semester ? ` · Semester ${row.semester}` : ""}` : undefined}
      />
      {dir.error?.status === 404 ? (
        <Card>
          <EmptyState title="Student not found">Either they don’t exist or their record isn’t open to your role.</EmptyState>
        </Card>
      ) : (
      <Async state={dir} skeleton={<CardSkeleton rows={4} />}>
        {() =>
          !row || tabs.length === 0 ? (
            <Card>
              <EmptyState title="Nothing to show">No part of this student’s record is open to your role.</EmptyState>
            </Card>
          ) : (
            <>
              <Tabs label="Student record" value={tab!} onChange={setPicked} tabs={tabs.map((t) => ({ value: t, label: TAB_LABEL[t] }))} />
              <div className="mt-5">
                {tab === "diagnostics" ? <LearningTab id={id} /> : null}
                {tab === "academics" ? <AcademicsTab id={id} /> : null}
                {tab === "attendance" ? <AttendanceTab id={id} /> : null}
                {tab === "placement" ? <PlacementStudentView id={id} /> : null}
              </div>
            </>
          )
        }
      </Async>
      )}
    </>
  );
}

function LearningTab({ id }: { id: string }) {
  const data = useStudentDiagnosticsQuery<DiagnosticsOverview>(id);
  return (
    <Async state={data} skeleton={<CardSkeleton rows={4} />}>
      {(d) => <MasteryPanel data={d} own={false} />}
    </Async>
  );
}

interface Academics {
  cgpa: number | null;
  backlogs: number;
  creditsEarned: number;
  semesters: { semester: number; credits: number; sgpa: number | null; subjects: { id: string; subjectCode: string; subjectName: string; academicSession: string; credits: number; percent: number; letter: string; gradePoints: number; status: string; cleared: boolean }[] }[];
}

function AcademicsTab({ id }: { id: string }) {
  const data = useStudentAcademicsQuery<Academics>(id);
  return (
    <Async state={data} skeleton={<CardSkeleton rows={4} />}>
      {(d) => (
        <div className="space-y-5">
          <section aria-label="Summary" className="grid gap-3 sm:grid-cols-3">
            <Stat label="CGPA" value={fmtNum(d.cgpa, 2)} />
            <Stat label="Credits earned" value={d.creditsEarned} />
            <Stat label="Backlogs" value={d.backlogs} tone={d.backlogs > 0 ? "warn" : "ok"} />
          </section>
          {d.semesters.length === 0 ? (
            <Card>
              <EmptyState title="No results recorded yet">Results are entered by the institution at the end of each semester.</EmptyState>
            </Card>
          ) : (
            d.semesters.map((s) => (
              <Card key={s.semester}>
                <CardHeader title={`Semester ${s.semester}`} description={`${s.credits} credits · SGPA ${fmtNum(s.sgpa, 2)}`} />
                <TableWrap>
                  <Table>
                    <thead>
                      <tr>
                        <Th>Subject</Th>
                        <Th className="text-right">Credits</Th>
                        <Th className="text-right">Marks</Th>
                        <Th>Grade</Th>
                        <Th>Result</Th>
                      </tr>
                    </thead>
                    <tbody>
                      {s.subjects.map((x) => (
                        <tr key={x.id}>
                          <Td>
                            <div className="font-medium text-ink">{x.subjectName}</div>
                            <div className="text-xs text-ink-3">{x.subjectCode} · {x.academicSession}</div>
                          </Td>
                          <Td className="text-right tabular-nums">{x.credits}</Td>
                          <Td className="text-right tabular-nums">{fmtPct(x.percent)}</Td>
                          <Td>
                            {x.letter} ({x.gradePoints})
                          </Td>
                          <Td>
                            <StatusBadge status={x.status} />
                            {x.cleared ? <Badge tone="ok" className="ml-1.5">Cleared</Badge> : null}
                          </Td>
                        </tr>
                      ))}
                    </tbody>
                  </Table>
                </TableWrap>
              </Card>
            ))
          )}
        </div>
      )}
    </Async>
  );
}

interface AttendanceReport {
  term: { academicSession: string; semesterNumber: number } | null;
  report: {
    thresholdPercent: number;
    overall: { attended: number; total: number; percent: number | null; status: string } | null;
    subjects: { subjectId: string; subjectName: string; attended: number; total: number; percent: number | null; status: string; advice: string }[];
  };
}

function AttendanceTab({ id }: { id: string }) {
  const data = useStudentAttendanceQuery<AttendanceReport>(id);
  return (
    <Async state={data} skeleton={<CardSkeleton rows={4} />}>
      {(d) => (
        <div className="space-y-5">
          <section aria-label="Summary" className="grid gap-3 sm:grid-cols-3">
            <Stat label="Overall attendance" value={d.report.overall ? fmtPct(d.report.overall.percent, 1) : "—"} tone={d.report.overall?.status === "shortage" ? "danger" : d.report.overall?.status === "watch" ? "warn" : "ok"} hint={d.report.overall ? `${d.report.overall.attended} of ${d.report.overall.total} classes` : undefined} />
            <Stat label="Required" value={`${d.report.thresholdPercent}%`} hint="Set by the institution" />
            <Stat label="Term" value={d.term ? `Sem ${d.term.semesterNumber}` : "—"} hint={d.term?.academicSession} />
          </section>
          {d.report.subjects.length === 0 ? (
            <Card>
              <EmptyState title="No attendance recorded">Nothing has been recorded for the current term in the subjects you can see.</EmptyState>
            </Card>
          ) : (
            <Card>
              <CardHeader title="By subject" description="Faculty see only the subjects they teach." />
              <TableWrap>
                <Table>
                  <thead>
                    <tr>
                      <Th>Subject</Th>
                      <Th className="text-right">Attended</Th>
                      <Th className="text-right">Percent</Th>
                      <Th>Status</Th>
                    </tr>
                  </thead>
                  <tbody>
                    {d.report.subjects.map((s) => (
                      <tr key={s.subjectId}>
                        <Td>
                          <div className="font-medium text-ink">{s.subjectName}</div>
                          <div className="max-w-md text-xs text-ink-3">{s.advice}</div>
                        </Td>
                        <Td className="text-right tabular-nums">
                          {s.attended} / {s.total}
                        </Td>
                        <Td className="text-right tabular-nums">{fmtPct(s.percent, 1)}</Td>
                        <Td>
                          <StatusBadge status={s.status} />
                        </Td>
                      </tr>
                    ))}
                  </tbody>
                </Table>
              </TableWrap>
            </Card>
          )}
        </div>
      )}
    </Async>
  );
}
