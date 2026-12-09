"use client";

import { Badge, BarList, Card, CardBody, CardHeader, EmptyState, PageHeader, Pagination, Select, Stat, Table, TableWrap, Td, Th } from "@acadia/ui";
import Link from "next/link";
import { useState } from "react";
import { Alert } from "@acadia/ui";
import { Async, CardSkeleton } from "@/components/common";
import {
  useDepartmentsQuery,
  usePlacementAnalyticsQuery,
  usePlacementRolesQuery,
  usePlacementStudentsQuery,
} from "@/hooks/queries";
import { fmtNum, fmtPct } from "@/lib/format";
import { roleHome } from "@/lib/roles";
import { useSession } from "@/lib/session";
import { bandTone, type RoleOption } from "./shared";

interface Analytics {
  students: number;
  assessed: number;
  averageScore: number | null;
  bands: Record<string, number>;
  topMissingSkills: { skill: string; students: number; percentOfAssessed: number }[];
  byDepartment: { departmentId: string | null; students: number; assessed: number; averageScore: number | null }[];
  note: string;
}
interface Row {
  id: string;
  name: string;
  rollNumber: string | null;
  departmentId: string | null;
  semester: number | null;
  score: number | null;
  band: string;
  roleKey: string | null;
  cgpa: number | null;
  coveragePercent: number | null;
}
const BAND_COLOR: Record<string, string> = { "Placement ready": "var(--ok)", "Almost ready": "var(--chart-2)", Developing: "var(--chart-3)", "Early stage": "var(--danger)", "Not assessed": "var(--chart-5)" };
const BAND_ORDER = ["Placement ready", "Almost ready", "Developing", "Early stage", "Not assessed"];
const PAGE_SIZE = 15;

/** Aggregates first, then individuals: for the placement cell and administrators. */
export function OfficerPlacement() {
  const { user } = useSession();
  const home = roleHome(user.role);
  const analytics = usePlacementAnalyticsQuery<Analytics>();
  const depts = useDepartmentsQuery();
  const roles = usePlacementRolesQuery<RoleOption[]>();
  const [band, setBand] = useState("");
  const [roleKey, setRoleKey] = useState("");
  const [departmentId, setDepartmentId] = useState("");
  const [sort, setSort] = useState("score_desc");
  const [page, setPage] = useState(1);
  const list = usePlacementStudentsQuery<Row[]>({ page, pageSize: PAGE_SIZE, band, roleKey, departmentId, sort });
  const deptName = (id: string | null) => depts.data?.find((d) => d.id === id)?.code ?? "—";

  return (
    <>
      <PageHeader title="Placement" description="How ready students are for the roles they’re aiming at, and which skills are missing most often." />
      <Async state={analytics} skeleton={<CardSkeleton rows={4} />}>
        {(a) => (
          <div className="mb-6 space-y-5">
            <section aria-label="Summary" className="grid gap-3 sm:grid-cols-3">
              <Stat label="Students" value={a.students} />
              <Stat label="With a readiness score" value={a.assessed} hint={a.students ? `${fmtPct((a.assessed / a.students) * 100)} of students` : undefined} />
              <Stat label="Average score" value={a.averageScore === null ? "—" : fmtNum(a.averageScore, 1)} />
            </section>
            <div className="grid gap-5 lg:grid-cols-2">
              <Card>
                <CardHeader title="Where students stand" />
                <CardBody>
                  <BarList items={BAND_ORDER.map((b) => ({ label: b, value: a.bands[b] ?? 0, color: BAND_COLOR[b] ?? "var(--chart-5)" }))} />
                </CardBody>
              </Card>
              <Card>
                <CardHeader title="Skills missing most often" description="Among students with a score." />
                <CardBody>
                  {a.topMissingSkills.length === 0 ? (
                    <p className="text-sm text-ink-3">No gaps to report yet.</p>
                  ) : (
                    <BarList max={100} items={a.topMissingSkills.map((s) => ({ label: s.skill, value: s.percentOfAssessed, display: `${s.percentOfAssessed}%`, note: `${s.students} student${s.students === 1 ? "" : "s"}` }))} />
                  )}
                </CardBody>
              </Card>
            </div>
            <Alert title="About these scores">{a.note}</Alert>
          </div>
        )}
      </Async>

      <h2 className="mb-3 text-lg font-semibold text-ink">Students</h2>
      <Card className="mb-4 grid gap-3 p-4 sm:grid-cols-2 lg:grid-cols-4">
        <Select label="Band" value={band} onChange={(e) => { setBand(e.target.value); setPage(1); }}>
          <option value="">Any</option>
          {BAND_ORDER.map((b) => (
            <option key={b} value={b}>
              {b}
            </option>
          ))}
        </Select>
        <Select label="Target role" value={roleKey} onChange={(e) => { setRoleKey(e.target.value); setPage(1); }}>
          <option value="">Any</option>
          {roles.data?.map((r) => (
            <option key={r.key} value={r.key}>
              {r.title}
            </option>
          ))}
        </Select>
        <Select label="Department" value={departmentId} onChange={(e) => { setDepartmentId(e.target.value); setPage(1); }}>
          <option value="">All</option>
          {depts.data?.map((d) => (
            <option key={d.id} value={d.id}>
              {d.code}
            </option>
          ))}
        </Select>
        <Select label="Sort by" value={sort} onChange={(e) => { setSort(e.target.value); setPage(1); }}>
          <option value="score_desc">Highest score</option>
          <option value="score_asc">Lowest score first</option>
          <option value="name">Name</option>
        </Select>
      </Card>
      <Async state={list} skeleton={<CardSkeleton rows={6} />}>
        {(rows) =>
          rows.length === 0 ? (
            <Card>
              <EmptyState title="No students match">Try clearing a filter.</EmptyState>
            </Card>
          ) : (
            <Card>
              <TableWrap>
                <Table>
                  <thead>
                    <tr>
                      <Th>Student</Th>
                      <Th>Dept</Th>
                      <Th className="text-right">CGPA</Th>
                      <Th>Aiming for</Th>
                      <Th className="text-right">Score</Th>
                      <Th>Band</Th>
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
                        <Td>{deptName(s.departmentId)}</Td>
                        <Td className="text-right tabular-nums">{fmtNum(s.cgpa, 2)}</Td>
                        <Td>{s.roleKey ? s.roleKey.replace(/_/g, " ") : "—"}</Td>
                        <Td className="text-right tabular-nums">{s.score === null ? "—" : Math.round(s.score)}</Td>
                        <Td>
                          <Badge tone={bandTone(s.band)}>{s.band}</Badge>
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
    </>
  );
}
