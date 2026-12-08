"use client";

import type { api } from "@/lib/api";
import {
  MOCK_ADMIN_INSTITUTION,
  MOCK_ADMIN_JOBS,
  MOCK_ADMIN_SYSTEM,
  MOCK_MY_ANALYTICS,
  MOCK_SUBJECT_ANALYTICS,
} from "@/lib/mock-data";
import { queryKeys } from "@/lib/query-keys";
import { useApiMutation, useApiQuery, useMockQuery, type QueryParams } from "./base";

export function useUsersQuery<T = unknown[]>(params?: QueryParams, enabled = true) {
  return useApiQuery<T>(
    queryKeys.admin.users(params),
    enabled ? "/users" : null,
    params,
  );
}

export function useAdminMutation<TData = unknown, TVariables = void>(
  fn: (variables: TVariables) => ReturnType<typeof api.post<TData>>,
) {
  return useApiMutation<TData, TVariables>(fn, {
    invalidate: [queryKeys.admin.all],
  });
}

export function useAdminJobsQuery<T = unknown>(params?: QueryParams) {
  // TODO: <Fetch admin jobs from GET /api/v1/admin/jobs>
  return useMockQuery<T>(queryKeys.admin.jobs(params), MOCK_ADMIN_JOBS as unknown as T);
}

export function useAdminSystemQuery<T = unknown>() {
  // TODO: <Fetch admin system status from GET /api/v1/admin/system>
  return useMockQuery<T>([...queryKeys.admin.all, "system"], MOCK_ADMIN_SYSTEM as unknown as T);
}

export function useInstitutionAnalyticsQuery<T = unknown>() {
  // TODO: <Fetch institution analytics from GET /api/v1/analytics/institution>
  return useMockQuery<T>(queryKeys.admin.dashboard("institution"), MOCK_ADMIN_INSTITUTION as unknown as T);
}

export function useSubjectAnalyticsQuery<T = unknown>(subjectId: string | null | undefined) {
  const fallback = {
    academicSession: "2026-27",
    enrolledStudents: 0,
    attendance: { recorded: 0, averagePercent: null, shortage: 0, watch: 0, thresholdPercent: 75 },
    assessments: { published: 0, attempts: 0, averagePercent: null },
    weakestTopics: [],
    strongestTopics: [],
    privacy: "",
  };
  const data = (subjectId ? MOCK_SUBJECT_ANALYTICS[subjectId] : undefined) ?? fallback;
  // TODO: <Fetch subject analytics from GET /api/v1/analytics/subjects/${subjectId}>
  return useMockQuery<T>([...queryKeys.admin.dashboard("subject"), subjectId ?? ""], data as unknown as T);
}

export function useMyAnalyticsQuery<T = unknown>() {
  // TODO: <Fetch personal analytics from GET /api/v1/analytics/me>
  return useMockQuery<T>(queryKeys.admin.dashboard("me"), MOCK_MY_ANALYTICS as unknown as T);
}
