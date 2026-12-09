"use client";

import { PageHeader, Tabs } from "@acadia/ui";
import { useState } from "react";
import { Require } from "@/components/common";
import { EnrolmentsTab } from "./enrolments-tab";
import { SessionsTab } from "./sessions-tab";
import { StructureTab } from "./structure-tab";
import { TeachingTab } from "./teaching-tab";

type Tab = "structure" | "sessions" | "enrolments" | "teaching";

/** Departments, courses, subjects, academic years, who is enrolled where, and who teaches what. This is the data every access rule is built on. */
export function StructurePage() {
  const [tab, setTab] = useState<Tab>("structure");
  return (
    <Require permission="institution:manage_structure">
      <PageHeader title="Academic structure" description="The departments, courses and subjects behind every document, assessment and result, and who is enrolled in or teaches each." />
      <div className="mb-5">
        <Tabs
          label="Academic structure sections"
          value={tab}
          onChange={setTab}
          tabs={[
            { value: "structure", label: "Courses and subjects" },
            { value: "sessions", label: "Sessions" },
            { value: "enrolments", label: "Student enrolments" },
            { value: "teaching", label: "Faculty teaching" },
          ]}
        />
      </div>
      {tab === "structure" ? <StructureTab /> : null}
      {tab === "sessions" ? <SessionsTab /> : null}
      {tab === "enrolments" ? <EnrolmentsTab /> : null}
      {tab === "teaching" ? <TeachingTab /> : null}
    </Require>
  );
}
