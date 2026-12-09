"use client";

import { Badge, Card, CardBody, CardHeader, EmptyState } from "@acadia/ui";
import { Async, CardSkeleton, Detail } from "@/components/common";
import { usePlacementStudentViewQuery } from "@/hooks/queries";
import { fmtDate } from "@/lib/format";
import { ReadinessPanel, SkillGapPanel, type PlacementProfile, type Readiness } from "@/app/[role]/placement/_components/shared";

interface StaffView {
  student: { id: string; name: string; rollNumber: string | null; semester: number | null };
  profile: PlacementProfile | null;
  academics: { cgpa: number | null; backlogs: number };
  readiness: Readiness | null;
}

/** What the placement cell and administrators see for one student: the same indicators the student sees, never anything more. */
export function PlacementStudentView({ id }: { id: string }) {
  const data = usePlacementStudentViewQuery<StaffView>(id);
  return (
    <Async state={data} skeleton={<CardSkeleton rows={5} />}>
      {(d) =>
        !d.readiness ? (
          <Card>
            <EmptyState title="Not assessed yet">This student hasn’t filled in a placement profile, so there’s no readiness score to show.</EmptyState>
          </Card>
        ) : (
          <div className="space-y-5">
            <ReadinessPanel r={d.readiness} roleTitle={d.readiness.skillGap.roleTitle} />
            <SkillGapPanel gap={d.readiness.skillGap} />
            {d.profile ? (
              <Card>
                <CardHeader title="What the student recorded" description={d.profile.updatedAt ? `Last updated ${fmtDate(d.profile.updatedAt)}` : undefined} />
                <CardBody className="space-y-5">
                  <dl className="grid gap-4 sm:grid-cols-3">
                    <Detail label="Experience">{d.profile.experienceMonths} months</Detail>
                    <Detail label="DSA level">{d.profile.dsaLevel} of 5</Detail>
                    <Detail label="Communication">{d.profile.communicationLevel} of 5</Detail>
                  </dl>
                  <div>
                    <h3 className="text-[13px] font-medium text-ink-3">Skills</h3>
                    <ul className="mt-1.5 flex flex-wrap gap-1.5">
                      {d.profile.skills.map((s) => (
                        <li key={s.name}>
                          <Badge>
                            {s.name} · {s.level}
                          </Badge>
                        </li>
                      ))}
                    </ul>
                  </div>
                  {d.profile.projects.length > 0 ? (
                    <div>
                      <h3 className="text-[13px] font-medium text-ink-3">Projects</h3>
                      <ul className="mt-1.5 space-y-2 text-sm">
                        {d.profile.projects.map((p) => (
                          <li key={p.title}>
                            <span className="font-medium text-ink">{p.title}</span>
                            {p.techStack.length ? <span className="text-ink-3"> · {p.techStack.join(", ")}</span> : null}
                            {p.description ? <p className="text-ink-2">{p.description}</p> : null}
                          </li>
                        ))}
                      </ul>
                    </div>
                  ) : null}
                  {d.profile.certifications.length > 0 ? (
                    <div>
                      <h3 className="text-[13px] font-medium text-ink-3">Certifications</h3>
                      <ul className="mt-1.5 space-y-1 text-sm text-ink-2">
                        {d.profile.certifications.map((c) => (
                          <li key={c.name}>
                            {c.name}
                            {c.issuer ? `, ${c.issuer}` : ""}
                            {c.year ? ` (${c.year})` : ""}
                          </li>
                        ))}
                      </ul>
                    </div>
                  ) : null}
                </CardBody>
              </Card>
            ) : null}
          </div>
        )
      }
    </Async>
  );
}
