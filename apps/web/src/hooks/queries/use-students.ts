"use client";

import { MOCK_TWIN_OVERVIEW } from "@/lib/mock-data";
import { queryKeys } from "@/lib/query-keys";
import { useMockQuery } from "./base";

export function useTwinOverviewQuery<T = unknown>() {
  // TODO: <Fetch student twin overview from GET /api/v1/twin/overview>
  return useMockQuery<T>([...queryKeys.students.twin(), "overview"], MOCK_TWIN_OVERVIEW as unknown as T);
}
