"use client";

import { Alert, Badge, Button, Card, CardBody, CardHeader, Checkbox, EmptyState, Fieldset, Input, Select, useToast } from "@acadia/ui";
import { Trash2 } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { Async, CardSkeleton } from "@/components/common";
import {
  useAcademicMutation,
  useEnrolmentsQuery,
  useSubjectsQuery,
  useUsersQuery,
} from "@/hooks/queries";
import { api } from "@/lib/api";
import { RemoveDialog, useCourses, useSessions, type Removal, type SubjectRow } from "./shared";

interface Student {
  id: string;
  name: string;
  email: string;
  rollNumber: string | null;
}
interface EnrolmentRow {
  id: string;
  studentId: string;
  courseId: string;
  semesterNumber: number;
  academicSession: string;
  subjectIds: string[];
}

/** Which subjects each student is taking this semester. Students only ever see (and can ask the Copilot about) what they’re enrolled in. */
export function EnrolmentsTab() {
  const [q, setQ] = useState("");
  const [studentId, setStudentId] = useState("");
  const students = useUsersQuery<Student[]>({ role: "student", active: "true", pageSize: 100, q });
  const student = students.data?.find((s) => s.id === studentId);
  const enrolments = useEnrolmentsQuery<EnrolmentRow[]>({ studentId, pageSize: 50 }, !!studentId);
  const courses = useCourses();
  const sessions = useSessions();
  const [removal, setRemoval] = useState<Removal | null>(null);
  const courseName = new Map(courses.data?.map((c) => [c.id, c.code]) ?? []);

  return (
    <div className="grid gap-5 lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
      <Card>
        <CardHeader title="Student" description="Find a student, then set what they’re enrolled in." />
        <CardBody className="space-y-4">
          <Input label="Search students" type="search" placeholder="Name, email or roll number" value={q} onChange={(e) => setQ(e.target.value)} />
          <Select label="Student" value={studentId} onChange={(e) => setStudentId(e.target.value)} hint={students.data && students.data.length >= 100 ? "Showing the first 100 matches. Search to narrow it down." : undefined}>
            <option value="">Choose a student</option>
            {students.data?.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
                {s.rollNumber ? ` · ${s.rollNumber}` : ""}
              </option>
            ))}
          </Select>
          {student ? (
            <div className="rounded-lg border border-line bg-surface-2 p-3 text-sm">
              <div className="font-medium text-ink">{student.name}</div>
              <div className="text-ink-3">{student.email}</div>
            </div>
          ) : null}
        </CardBody>
      </Card>

      <div className="space-y-5">
        {!student ? (
          <Card>
            <EmptyState title="Choose a student">Their current enrolments appear here.</EmptyState>
          </Card>
        ) : (
          <>
            <Card>
              <CardHeader title="Current enrolments" />
              <CardBody className="p-0">
                <Async state={enrolments} skeleton={<CardSkeleton rows={2} />}>
                  {(rows) =>
                    rows.length === 0 ? (
                      <EmptyState title="Not enrolled in anything yet">Use the form below to add a semester.</EmptyState>
                    ) : (
                      <ul className="divide-y divide-line">
                        {rows.map((e) => (
                          <li key={e.id} className="flex items-center gap-3 px-5 py-3">
                            <div className="min-w-0 flex-1">
                              <div className="font-medium text-ink">
                                {courseName.get(e.courseId) ?? "Course"} · semester {e.semesterNumber}
                              </div>
                              <div className="text-[13px] text-ink-3">
                                {e.academicSession} · {e.subjectIds.length} subject{e.subjectIds.length === 1 ? "" : "s"}
                              </div>
                            </div>
                            <Button
                              variant="ghost"
                              size="sm"
                              aria-label={`Remove semester ${e.semesterNumber} enrolment, ${e.academicSession}`}
                              onClick={() =>
                                setRemoval({
                                  path: `/enrollments/${e.id}`,
                                  title: "Remove this enrolment?",
                                  body: (
                                    <p>
                                      {student.name} will no longer have access to the subjects in semester {e.semesterNumber} ({e.academicSession}).
                                    </p>
                                  ),
                                  done: "Enrolment removed",
                                })
                              }
                            >
                              <Trash2 size={14} aria-hidden />
                            </Button>
                          </li>
                        ))}
                      </ul>
                    )
                  }
                </Async>
              </CardBody>
            </Card>

            <EnrolForm
              key={student.id}
              student={student}
              courses={courses.data ?? []}
              sessions={sessions.data ?? []}
              existing={enrolments.data ?? []}
              onSaved={enrolments.reload}
            />
          </>
        )}
      </div>
      <RemoveDialog removal={removal} onClose={() => setRemoval(null)} onDone={() => { setRemoval(null); enrolments.reload(); }} />
    </div>
  );
}

