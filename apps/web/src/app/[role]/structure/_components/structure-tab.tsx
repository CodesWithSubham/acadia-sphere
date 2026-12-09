"use client";

import { Alert, Badge, Button, Card, CardBody, CardHeader, EmptyState, Input, Modal, Select, Table, TableWrap, Td, Th, useToast } from "@acadia/ui";
import { Pencil, Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import { Async, CardSkeleton } from "@/components/common";
import { useAcademicMutation, useSubjectsQuery } from "@/hooks/queries";
import { api } from "@/lib/api";
import { KIND_LABEL, RemoveDialog, useCourses, useDepts, type Course, type Dept, type Removal, type SubjectRow } from "./shared";

export function StructureTab() {
  const depts = useDepts();
  const courses = useCourses();
  const [courseId, setCourseId] = useState("");
  const [removal, setRemoval] = useState<Removal | null>(null);
  const [deptDialog, setDeptDialog] = useState<Dept | "new" | null>(null);
  const [courseDialog, setCourseDialog] = useState<Course | "new" | null>(null);
  const [subjectDialog, setSubjectDialog] = useState<SubjectRow | "new" | null>(null);

  const selected = courses.data?.find((c) => c.id === (courseId || courses.data?.[0]?.id));
  const subjects = useSubjectsQuery<SubjectRow[]>({ courseId: selected?.id, pageSize: 200 }, !!selected);
  const deptName = new Map(depts.data?.map((d) => [d.id, d.name]) ?? []);
  const reloadAll = () => {
    depts.reload();
    courses.reload();
    subjects.reload();
  };

  return (
    <div className="space-y-5">
      <div className="grid gap-5 lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
        <Card>
          <CardHeader
            title="Departments"
            actions={
              <Button size="sm" onClick={() => setDeptDialog("new")}>
                <Plus size={14} aria-hidden /> Add
                <span className="sr-only"> department</span>
              </Button>
            }
          />
          <CardBody className="p-0">
            <Async state={depts} skeleton={<CardSkeleton rows={3} />}>
              {(rows) =>
                rows.length === 0 ? (
                  <EmptyState title="No departments yet">Add the first one to start building courses.</EmptyState>
                ) : (
                  <ul className="divide-y divide-line">
                    {rows.map((d) => (
                      <li key={d.id} className="flex items-center gap-3 px-5 py-3">
                        <div className="min-w-0 flex-1">
                          <div className="font-medium text-ink">{d.name}</div>
                          <div className="text-[13px] text-ink-3">{d.code}</div>
                        </div>
                        <Button variant="ghost" size="sm" onClick={() => setDeptDialog(d)} aria-label={`Edit ${d.name}`}>
                          <Pencil size={14} aria-hidden />
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          aria-label={`Remove ${d.name}`}
                          onClick={() => setRemoval({ path: `/departments/${d.id}`, title: `Remove ${d.name}?`, body: <p>The department is deleted. This only works when it has no courses and no users.</p>, done: "Department removed" })}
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

        <Card>
          <CardHeader
            title="Courses"
            actions={
              <Button size="sm" onClick={() => setCourseDialog("new")} disabled={!depts.data?.length}>
                <Plus size={14} aria-hidden /> Add
                <span className="sr-only"> course</span>
              </Button>
            }
          />
          <CardBody className="p-0">
            <Async state={courses} skeleton={<CardSkeleton rows={3} />}>
              {(rows) =>
                rows.length === 0 ? (
                  <EmptyState title="No courses yet">Courses belong to a department and run for a set number of semesters.</EmptyState>
                ) : (
                  <ul className="divide-y divide-line">
                    {rows.map((c) => (
                      <li key={c.id} className="flex items-center gap-3 px-5 py-3">
                        <div className="min-w-0 flex-1">
                          <div className="font-medium text-ink">
                            {c.name} <span className="font-normal text-ink-3">({c.code})</span>
                          </div>
                          <div className="text-[13px] text-ink-3">
                            {deptName.get(c.departmentId) ?? "Department"} · {c.durationSemesters} semesters
                          </div>
                        </div>
                        <Button variant="ghost" size="sm" onClick={() => setCourseDialog(c)} aria-label={`Edit ${c.name}`}>
                          <Pencil size={14} aria-hidden />
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          aria-label={`Remove ${c.name}`}
                          onClick={() => setRemoval({ path: `/courses/${c.id}`, title: `Remove ${c.name}?`, body: <p>The course is deleted. This only works when it has no subjects and no enrolments.</p>, done: "Course removed" })}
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
      </div>

      <Card>
        <CardHeader
          title="Subjects"
          description="The subjects students enrol in and faculty teach. Credits feed the CGPA calculation."
          actions={
            <div className="flex items-end gap-2">
              <Select label="Course" hideLabel value={selected?.id ?? ""} onChange={(e) => setCourseId(e.target.value)} containerClassName="min-w-[12rem]">
                {courses.data?.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.code} · {c.name}
                  </option>
                ))}
              </Select>
              <Button size="sm" onClick={() => setSubjectDialog("new")} disabled={!selected}>
                <Plus size={14} aria-hidden /> Add
                <span className="sr-only"> subject</span>
              </Button>
            </div>
          }
        />
        <CardBody className="p-0">
          {!selected ? (
            <EmptyState title="Add a course first">Subjects are listed per course.</EmptyState>
          ) : (
            <Async state={subjects} skeleton={<CardSkeleton rows={4} />}>
              {(rows) =>
                rows.length === 0 ? (
                  <EmptyState title={`No subjects in ${selected.name} yet`} />
                ) : (
                  <TableWrap className="border-0">
                    <Table>
                      <caption className="sr-only">Subjects in {selected.name}</caption>
                      <thead>
                        <tr>
                          <Th>Semester</Th>
                          <Th>Code</Th>
                          <Th>Subject</Th>
                          <Th>Type</Th>
                          <Th className="text-right">Credits</Th>
                          <Th>
                            <span className="sr-only">Actions</span>
                          </Th>
                        </tr>
                      </thead>
                      <tbody>
                        {rows.map((s) => (
                          <tr key={s.id}>
                            <Td className="tabular-nums">{s.semesterNumber}</Td>
                            <Td className="whitespace-nowrap font-medium">{s.code}</Td>
                            <Td>{s.name}</Td>
                            <Td>
                              <Badge>{KIND_LABEL[s.kind]}</Badge>
                            </Td>
                            <Td className="text-right tabular-nums">{s.credits}</Td>
                            <Td className="whitespace-nowrap text-right">
                              <Button variant="ghost" size="sm" onClick={() => setSubjectDialog(s)} aria-label={`Edit ${s.name}`}>
                                <Pencil size={14} aria-hidden />
                              </Button>
                              <Button
                                variant="ghost"
                                size="sm"
                                aria-label={`Remove ${s.name}`}
                                onClick={() => setRemoval({ path: `/subjects/${s.id}`, title: `Remove ${s.name}?`, body: <p>The subject is deleted. This only works when it has no documents, enrolments or assigned faculty.</p>, done: "Subject removed" })}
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
          )}
        </CardBody>
      </Card>

      <DepartmentDialog target={deptDialog} onClose={() => setDeptDialog(null)} onDone={() => { setDeptDialog(null); reloadAll(); }} />
      <CourseDialog target={courseDialog} depts={depts.data ?? []} onClose={() => setCourseDialog(null)} onDone={() => { setCourseDialog(null); reloadAll(); }} />
      <SubjectDialog target={subjectDialog} course={selected} onClose={() => setSubjectDialog(null)} onDone={() => { setSubjectDialog(null); reloadAll(); }} />
      <RemoveDialog removal={removal} onClose={() => setRemoval(null)} onDone={() => { setRemoval(null); reloadAll(); }} />
    </div>
  );
}

// dialogs
// Each dialog mounts its form only while open, so every opening starts from the record's current values.

function DepartmentDialog({ target, onClose, onDone }: { target: Dept | "new" | null; onClose: () => void; onDone: () => void }) {
  return (
    <Modal open={target !== null} onClose={onClose} title={target === "new" ? "Add a department" : "Edit department"}>
      {target ? <DepartmentForm key={target === "new" ? "new" : target.id} initial={target === "new" ? null : target} onClose={onClose} onDone={onDone} /> : null}
    </Modal>
  );
}

function DepartmentForm({ initial, onClose, onDone }: { initial: Dept | null; onClose: () => void; onDone: () => void }) {
  const toast = useToast();
  const [name, setName] = useState(initial?.name ?? "");
  const [code, setCode] = useState(initial?.code ?? "");
  const save = useAcademicMutation(async () => {
    const body = { name: name.trim(), code: code.trim() };
    const r = initial ? await api.patch(`/departments/${initial.id}`, body) : await api.post("/departments", body);
    toast.success(initial ? "Department saved" : "Department added");
    onDone();
    return r;
  });
  const errs = save.error?.fieldErrors ?? {};
  const ready = name.trim().length >= 2 && code.trim().length >= 2;
  return (
    <FormShell error={save.error && !Object.keys(errs).length ? save.error.message : undefined} onSubmit={() => ready && void save.run()} onClose={onClose} busy={save.busy} ready={ready} label={initial ? "Save changes" : "Add department"}>
      <Input label="Name" value={name} onChange={(e) => setName(e.target.value)} error={errs.name} required />
      <Input label="Short code" hint="For example CSE. Shown in lists and filters." value={code} onChange={(e) => setCode(e.target.value)} error={errs.code} maxLength={12} required />
    </FormShell>
  );
}

function CourseDialog({ target, depts, onClose, onDone }: { target: Course | "new" | null; depts: Dept[]; onClose: () => void; onDone: () => void }) {
  return (
    <Modal open={target !== null} onClose={onClose} title={target === "new" ? "Add a course" : "Edit course"}>
      {target ? <CourseForm key={target === "new" ? "new" : target.id} initial={target === "new" ? null : target} depts={depts} onClose={onClose} onDone={onDone} /> : null}
    </Modal>
  );
}

function CourseForm({ initial, depts, onClose, onDone }: { initial: Course | null; depts: Dept[]; onClose: () => void; onDone: () => void }) {
  const toast = useToast();
  const [departmentId, setDepartmentId] = useState(initial?.departmentId ?? depts[0]?.id ?? "");
  const [name, setName] = useState(initial?.name ?? "");
  const [code, setCode] = useState(initial?.code ?? "");
  const [semesters, setSemesters] = useState(String(initial?.durationSemesters ?? 8));
  const save = useAcademicMutation(async () => {
    const body = { departmentId, name: name.trim(), code: code.trim(), durationSemesters: Number(semesters) };
    const r = initial ? await api.patch(`/courses/${initial.id}`, body) : await api.post("/courses", body);
    toast.success(initial ? "Course saved" : "Course added");
    onDone();
    return r;
  });
  const errs = save.error?.fieldErrors ?? {};
  const ready = departmentId !== "" && name.trim().length >= 2 && code.trim().length >= 2 && Number.isInteger(Number(semesters)) && Number(semesters) >= 1;
  return (
    <FormShell error={save.error && !Object.keys(errs).length ? save.error.message : undefined} onSubmit={() => ready && void save.run()} onClose={onClose} busy={save.busy} ready={ready} label={initial ? "Save changes" : "Add course"}>
      <Select label="Department" value={departmentId} onChange={(e) => setDepartmentId(e.target.value)} error={errs.departmentId}>
        {depts.map((d) => (
          <option key={d.id} value={d.id}>
            {d.name}
          </option>
        ))}
      </Select>
      <Input label="Name" value={name} onChange={(e) => setName(e.target.value)} error={errs.name} required />
      <div className="grid gap-4 sm:grid-cols-2">
        <Input label="Short code" value={code} onChange={(e) => setCode(e.target.value)} error={errs.code} maxLength={16} required />
        <Input label="Semesters" type="number" min={1} max={16} value={semesters} onChange={(e) => setSemesters(e.target.value)} error={errs.durationSemesters} />
      </div>
    </FormShell>
  );
}

function SubjectDialog({ target, course, onClose, onDone }: { target: SubjectRow | "new" | null; course: Course | undefined; onClose: () => void; onDone: () => void }) {
  return (
    <Modal open={target !== null && !!course} onClose={onClose} title={target === "new" ? "Add a subject" : "Edit subject"} description={course ? `${course.name} (${course.code})` : undefined}>
      {target && course ? <SubjectForm key={target === "new" ? "new" : target.id} initial={target === "new" ? null : target} course={course} onClose={onClose} onDone={onDone} /> : null}
    </Modal>
  );
}

function SubjectForm({ initial, course, onClose, onDone }: { initial: SubjectRow | null; course: Course; onClose: () => void; onDone: () => void }) {
  const toast = useToast();
  const [semester, setSemester] = useState(String(initial?.semesterNumber ?? 1));
  const [code, setCode] = useState(initial?.code ?? "");
  const [name, setName] = useState(initial?.name ?? "");
  const [credits, setCredits] = useState(String(initial?.credits ?? 3));
  const [kind, setKind] = useState<SubjectRow["kind"]>(initial?.kind ?? "theory");
  const save = useAcademicMutation(async () => {
    const body = { courseId: course.id, semesterNumber: Number(semester), name: name.trim(), code: code.trim(), credits: Number(credits), kind };
    const r = initial ? await api.patch(`/subjects/${initial.id}`, body) : await api.post("/subjects", body);
    toast.success(initial ? "Subject saved" : "Subject added");
    onDone();
    return r;
  });
  const errs = save.error?.fieldErrors ?? {};
  const ready = name.trim().length >= 2 && code.trim().length >= 2 && Number.isInteger(Number(semester)) && Number(semester) >= 1 && credits.trim() !== "" && Number(credits) >= 0;
  return (
    <FormShell error={save.error && !Object.keys(errs).length ? save.error.message : undefined} onSubmit={() => ready && void save.run()} onClose={onClose} busy={save.busy} ready={ready} label={initial ? "Save changes" : "Add subject"}>
      <div className="grid gap-4 sm:grid-cols-[8rem_minmax(0,1fr)]">
        <Input label="Code" value={code} onChange={(e) => setCode(e.target.value)} error={errs.code} maxLength={20} required />
        <Input label="Name" value={name} onChange={(e) => setName(e.target.value)} error={errs.name} required />
      </div>
      <div className="grid gap-4 sm:grid-cols-3">
        <Select label="Semester" value={semester} onChange={(e) => setSemester(e.target.value)} error={errs.semesterNumber}>
          {Array.from({ length: course.durationSemesters }, (_, i) => i + 1).map((n) => (
            <option key={n} value={n}>
              Semester {n}
            </option>
          ))}
        </Select>
        <Input label="Credits" type="number" min={0} max={12} step="0.5" value={credits} onChange={(e) => setCredits(e.target.value)} error={errs.credits} />
        <Select label="Type" value={kind} onChange={(e) => setKind(e.target.value as SubjectRow["kind"])}>
          {(Object.keys(KIND_LABEL) as SubjectRow["kind"][]).map((k) => (
            <option key={k} value={k}>
              {KIND_LABEL[k]}
            </option>
          ))}
        </Select>
      </div>
    </FormShell>
  );
}

export function FormShell({ children, error, onSubmit, onClose, busy, ready, label }: { children: React.ReactNode; error?: string | undefined; onSubmit: () => void; onClose: () => void; busy: boolean; ready: boolean; label: string }) {
  return (
    <form
      className="space-y-4"
      onSubmit={(e) => {
        e.preventDefault();
        if (!busy) onSubmit();
      }}
    >
      {error ? <Alert tone="danger">{error}</Alert> : null}
      {children}
      <div className="flex justify-end gap-2 pt-1">
        <Button type="button" variant="ghost" onClick={onClose}>
          Cancel
        </Button>
        <Button type="submit" loading={busy} disabled={!ready}>
          {label}
        </Button>
      </div>
    </form>
  );
}
