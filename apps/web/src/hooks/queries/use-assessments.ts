"use client";

import { MOCK_FACULTY_DRAFTS } from "@/lib/mock-data";
import { queryKeys } from "@/lib/query-keys";
import { useMockQuery, type QueryParams } from "./base";

export function useAssessmentsQuery<T = unknown[]>(params?: QueryParams) {
  // TODO: <Fetch assessments from GET /api/v1/assessments>
  return useMockQuery<T>(queryKeys.assessments.list(params), MOCK_FACULTY_DRAFTS as unknown as T);
}
