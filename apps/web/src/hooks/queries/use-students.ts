"use client";

import type { api } from "@/lib/api";
import { MOCK_TWIN_OVERVIEW } from "@/lib/mock-data";
import { queryKeys } from "@/lib/query-keys";
import { useApiMutation, useApiQuery, useMockQuery, type QueryParams } from "./base";

export function useStudentsQuery<T = unknown[]>(params?: QueryParams) {
  return useApiQuery<T>(queryKeys.students.list(params), "/students", params);
}

export function useStudentDetailQuery<T = unknown>(id: string) {
  return useApiQuery<T>(queryKeys.students.detail(id), `/students/${id}`);
}

export function useStudentDiagnosticsQuery<T = unknown>(id: string) {
  // TODO: <Fetch student diagnostics from GET /api/v1/diagnostics/students/${id}>
  return useMockQuery<T>([...queryKeys.students.detail(id), "diagnostics"], { topics: [], attempts: [] } as unknown as T);
}

export function useStudentAcademicsQuery<T = unknown>(id: string) {
  // TODO: <Fetch student academics from GET /api/v1/records/students/${id}/academics>
  return useMockQuery<T>([...queryKeys.students.detail(id), "academics"], { cgpa: null, semesters: [], backlogs: [] } as unknown as T);
}

export function useStudentAttendanceQuery<T = unknown>(id: string) {
  // TODO: <Fetch student attendance from GET /api/v1/records/students/${id}/attendance>
  return useMockQuery<T>([...queryKeys.students.detail(id), "attendance"], { records: [], thresholdPercent: 75 } as unknown as T);
}

export function useTwinOverviewQuery<T = unknown>() {
  // TODO: <Fetch twin overview from GET /api/v1/twin/overview>
  return useMockQuery<T>([...queryKeys.students.twin(), "overview"], MOCK_TWIN_OVERVIEW as unknown as T);
}

export function useTwinRisksQuery<T = unknown>() {
  // TODO: <Fetch twin risks from GET /api/v1/twin/risks>
  return useMockQuery<T>([...queryKeys.students.twin(), "risks"], {
    flags: [],
  } as unknown as T);
}

export function useTwinScenariosQuery<T = unknown[]>() {
  // TODO: <Fetch twin scenarios from GET /api/v1/twin/scenarios>
  return useMockQuery<T>([...queryKeys.students.twin(), "scenarios"], [] as unknown as T);
}

export function useTwinAttendanceQuery<T = unknown>(params?: QueryParams) {
  // TODO: <Fetch twin attendance from GET /api/v1/twin/attendance>
  return useMockQuery<T>([...queryKeys.students.twin(), "attendance", params ?? {}], {
    term: null,
    report: { thresholdPercent: 75, overall: null, subjects: [], assumptions: [] },
  } as unknown as T);
}

export function useTwinMutation<TData = unknown, TVariables = void>(
  _fn: (variables: TVariables) => ReturnType<typeof api.post<TData>>,
) {
  // TODO: <Wire twin mutations to backend>
  return useApiMutation<TData, TVariables>(async () => ({ data: undefined as unknown as TData }));
}
