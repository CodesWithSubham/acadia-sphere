"use client";

import { Alert, Badge, Button, Card, CardBody, CardHeader, EmptyState, Input, LineChart, PageHeader, Select, Table, TableWrap, Tabs, Td, Textarea, Th, useToast } from "@acadia/ui";
import { Plus, Trash2 } from "lucide-react";
import { useEffect, useState } from "react";
import { Async, CardSkeleton } from "@/components/common";
import {
  usePlacementHistoryQuery,
  usePlacementMutation,
  usePlacementProfileQuery,
  usePlacementReadinessQuery,
  usePlacementRolesQuery,
} from "@/hooks/queries";
import { api } from "@/lib/api";
import { fmtDate } from "@/lib/format";
import { bandTone, ReadinessPanel, SkillGapPanel, type PlacementProfile, type Readiness, type RoleOption } from "./shared";

type Tab = "readiness" | "skills" | "profile" | "history";
interface HistoryRow {
  id: string;
  roleKey: string;
  score: number;
  band: string;
  coveragePercent: number;
  computedAt: string;
}

/** A student's own placement picture: pick a target role, see the score and what drives it, and keep the profile that feeds it up to date. */
export function StudentPlacement() {
  const [tab, setTab] = useState<Tab>("readiness");
  const roles = usePlacementRolesQuery<RoleOption[]>();
  const profile = usePlacementProfileQuery<PlacementProfile>();
  const [selectedRole, setRole] = useState("");
  const role = selectedRole || profile.data?.targetRoleKey || roles.data?.[0]?.key || "";
  const readiness = usePlacementReadinessQuery<Readiness>(role || null);
  const title = roles.data?.find((r) => r.key === role)?.title;

  return (
    <>
      <PageHeader title="Placement readiness" description="An indicator built from your results, your skills and your experience. It’s a way to see what to work on, not a prediction of any company’s decision." />
      <Card className="mb-4 p-4 sm:max-w-md">
        <Select label="Role you’re aiming for" value={role} onChange={(e) => setRole(e.target.value)} hint={roles.data?.find((r) => r.key === role)?.description}>
          {roles.data?.map((r) => (
            <option key={r.key} value={r.key}>
              {r.title}
            </option>
          ))}
        </Select>
      </Card>
      <Tabs
        label="Placement sections"
        value={tab}
        onChange={setTab}
        tabs={[
          { value: "readiness", label: "Readiness" },
          { value: "skills", label: "Skill gap" },
          { value: "profile", label: "My profile" },
          { value: "history", label: "History" },
        ]}
      />
      <div className="mt-5">
        {tab === "readiness" ? (
          <Async state={readiness} skeleton={<CardSkeleton rows={5} />}>
            {(r) => <ReadinessPanel r={r} {...(title ? { roleTitle: title } : {})} />}
          </Async>
        ) : null}
        {tab === "skills" ? (
          <Async state={readiness} skeleton={<CardSkeleton rows={5} />}>
            {(r) => <SkillGapPanel gap={r.skillGap} />}
          </Async>
        ) : null}
        {tab === "profile" ? (
          <Async state={profile} skeleton={<CardSkeleton rows={5} />}>
            {(p) => (
              <ProfileEditor
                profile={p}
                roles={roles.data ?? []}
                onSaved={(saved) => {
                  profile.set(saved);
                  readiness.reload();
                }}
              />
            )}
          </Async>
        ) : null}
        {tab === "history" ? <History /> : null}
      </div>
    </>
  );
}

// history
function History() {
  const h = usePlacementHistoryQuery<HistoryRow[]>();
  return (
    <Async state={h} skeleton={<CardSkeleton rows={3} />}>
      {(rows) =>
        rows.length === 0 ? (
          <Card>
            <EmptyState title="No history yet">Each time you open your readiness, a snapshot is saved so you can see progress.</EmptyState>
          </Card>
        ) : (
          <div className="space-y-5">
            {rows.length > 1 ? (
              <Card>
                <CardHeader title="Score over time" />
                <CardBody>
                  <LineChart label="Placement readiness score over time" yMin={0} yMax={100} format={(n) => String(Math.round(n))} series={[{ name: "Score", points: [...rows].reverse().map((r) => ({ x: fmtDate(r.computedAt), y: r.score })) }]} />
                </CardBody>
              </Card>
            ) : null}
            <Card>
              <TableWrap>
                <Table>
                  <thead>
                    <tr>
                      <Th>When</Th>
                      <Th>Role</Th>
                      <Th className="text-right">Score</Th>
                      <Th>Band</Th>
                    </tr>
                  </thead>
                  <tbody>
                    {rows.map((r) => (
                      <tr key={r.id}>
                        <Td>{fmtDate(r.computedAt)}</Td>
                        <Td>{r.roleKey.replace(/_/g, " ")}</Td>
                        <Td className="text-right tabular-nums">{Math.round(r.score)}</Td>
                        <Td>
                          <Badge tone={bandTone(r.band)}>{r.band}</Badge>
                        </Td>
                      </tr>
                    ))}
                  </tbody>
                </Table>
              </TableWrap>
            </Card>
          </div>
        )
      }
    </Async>
  );
}

