"use client";

import { Alert, Button, Card, CardBody, CardHeader, EmptyState, Select, Table, TableWrap, Td, Th, useToast } from "@acadia/ui";
import { Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import { Async, CardSkeleton } from "@/components/common";
import {
  useAcademicMutation,
  useFacultyAssignmentsQuery,
  useSubjectsQuery,
  useUsersQuery,
} from "@/hooks/queries";
import { api } from "@/lib/api";
import { RemoveDialog, useSessions, type Removal, type SubjectRow } from "./shared";

interface Faculty {
  id: string;
  name: string;
  email: string;
}
interface Assignment {
  id: string;
  facultyId: string;
  subjectId: string;
  academicSession: string;
}

/** Who teaches what. Faculty only see documents, assessments and student insights for the subjects assigned to them. */
export function TeachingTab() {
  const faculty = useUsersQuery<Faculty[]>({ role: "faculty", active: "true", pageSize: 100 });
  const subjects = useSubjectsQuery<SubjectRow[]>({ pageSize: 200 });
  const sessions = useSessions();
  const assignments = useFacultyAssignmentsQuery<Assignment[]>();
  const toast = useToast();
  const [removal, setRemoval] = useState<Removal | null>(null);
  const [facultyId, setFacultyId] = useState("");
  const [subjectId, setSubjectId] = useState("");
  const [session, setSession] = useState("");

  const sessionName = session || sessions.data?.find((s) => s.current)?.name || sessions.data?.[0]?.name || "";
  const facultyName = new Map(faculty.data?.map((f) => [f.id, f.name]) ?? []);
  const subjectLabel = new Map(subjects.data?.map((s) => [s.id, `${s.code} · ${s.name}`]) ?? []);

  const add = useAcademicMutation(async () => {
    const r = await api.post("/faculty-assignments", { facultyId, subjectId, academicSession: sessionName });
    toast.success("Assigned");
    setSubjectId("");
    return r;
  });

  return (
    <div className="grid gap-5 lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
      <Card className="self-start">
        <CardHeader title="Assign a subject" description="Assigning the same subject again does nothing." />
        <CardBody>
          <form
            className="space-y-4"
            onSubmit={(e) => {
              e.preventDefault();
              if (facultyId && subjectId && sessionName && !add.busy) void add.run();
            }}
          >
            {add.error ? <Alert tone="danger">{add.error.message}</Alert> : null}
            <Select label="Faculty member" value={facultyId} onChange={(e) => setFacultyId(e.target.value)}>
              <option value="">Choose a person</option>
              {faculty.data?.map((f) => (
                <option key={f.id} value={f.id}>
                  {f.name}
                </option>
              ))}
            </Select>
            <Select label="Subject" value={subjectId} onChange={(e) => setSubjectId(e.target.value)}>
              <option value="">Choose a subject</option>
              {subjects.data?.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.code} · {s.name} (sem {s.semesterNumber})
                </option>
              ))}
            </Select>
            <Select label="Session" value={sessionName} onChange={(e) => setSession(e.target.value)}>
              {sessions.data?.length === 0 ? <option value="">No session set</option> : null}
              {sessions.data?.map((s) => (
                <option key={s.id} value={s.name}>
                  {s.name}
                  {s.current ? " (current)" : ""}
                </option>
              ))}
            </Select>
            <Button type="submit" loading={add.busy} disabled={!facultyId || !subjectId || !sessionName}>
              <Plus size={16} aria-hidden /> Assign
            </Button>
          </form>
        </CardBody>
      </Card>

      <Card>
        <CardHeader title="Current assignments" />
        <CardBody className="p-0">
          <Async state={assignments} skeleton={<CardSkeleton rows={4} />}>
            {(rows) =>
              rows.length === 0 ? (
                <EmptyState title="No assignments yet">Faculty see nothing until a subject is assigned to them.</EmptyState>
              ) : (
                <TableWrap className="border-0">
                  <Table>
                    <caption className="sr-only">Faculty assignments</caption>
                    <thead>
                      <tr>
                        <Th>Faculty</Th>
                        <Th>Subject</Th>
                        <Th>Session</Th>
                        <Th>
                          <span className="sr-only">Actions</span>
                        </Th>
                      </tr>
                    </thead>
                    <tbody>
                      {rows.map((a) => (
                        <tr key={a.id}>
                          <Td className="font-medium">{facultyName.get(a.facultyId) ?? a.facultyId}</Td>
                          <Td>{subjectLabel.get(a.subjectId) ?? "Subject"}</Td>
                          <Td className="whitespace-nowrap">{a.academicSession}</Td>
                          <Td className="text-right">
                            <Button
                              variant="ghost"
                              size="sm"
                              aria-label={`Remove ${facultyName.get(a.facultyId) ?? "faculty"} from ${subjectLabel.get(a.subjectId) ?? "subject"}`}
                              onClick={() =>
                                setRemoval({
                                  path: `/faculty-assignments/${a.id}`,
                                  title: "Remove this assignment?",
                                  body: (
                                    <p>
                                      {facultyName.get(a.facultyId) ?? "This person"} will lose access to {subjectLabel.get(a.subjectId) ?? "the subject"} documents, assessments and student insights. Existing records stay.
                                    </p>
                                  ),
                                  done: "Assignment removed",
                                })
                              }
                            >
                              <Trash2 size={14} aria-hidden />
                            </Button>
                          </Td>
                        </tr>
                      ))}
                    </tbody>
                  </Table>
                </TableWrap>
              )
            }
          </Async>
          {assignments.data && assignments.data.length >= 500 ? <p className="px-5 pb-3 text-[13px] text-ink-3">Showing the 500 most recent assignments.</p> : null}
        </CardBody>
      </Card>
      <RemoveDialog removal={removal} onClose={() => setRemoval(null)} onDone={() => { setRemoval(null); assignments.reload(); }} />
    </div>
  );
}
