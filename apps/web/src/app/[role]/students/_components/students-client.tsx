"use client";

import { Badge, Card, EmptyState, Input, PageHeader, Pagination, Select, Table, TableWrap, Td, Th } from "@acadia/ui";
import Link from "next/link";
import { useState } from "react";
import { Async, CardSkeleton, Require } from "@/components/common";
import { useDepartmentsQuery, useStudentsQuery } from "@/hooks/queries";
import { roleHome } from "@/lib/roles";
import { useSession } from "@/lib/session";

export interface StudentRow {
  id: string;
  name: string;
  rollNumber: string | null;
  semester: number | null;
  department: { id: string; name: string; code: string } | null;
  slices: ("academics" | "attendance" | "diagnostics" | "placement" | "grievances")[];
}

const SLICE_LABEL: Record<string, string> = { academics: "Results", attendance: "Attendance", diagnostics: "Learning", placement: "Placement" };
const PAGE_SIZE = 15;

/** The students this person may open: faculty see their own classes, the placement cell its departments, administrators everyone. */
export function StudentsPage() {
  const { user } = useSession();
  const [q, setQ] = useState("");
  const [departmentId, setDepartmentId] = useState("");
  const [semester, setSemester] = useState("");
  const [page, setPage] = useState(1);
  const departments = useDepartmentsQuery();
  const list = useStudentsQuery<StudentRow[]>({ page, pageSize: PAGE_SIZE, q, departmentId, semester });
  const home = roleHome(user.role);
  const reset = () => setPage(1);

  return (
    <Require permission={["diagnostics:read_students", "placement:read_students"]}>
      <PageHeader
        title="Students"
        description={user.role === "faculty" ? "Students enrolled in the subjects you teach." : user.role === "placement_officer" ? "Students in the departments you look after." : "Every active student."}
      />
      <Card className="mb-4 grid gap-3 p-4 sm:grid-cols-2 lg:grid-cols-[1fr_14rem_9rem]">
        <Input
          label="Search"
          type="search"
          placeholder="Name or roll number"
          value={q}
          onChange={(e) => {
            setQ(e.target.value);
            reset();
          }}
        />
        <Select
          label="Department"
          value={departmentId}
          onChange={(e) => {
            setDepartmentId(e.target.value);
            reset();
          }}
        >
          <option value="">All departments</option>
          {departments.data?.map((d) => (
            <option key={d.id} value={d.id}>
              {d.code} · {d.name}
            </option>
          ))}
        </Select>
        <Select
          label="Semester"
          value={semester}
          onChange={(e) => {
            setSemester(e.target.value);
            reset();
          }}
        >
          <option value="">Any</option>
          {Array.from({ length: 8 }, (_, i) => (
            <option key={i + 1} value={i + 1}>
              Semester {i + 1}
            </option>
          ))}
        </Select>
      </Card>

      <Async state={list} skeleton={<CardSkeleton rows={6} />}>
        {(rows) =>
          rows.length === 0 ? (
            <Card>
              <EmptyState title={q || departmentId || semester ? "No students match those filters" : "No students to show"}>
                {user.role === "faculty" ? "Students appear here once they’re enrolled in a subject assigned to you." : "Nothing matches yet."}
              </EmptyState>
            </Card>
          ) : (
            <Card>
              <TableWrap>
                <Table>
                  <thead>
                    <tr>
                      <Th>Student</Th>
                      <Th>Department</Th>
                      <Th>Semester</Th>
                      <Th>You can open</Th>
                    </tr>
                  </thead>
                  <tbody>
                    {rows.map((s) => (
                      <tr key={s.id}>
                        <Td>
                          <Link href={`${home}/students/${s.id}`} className="font-medium text-ink hover:underline">
                            {s.name}
                          </Link>
                          {s.rollNumber ? <div className="text-xs text-ink-3">{s.rollNumber}</div> : null}
                        </Td>
                        <Td>{s.department ? s.department.code : "—"}</Td>
                        <Td className="tabular-nums">{s.semester ?? "—"}</Td>
                        <Td>
                          <div className="flex flex-wrap gap-1">
                            {s.slices.filter((x) => SLICE_LABEL[x]).map((x) => (
                              <Badge key={x}>{SLICE_LABEL[x]}</Badge>
                            ))}
                          </div>
                        </Td>
                      </tr>
                    ))}
                  </tbody>
                </Table>
              </TableWrap>
              <div className="border-t border-line p-3">
                <Pagination page={page} pageSize={PAGE_SIZE} total={list.meta?.total ?? rows.length} onPage={setPage} />
              </div>
            </Card>
          )
        }
      </Async>
    </Require>
  );
}
