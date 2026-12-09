"use client";

import { Select } from "@acadia/ui";
import type { SelectHTMLAttributes } from "react";
import { useSubjectsQuery } from "@/hooks/queries";

export interface SubjectOption {
  id: string;
  name: string;
  code: string;
  semesterNumber: number;
  credits: number;
  courseId: string;
}

/** Subjects the signed-in user is allowed to see (students: enrolled, faculty: assigned, admins: all). */
export function useSubjects() {
  return useSubjectsQuery<SubjectOption[]>({ pageSize: 200 });
}

export function SubjectSelect({
  value,
  onChange,
  label = "Subject",
  allLabel,
  required,
  ...rest
}: {
  value: string;
  onChange: (id: string) => void;
  label?: string;
  allLabel?: string;
  required?: boolean;
} & Omit<SelectHTMLAttributes<HTMLSelectElement>, "value" | "onChange">) {
  const subjects = useSubjects();
  return (
    <Select label={label} value={value} onChange={(e) => onChange(e.target.value)} required={required} {...rest}>
      {allLabel !== undefined ? <option value="">{allLabel}</option> : <option value="">Choose a subject</option>}
      {subjects.data?.map((s) => (
        <option key={s.id} value={s.id}>
          {s.code} · {s.name}
        </option>
      ))}
    </Select>
  );
}
