"use client";

import { MOCK_OFFICER_ANALYTICS } from "@/lib/mock-data";
import { queryKeys } from "@/lib/query-keys";
import { useMockQuery } from "./base";

export function usePlacementAnalyticsQuery<T = unknown>() {
  // TODO: <Fetch placement analytics from GET /api/v1/placement/analytics>
  return useMockQuery<T>(queryKeys.placement.overview(), MOCK_OFFICER_ANALYTICS as unknown as T);
}
