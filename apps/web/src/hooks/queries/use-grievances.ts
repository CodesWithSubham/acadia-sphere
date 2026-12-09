"use client";

import type { api } from "@/lib/api";
import { MOCK_FACULTY_GRIEVANCES } from "@/lib/mock-data";
import { queryKeys } from "@/lib/query-keys";
import { useToast } from "@acadia/ui";
import { useApiMutation, useMockQuery, type QueryParams } from "./base";

export function useGrievancesQuery<T = unknown[]>(params?: QueryParams, _pollWhileSubmitted = false) {
  // TODO: <Fetch grievances from GET /api/v1/grievances>
  return useMockQuery<T>(queryKeys.grievances.list(params), MOCK_FACULTY_GRIEVANCES as unknown as T);
}

export function useGrievanceDetailQuery<T = unknown>(id: string) {
  // TODO: <Fetch grievance detail from GET /api/v1/grievances/${id}>
  return useMockQuery<T>(queryKeys.grievances.detail(id), (MOCK_FACULTY_GRIEVANCES[0] ?? null) as unknown as T);
}

export function useClustersQuery<T = unknown[]>(params?: QueryParams) {
  // TODO: <Fetch grievance clusters from GET /api/v1/clusters>
  return useMockQuery<T>(queryKeys.grievances.issues(params), [] as unknown as T);
}

export function useClusterDetailQuery<T = unknown>(id: string) {
  // TODO: <Fetch cluster detail from GET /api/v1/clusters/${id}>
  return useMockQuery<T>(queryKeys.grievances.issue(id), null as unknown as T);
}

export function useGrievanceOverviewQuery<T = unknown>() {
  // TODO: <Fetch grievance overview from GET /api/v1/grievances/analytics/overview>
  return useMockQuery<T>(queryKeys.grievances.overview(), { total: 0, open: 0, resolved: 0, byCategory: [] } as unknown as T);
}

export function useGrievanceMutation<TData = unknown, TVariables = void>(
  _fn: (variables: TVariables) => ReturnType<typeof api.post<TData>>,
) {
  const toast = useToast();
  return useApiMutation<TData, TVariables>(async () => {
    // TODO: <Wire grievance mutations to backend>
    toast.info("TODO: <Implement grievance mutation>");
    return { data: undefined as unknown as TData };
  });
}
