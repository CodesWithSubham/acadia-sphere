"use client";

import { MOCK_DEPARTMENTS, MOCK_SUBJECTS } from "@/lib/mock-data";
import { queryKeys } from "@/lib/query-keys";
import { useMockQuery, type QueryParams } from "./base";

export function useDepartmentsQuery<T = { id: string; name: string; code: string }[]>() {
  // TODO: <Fetch departments from GET /api/v1/departments>
  return useMockQuery<T>(queryKeys.academics.departments(), MOCK_DEPARTMENTS as unknown as T);
}

export function useSubjectsQuery<T = unknown[]>(params?: QueryParams) {
  // TODO: <Fetch subjects from GET /api/v1/subjects>
  return useMockQuery<T>(queryKeys.academics.subjects(params), MOCK_SUBJECTS as unknown as T);
}