function EnrolForm({ student, courses, sessions, existing, onSaved }: { student: Student; courses: { id: string; code: string; name: string; durationSemesters: number }[]; sessions: { id: string; name: string; current: boolean }[]; existing: EnrolmentRow[]; onSaved: () => void }) {
  const toast = useToast();
  const current = sessions.find((s) => s.current);
  const latest = existing[0];
  const [selectedCourseId, setCourseId] = useState("");
  const [selectedSemester, setSemester] = useState("");
  const [selectedSession, setSession] = useState("");
  const [pickedOverride, setPickedOverride] = useState<{ key: string; ids: Set<string> } | null>(null);

  const courseId = selectedCourseId || latest?.courseId || courses[0]?.id || "";
  const semester = selectedSemester || (latest ? String(latest.semesterNumber) : "1");
  const session = selectedSession || latest?.academicSession || current?.name || "";
  const course = courses.find((c) => c.id === courseId);

  const subjects = useSubjectsQuery<SubjectRow[]>({ courseId, semesterNumber: semester, pageSize: 200 }, !!courseId);

  // If this semester/session already has an enrolment, start from what it holds.
  const match = useMemo(() => existing.find((e) => e.courseId === courseId && e.semesterNumber === Number(semester) && e.academicSession === session), [existing, courseId, semester, session]);
  const selectionKey = `${courseId}|${semester}|${session}`;
  const picked = pickedOverride?.key === selectionKey ? pickedOverride.ids : new Set(match?.subjectIds ?? []);
  const setPicked = (next: Set<string> | ((prev: Set<string>) => Set<string>)) =>
    setPickedOverride((prev) => {
      const base = prev?.key === selectionKey ? prev.ids : new Set(match?.subjectIds ?? []);
      return { key: selectionKey, ids: typeof next === "function" ? next(base) : next };
    });

  const save = useAcademicMutation(async () => {
    const r = await api.put("/enrollments", { studentId: student.id, courseId, semesterNumber: Number(semester), subjectIds: [...picked], ...(session ? { academicSession: session } : {}) });
    toast.success(match ? "Enrolment updated" : "Enrolment saved");
    onSaved();
    return r;
  });

  const toggle = (id: string) =>
    setPicked((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  return (
    <Card>
      <CardHeader title={match ? "Edit this semester" : "Enrol in a semester"} description={match ? "This student already has this semester. Saving replaces its subjects." : "Pick the course, semester and subjects."} />
      <CardBody>
        <form
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            if (picked.size > 0 && !save.busy) void save.run();
          }}
        >
          {save.error ? <Alert tone="danger">{save.error.message}</Alert> : null}
          <div className="grid gap-4 sm:grid-cols-3">
            <Select
              label="Course"
              value={courseId}
              onChange={(e) => {
                setCourseId(e.target.value);
                setSemester("1");
              }}
            >
              {courses.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.code}
                </option>
              ))}
            </Select>
            <Select label="Semester" value={semester} onChange={(e) => setSemester(e.target.value)}>
              {Array.from({ length: course?.durationSemesters ?? 8 }, (_, i) => i + 1).map((n) => (
                <option key={n} value={n}>
                  Semester {n}
                </option>
              ))}
            </Select>
            <Select label="Session" value={session} onChange={(e) => setSession(e.target.value)}>
              {sessions.length === 0 ? <option value="">No session set</option> : null}
              {sessions.map((s) => (
                <option key={s.id} value={s.name}>
                  {s.name}
                  {s.current ? " (current)" : ""}
                </option>
              ))}
            </Select>
          </div>
          <Fieldset legend="Subjects">
            <Async state={subjects} skeleton={<CardSkeleton rows={2} />}>
              {(rows) =>
                rows.length === 0 ? (
                  <p className="text-sm text-ink-3">No subjects are defined for this semester yet. Add them under Structure.</p>
                ) : (
                  <div className="space-y-2">
                    <div className="flex items-center gap-3 text-[13px] text-ink-3">
                      <Badge>{picked.size} selected</Badge>
                      <button type="button" className="underline hover:text-ink" onClick={() => setPicked(new Set(rows.map((r) => r.id)))}>
                        Select all
                      </button>
                      <button type="button" className="underline hover:text-ink" onClick={() => setPicked(new Set())}>
                        Clear
                      </button>
                    </div>
                    {rows.map((s) => (
                      <Checkbox key={s.id} label={`${s.code} · ${s.name}`} hint={`${s.credits} credits`} checked={picked.has(s.id)} onChange={() => toggle(s.id)} />
                    ))}
                  </div>
                )
              }
            </Async>
          </Fieldset>
          <Button type="submit" loading={save.busy} disabled={picked.size === 0 || !session}>
            {match ? "Update enrolment" : "Save enrolment"}
          </Button>
        </form>
      </CardBody>
    </Card>
  );
}
