"use client";

import type { api } from "@/lib/api";
import { queryKeys } from "@/lib/query-keys";
import { useApiMutation, useApiQuery, type QueryParams } from "./base";

export function useDepartmentsQuery<T = { id: string; name: string; code: string }[]>() {
  return useApiQuery<T>(queryKeys.academics.departments(), "/departments");
}

export function useCoursesQuery<T = unknown[]>(params?: QueryParams) {
  return useApiQuery<T>(queryKeys.academics.courses(params), "/courses", params);
}

export function useSubjectsQuery<T = unknown[]>(params?: QueryParams, enabled = true) {
  return useApiQuery<T>(
    queryKeys.academics.subjects(params),
    enabled ? "/subjects" : null,
    params,
  );
}

export function useSessionsQuery<T = unknown[]>() {
  return useApiQuery<T>(queryKeys.academics.sessions(), "/academic-sessions");
}

export function useEnrolmentsQuery<T = unknown[]>(params?: QueryParams, enabled = true) {
  return useApiQuery<T>(
    queryKeys.academics.enrolments(params),
    enabled ? "/enrollments" : null,
    params,
  );
}

export function useFacultyAssignmentsQuery<T = unknown[]>(params?: QueryParams) {
  return useApiQuery<T>(queryKeys.academics.teaching(params), "/faculty-assignments", params);
}

export function useAcademicMutation<TData = unknown, TVariables = void>(
  fn: (variables: TVariables) => ReturnType<typeof api.post<TData>>,
) {
  return useApiMutation<TData, TVariables>(fn, {
    invalidate: [queryKeys.academics.all],
  });
}