// profile form
interface FormProject {
  title: string;
  description: string;
  stack: string;
}

function ProfileEditor({ profile, roles, onSaved }: { profile: PlacementProfile; roles: RoleOption[]; onSaved: (p: PlacementProfile) => void }) {
  const toast = useToast();
  const [target, setTarget] = useState(profile.targetRoleKey ?? "");
  const [skills, setSkills] = useState(profile.skills.map((s) => ({ name: s.name, level: String(s.level) })));
  const [certs, setCerts] = useState(profile.certifications.map((c) => ({ name: c.name, issuer: c.issuer ?? "", year: c.year ? String(c.year) : "" })));
  const [projects, setProjects] = useState<FormProject[]>(profile.projects.map((p) => ({ title: p.title, description: p.description ?? "", stack: p.techStack.join(", ") })));
  const [months, setMonths] = useState(String(profile.experienceMonths));
  const [dsa, setDsa] = useState(String(profile.dsaLevel));
  const [comm, setComm] = useState(String(profile.communicationLevel));

  const save = usePlacementMutation(async () => {
    const int = (v: string, d = 0) => (Number.isFinite(Number.parseInt(v, 10)) ? Number.parseInt(v, 10) : d);
    const body = {
      ...(target ? { targetRoleKey: target } : {}),
      skills: skills.filter((s) => s.name.trim()).map((s) => ({ name: s.name.trim(), level: Math.min(5, Math.max(0, int(s.level))) })),
      certifications: certs.filter((c) => c.name.trim()).map((c) => ({ name: c.name.trim(), ...(c.issuer.trim() ? { issuer: c.issuer.trim() } : {}), ...(c.year ? { year: int(c.year) } : {}) })),
      projects: projects.filter((p) => p.title.trim()).map((p) => ({ title: p.title.trim(), ...(p.description.trim() ? { description: p.description.trim() } : {}), techStack: p.stack.split(",").map((t) => t.trim()).filter(Boolean) })),
      experienceMonths: int(months),
      dsaLevel: Math.min(5, Math.max(0, int(dsa))),
      communicationLevel: Math.min(5, Math.max(0, int(comm))),
    };
    const r = await api.put<PlacementProfile>("/placement/profile", body);
    toast.success("Profile saved", "Your readiness score now uses these details.");
    onSaved(r.data);
    return r;
  });
  const errs = save.error?.fieldErrors ?? {};

  return (
    <form
      className="space-y-5"
      onSubmit={(e) => {
        e.preventDefault();
        void save.run();
      }}
    >
      {save.error ? (
        <Alert tone="danger" title="Couldn’t save your profile">
          {save.error.message}
          {Object.keys(errs).length ? (
            <ul className="mt-1 list-disc pl-5">
              {Object.entries(errs).map(([k, v]) => (
                <li key={k}>
                  {k}: {v}
                </li>
              ))}
            </ul>
          ) : null}
        </Alert>
      ) : null}
      <Alert title="You’re the source for this page">Skills, projects and certifications are what you tell us. They aren’t verified, and your faculty and the placement cell see them as written.</Alert>

      <Card>
        <CardHeader title="Basics" />
        <CardBody className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Select label="Target role" value={target} onChange={(e) => setTarget(e.target.value)}>
            <option value="">Not chosen</option>
            {roles.map((r) => (
              <option key={r.key} value={r.key}>
                {r.title}
              </option>
            ))}
          </Select>
          <Input label="Experience (months)" type="number" min={0} max={240} value={months} onChange={(e) => setMonths(e.target.value)} hint="Internships and work" />
          <Input label="DSA level (0–5)" type="number" min={0} max={5} value={dsa} onChange={(e) => setDsa(e.target.value)} />
          <Input label="Communication (0–5)" type="number" min={0} max={5} value={comm} onChange={(e) => setComm(e.target.value)} />
        </CardBody>
      </Card>

      <Card>
        <CardHeader title="Skills" description="Rate yourself from 0 (none) to 5 (could teach it)." actions={<Button size="sm" variant="secondary" onClick={() => setSkills([...skills, { name: "", level: "3" }])}><Plus size={14} aria-hidden /> Add skill</Button>} />
        <CardBody className="space-y-3">
          {skills.length === 0 ? <p className="text-sm text-ink-3">No skills yet.</p> : null}
          {skills.map((s, i) => (
            <div key={i} className="grid grid-cols-[1fr_5.5rem_auto] items-end gap-2">
              <Input label="Skill" hideLabel placeholder="e.g. SQL" value={s.name} onChange={(e) => setSkills(skills.map((x, j) => (j === i ? { ...x, name: e.target.value } : x)))} maxLength={80} error={errs[`skills.${i}.name`]} />
              <Input label="Level" hideLabel type="number" min={0} max={5} value={s.level} onChange={(e) => setSkills(skills.map((x, j) => (j === i ? { ...x, level: e.target.value } : x)))} aria-label={`Level for ${s.name || "skill " + (i + 1)}`} />
              <Button variant="ghost" size="sm" onClick={() => setSkills(skills.filter((_, j) => j !== i))} aria-label={`Remove ${s.name || "skill " + (i + 1)}`}>
                <Trash2 size={15} aria-hidden />
              </Button>
            </div>
          ))}
        </CardBody>
      </Card>

      <Card>
        <CardHeader title="Projects" actions={<Button size="sm" variant="secondary" onClick={() => setProjects([...projects, { title: "", description: "", stack: "" }])}><Plus size={14} aria-hidden /> Add project</Button>} />
        <CardBody className="space-y-4">
          {projects.length === 0 ? <p className="text-sm text-ink-3">No projects yet.</p> : null}
          {projects.map((p, i) => (
            <div key={i} className="space-y-2 rounded-md border border-line p-3">
              <div className="flex items-end gap-2">
                <Input label="Title" value={p.title} onChange={(e) => setProjects(projects.map((x, j) => (j === i ? { ...x, title: e.target.value } : x)))} maxLength={150} containerClassName="flex-1" error={errs[`projects.${i}.title`]} />
                <Button variant="ghost" size="sm" onClick={() => setProjects(projects.filter((_, j) => j !== i))} aria-label={`Remove project ${p.title || i + 1}`}>
                  <Trash2 size={15} aria-hidden />
                </Button>
              </div>
              <Input label="Technologies" hint="Separate with commas" value={p.stack} onChange={(e) => setProjects(projects.map((x, j) => (j === i ? { ...x, stack: e.target.value } : x)))} />
              <Textarea label="What it does" rows={2} value={p.description} onChange={(e) => setProjects(projects.map((x, j) => (j === i ? { ...x, description: e.target.value } : x)))} maxLength={800} />
            </div>
          ))}
        </CardBody>
      </Card>

      <Card>
        <CardHeader title="Certifications" actions={<Button size="sm" variant="secondary" onClick={() => setCerts([...certs, { name: "", issuer: "", year: "" }])}><Plus size={14} aria-hidden /> Add certification</Button>} />
        <CardBody className="space-y-3">
          {certs.length === 0 ? <p className="text-sm text-ink-3">No certifications yet.</p> : null}
          {certs.map((c, i) => (
            <div key={i} className="grid gap-2 sm:grid-cols-[1fr_12rem_6rem_auto] sm:items-end">
              <Input label="Name" value={c.name} onChange={(e) => setCerts(certs.map((x, j) => (j === i ? { ...x, name: e.target.value } : x)))} maxLength={150} />
              <Input label="Issuer" value={c.issuer} onChange={(e) => setCerts(certs.map((x, j) => (j === i ? { ...x, issuer: e.target.value } : x)))} maxLength={120} />
              <Input label="Year" type="number" min={2000} max={2100} value={c.year} onChange={(e) => setCerts(certs.map((x, j) => (j === i ? { ...x, year: e.target.value } : x)))} />
              <Button variant="ghost" size="sm" onClick={() => setCerts(certs.filter((_, j) => j !== i))} aria-label={`Remove certification ${c.name || i + 1}`}>
                <Trash2 size={15} aria-hidden />
              </Button>
            </div>
          ))}
        </CardBody>
      </Card>

      <div className="flex justify-end">
        <Button type="submit" loading={save.busy}>
          Save profile
        </Button>
      </div>
    </form>
  );
}
