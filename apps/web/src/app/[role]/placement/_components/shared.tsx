"use client";

import { Alert, Badge, Card, CardBody, CardHeader, EmptyState, ProgressBar, Stat, Table, TableWrap, Td, Th, type Tone } from "@acadia/ui";
import { fmtPct, humanize } from "@/lib/format";

// shapes
export interface RoleOption {
  key: string;
  title: string;
  description: string;
  skillCount: number;
}
export interface SkillRow {
  skill: string;
  category: string;
  required: number;
  have: number;
  gap: number;
  weight: number;
  status: "met" | "partial" | "missing" | string;
  coverage: number;
  matchedFrom?: string;
  resources: string[];
}
export interface RoadmapPhase {
  phase: number;
  title: string;
  steps: { skill: string; from: number; to: number; resources: string[] }[];
}
export interface SkillGap {
  roleKey: string;
  roleTitle: string;
  rows: SkillRow[];
  strengths: SkillRow[];
  partial: SkillRow[];
  missing: SkillRow[];
  coveragePercent: number;
  priorities: SkillRow[];
  roadmap: RoadmapPhase[];
  missingData?: string[];
}
export interface Readiness {
  roleKey: string;
  score: number;
  band: string;
  components: { key: string; label: string; score: number; weight: number; contribution: number; note: string }[];
  skillGap: SkillGap;
  missingData: string[];
  source?: string;
  disclaimer?: string;
  backlogs?: number;
  computedAt?: string;
}
export interface PlacementProfile {
  targetRoleKey: string | null;
  skills: { name: string; level: number }[];
  certifications: { name: string; issuer?: string; year?: number }[];
  projects: { title: string; description?: string; techStack: string[]; url?: string }[];
  experienceMonths: number;
  dsaLevel: number;
  communicationLevel: number;
  updatedAt?: string | null;
}

export const bandTone = (band: string): Tone => (band === "Placement ready" ? "ok" : band === "Almost ready" ? "sea" : band === "Developing" ? "warn" : band === "Early stage" ? "danger" : "neutral");
export const scoreTone = (n: number): Tone => (n >= 80 ? "ok" : n >= 60 ? "sea" : n >= 40 ? "warn" : "danger");
const DATA_LABEL: Record<string, string> = { certifications: "certifications", projects: "projects", skills: "skills", experience: "experience", academics: "academic results" };

// readiness
export function ReadinessPanel({ r, roleTitle }: { r: Readiness; roleTitle?: string }) {
  return (
    <div className="space-y-5">
      <section aria-label="Readiness" className="grid gap-3 sm:grid-cols-3">
        <Stat label={`Readiness${roleTitle ? ` for ${roleTitle}` : ""}`} value={`${Math.round(r.score)} / 100`} tone={scoreTone(r.score) === "danger" ? "danger" : scoreTone(r.score) === "warn" ? "warn" : "ok"} />
        <Stat label="Band" value={<Badge tone={bandTone(r.band)} className="text-sm">{r.band}</Badge>} />
        <Stat label="Required skills covered" value={fmtPct(r.skillGap.coveragePercent, 0)} hint={`${r.skillGap.rows.length} skills for this role`} />
      </section>

      {r.missingData.length > 0 ? (
        <Alert tone="warn" title="Some inputs are missing">
          No {r.missingData.map((m) => DATA_LABEL[m] ?? m).join(" or ")} recorded yet, so those parts score low. Add them to see a fuller picture; nothing is guessed on your behalf.
        </Alert>
      ) : null}

      <Card>
        <CardHeader title="How the score is built" description="A weighted sum of five parts. The weights are set by the institution and the same for everyone." />
        <CardBody>
          <ul className="space-y-4">
            {r.components.map((c) => (
              <li key={c.key}>
                <div className="mb-1 flex flex-wrap items-baseline justify-between gap-x-3">
                  <span className="text-sm font-medium text-ink">
                    {c.label} <span className="font-normal text-ink-3">weighs {Math.round(c.weight * 100)}%</span>
                  </span>
                  <span className="text-sm tabular-nums text-ink-2">
                    {Math.round(c.score)}% → {c.contribution.toFixed(1)} points
                  </span>
                </div>
                <ProgressBar value={c.score} tone={scoreTone(c.score)} label={`${c.label} score`} />
                <p className="mt-1 text-[13px] text-ink-3">{c.note}</p>
              </li>
            ))}
          </ul>
        </CardBody>
      </Card>
      {r.disclaimer ? <p className="text-[13px] text-ink-3">{r.disclaimer}</p> : null}
    </div>
  );
}

