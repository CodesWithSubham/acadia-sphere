"use client";

import { MOCK_SUBJECTS } from "@/lib/mock-data";
import { queryKeys } from "@/lib/query-keys";
import { useApiQuery, useMockQuery, type QueryParams } from "./base";

export function useDepartmentsQuery<T = { id: string; name: string; code: string }[]>() {
  return useApiQuery<T>(queryKeys.academics.departments(), "/departments");
}

export function useSubjectsQuery<T = unknown[]>(params?: QueryParams) {
  // TODO: <Fetch subjects from GET /api/v1/subjects>
  return useMockQuery<T>(queryKeys.academics.subjects(params), MOCK_SUBJECTS as unknown as T);
}
