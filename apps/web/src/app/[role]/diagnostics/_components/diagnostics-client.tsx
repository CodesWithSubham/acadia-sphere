"use client";

import { Alert, BarList, Card, CardBody, CardHeader, EmptyState, PageHeader, Stat } from "@acadia/ui";
import Link from "next/link";
import { useEffect, useState } from "react";
import { Async, CardSkeleton, Require } from "@/components/common";
import { SubjectSelect, useSubjects } from "@/components/pickers";
import { useDiagnosticsMeQuery, useSubjectAnalyticsQuery } from "@/hooks/queries";
import { fmtPct } from "@/lib/format";
import { roleHome } from "@/lib/roles";
import { useSession } from "@/lib/session";
import { MasteryPanel, type DiagnosticsOverview } from "@/components/mastery-panel";

export function DiagnosticsPage() {
  const { user } = useSession();
  return user.role === "student" ? <StudentView /> : <ClassView />;
}

// student
function StudentView() {
  const [subjectId, setSubjectId] = useState("");
  const data = useDiagnosticsMeQuery<DiagnosticsOverview>({ subjectId });
  return (
    <Require permission="diagnostics:read_own">
      <PageHeader title="Learning analytics" description="What your quizzes say about each topic: where you’re strong, where to spend your next hour, and how you’re trending." />
      <Card className="mb-4 p-4 sm:max-w-sm">
        <SubjectSelect value={subjectId} onChange={setSubjectId} allLabel="All my subjects" />
      </Card>
      <Async state={data} skeleton={<CardSkeleton rows={5} />}>
        {(d) => <MasteryPanel data={d} own />}
      </Async>
    </Require>
  );
}

// faculty
interface SubjectAnalytics {
  academicSession: string | null;
  enrolledStudents: number;
  attendance: { recorded: number; averagePercent: number | null; shortage: number; watch: number; thresholdPercent: number };
  assessments: { published: number; attempts: number; averagePercent: number | null };
  weakestTopics: { topic: string; averageScore: number; students: number }[];
  strongestTopics: { topic: string; averageScore: number; students: number }[];
  privacy: string;
}

const scoreColor = (n: number) => (n < 50 ? "var(--danger)" : n < 70 ? "var(--chart-3)" : "var(--chart-1)");

function ClassView() {
  const { user } = useSession();
  const subjects = useSubjects();
  const [selectedSubjectId, setSubjectId] = useState("");
  const subjectId = selectedSubjectId || subjects.data?.[0]?.id || "";
  const data = useSubjectAnalyticsQuery<SubjectAnalytics>(subjectId || null);

  return (
    <Require permission="analytics:read_students">
      <PageHeader
        title="Learning analytics"
        description={
          <>
            How the students in one of your subjects are doing as a group. For an individual, open them from{" "}
            <Link href={`${roleHome(user.role)}/students`} className="font-medium text-brand-text underline-offset-2 hover:underline">
              Students
            </Link>
            .
          </>
        }
      />
      <Card className="mb-4 p-4 sm:max-w-sm">
        <SubjectSelect value={subjectId} onChange={setSubjectId} />
      </Card>
      {!subjectId ? (
        <Card>
          <EmptyState title="Choose a subject">Pick one of your subjects to see its class-level picture.</EmptyState>
        </Card>
      ) : (
        <Async state={data} skeleton={<CardSkeleton rows={5} />}>
          {(d) => (
            <div className="space-y-5">
              <section aria-label="Summary" className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                <Stat label="Enrolled students" value={d.enrolledStudents} hint={d.academicSession ? `Session ${d.academicSession}` : undefined} />
                <Stat label="Average attendance" value={fmtPct(d.attendance.averagePercent, 1)} hint={`${d.attendance.shortage} below ${d.attendance.thresholdPercent}%, ${d.attendance.watch} close to it`} tone={d.attendance.shortage > 0 ? "warn" : undefined} />
                <Stat label="Published assessments" value={d.assessments.published} />
                <Stat label="Average quiz score" value={fmtPct(d.assessments.averagePercent, 1)} hint={`${d.assessments.attempts} submission${d.assessments.attempts === 1 ? "" : "s"}`} />
              </section>
              <div className="grid gap-5 lg:grid-cols-2">
                <TopicCard title="Topics the class finds hardest" rows={d.weakestTopics} />
                <TopicCard title="Topics the class knows best" rows={d.strongestTopics} />
              </div>
              <Alert title="About these numbers">{d.privacy}</Alert>
            </div>
          )}
        </Async>
      )}
    </Require>
  );
}

function TopicCard({ title, rows }: { title: string; rows: { topic: string; averageScore: number; students: number }[] }) {
  return (
    <Card>
      <CardHeader title={title} description="Average of each student’s latest result on the topic." />
      <CardBody>
        {rows.length === 0 ? (
          <p className="text-sm text-ink-3">Not enough results yet. A topic shows once at least three students have been assessed on it.</p>
        ) : (
          <BarList max={100} items={rows.map((t) => ({ label: t.topic, value: t.averageScore, display: fmtPct(t.averageScore), color: scoreColor(t.averageScore), note: `${t.students} students` }))} />
        )}
      </CardBody>
    </Card>
  );
}
