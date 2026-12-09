"use client";

import { Alert, ConfirmDialog, useToast } from "@acadia/ui";
import type { ReactNode } from "react";
import {
  useAcademicMutation,
  useCoursesQuery,
  useDepartmentsQuery,
  useSessionsQuery,
} from "@/hooks/queries";
import { api } from "@/lib/api";

export interface Dept {
  id: string;
  name: string;
  code: string;
}
export interface Course {
  id: string;
  departmentId: string;
  name: string;
  code: string;
  durationSemesters: number;
}
export interface SubjectRow {
  id: string;
  courseId: string;
  departmentId: string | null;
  semesterNumber: number;
  name: string;
  code: string;
  credits: number;
  kind: "theory" | "lab" | "project";
}
export interface AcademicSessionRow {
  id: string;
  name: string;
  current: boolean;
  startDate: string | null;
  endDate: string | null;
}

export const KIND_LABEL: Record<SubjectRow["kind"], string> = { theory: "Theory", lab: "Lab", project: "Project" };

export const useDepts = () => useDepartmentsQuery<Dept[]>();
export const useCourses = () => useCoursesQuery<Course[]>();
export const useSessions = () => useSessionsQuery<AcademicSessionRow[]>();

/** The record a person asked to delete, shown in a confirmation. The API explains (409) when something still depends on it. */
export interface Removal {
  path: string;
  title: string;
  body: ReactNode;
  done: string;
}

export function RemoveDialog({ removal, onClose, onDone }: { removal: Removal | null; onClose: () => void; onDone: () => void }) {
  const toast = useToast();
  const run = useAcademicMutation(async () => {
    if (!removal) return { data: undefined };
    const r = await api.del(removal.path);
    toast.success(removal.done);
    onDone();
    return r;
  });
  const close = () => {
    run.clear();
    onClose();
  };
  return (
    <ConfirmDialog open={removal !== null} title={removal?.title ?? ""} confirmLabel="Remove" danger busy={run.busy} onConfirm={() => void run.run()} onClose={close}>
      {removal?.body}
      {run.error ? (
        <Alert tone="danger" className="mt-3">
          {run.error.message}
        </Alert>
      ) : null}
    </ConfirmDialog>
  );
}