// skill gap
function Level({ have, required }: { have: number; required: number }) {
  return (
    <span className="inline-flex items-center gap-1" role="img" aria-label={`Level ${have} of 5, role needs ${required}`}>
      {[1, 2, 3, 4, 5].map((n) => (
        <span key={n} aria-hidden className={`h-2.5 w-5 rounded-sm ${n <= have ? "bg-brand" : "bg-surface-2 ring-1 ring-inset ring-line-strong"} ${n === required ? "outline outline-2 outline-offset-1 outline-ink-3" : ""}`} />
      ))}
    </span>
  );
}

const STATUS_TONE: Record<string, Tone> = { met: "ok", partial: "warn", missing: "danger" };

export function SkillGapPanel({ gap }: { gap: SkillGap }) {
  const order = { missing: 0, partial: 1, met: 2 } as Record<string, number>;
  const rows = [...gap.rows].sort((a, b) => (order[a.status] ?? 3) - (order[b.status] ?? 3) || b.weight - a.weight);
  return (
    <div className="space-y-5">
      <Card>
        <CardHeader title={`Skills for ${gap.roleTitle}`} description="The outlined square is the level this role needs. Filled squares are the level you’ve recorded." />
        <TableWrap>
          <Table>
            <thead>
              <tr>
                <Th>Skill</Th>
                <Th>Level</Th>
                <Th>Status</Th>
                <Th>Where to learn</Th>
              </tr>
            </thead>
            <tbody>
              {rows.map((s) => (
                <tr key={s.skill}>
                  <Td>
                    <div className="font-medium text-ink">{s.skill}</div>
                    <div className="text-xs text-ink-3">
                      {humanize(s.category)}
                      {s.matchedFrom && s.matchedFrom !== s.skill ? ` · matched from “${s.matchedFrom}”` : ""}
                    </div>
                  </Td>
                  <Td>
                    <Level have={s.have} required={s.required} />
                  </Td>
                  <Td>
                    <Badge tone={STATUS_TONE[s.status] ?? "neutral"}>{s.status === "met" ? "Met" : s.status === "partial" ? `${s.gap} short` : s.have === 0 ? "Not recorded" : `${s.gap} short`}</Badge>
                  </Td>
                  <Td className="text-sm text-ink-2">{s.status === "met" ? "—" : s.resources.join(", ") || "—"}</Td>
                </tr>
              ))}
            </tbody>
          </Table>
        </TableWrap>
      </Card>

      {gap.roadmap.length > 0 ? (
        <Card>
          <CardHeader title="A suggested order" description="Biggest, most heavily weighted gaps first. These are suggestions, not requirements." />
          <CardBody>
            <ol className="space-y-5">
              {gap.roadmap.map((p) => (
                <li key={p.phase}>
                  <h3 className="text-sm font-semibold text-ink">
                    Step {p.phase}: {p.title}
                  </h3>
                  <ul className="mt-2 space-y-1.5 text-sm text-ink-2">
                    {p.steps.map((st) => (
                      <li key={st.skill}>
                        <span className="font-medium text-ink">{st.skill}</span>: level {st.from} → {st.to}
                        {st.resources.length ? <span className="text-ink-3"> · {st.resources.join(", ")}</span> : null}
                      </li>
                    ))}
                  </ul>
                </li>
              ))}
            </ol>
          </CardBody>
        </Card>
      ) : gap.rows.every((r) => r.status === "met") ? (
        <Card>
          <EmptyState title="Every required skill is met">Keep building projects and experience to stand out.</EmptyState>
        </Card>
      ) : null}
    </div>
  );
}
