"use client";

import { MOCK_FACULTY_GRIEVANCES } from "@/lib/mock-data";
import { queryKeys } from "@/lib/query-keys";
import { useMockQuery, type QueryParams } from "./base";

export function useGrievancesQuery<T = unknown[]>(params?: QueryParams) {
  // TODO: <Fetch grievances from GET /api/v1/grievances>
  return useMockQuery<T>(queryKeys.grievances.list(params), MOCK_FACULTY_GRIEVANCES as unknown as T);
}
