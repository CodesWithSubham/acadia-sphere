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

export function useAdminAuditQuery<T = unknown[]>(params?: QueryParams) {
  return useApiQuery<T>(queryKeys.admin.audit(params), "/admin/audit", params);
}

export function useAdminSettingsQuery<T = unknown>() {
  // TODO: <Fetch institution policy settings from GET /api/v1/admin/settings>
  return useMockQuery<T>(queryKeys.admin.settings(), {
    attendanceThresholdPercent: 75,
    attendanceWarnMarginPercent: 5,
    passGradePoints: 4,
    aiRetentionDays: 90,
    usingDefaults: true,
    updatedAt: null,
    gradeScale: [
      { minPercent: 90, letter: "O", points: 10 },
      { minPercent: 80, letter: "A+", points: 9 },
      { minPercent: 70, letter: "A", points: 8 },
      { minPercent: 60, letter: "B+", points: 7 },
      { minPercent: 50, letter: "B", points: 6 },
      { minPercent: 40, letter: "C", points: 5 },
      { minPercent: 0, letter: "F", points: 0 },
    ],
  } as unknown as T);
}

export function useAdminJobsQuery<T = unknown>(
  params?: QueryParams,
  _pollMs: number | false | ((data: T | undefined) => number | false) = false,
) {
  // TODO: <Fetch admin jobs from GET /api/v1/admin/jobs>
  return useMockQuery<T>(queryKeys.admin.jobs(params), MOCK_ADMIN_JOBS as unknown as T);
}

export function useAdminSystemQuery<T = unknown>(_pollMs: number | false = 15_000) {
  // TODO: <Fetch admin system status from GET /api/v1/admin/system>
  return useMockQuery<T>([...queryKeys.admin.all, "system"], MOCK_ADMIN_SYSTEM as unknown as T);
}

export function useAdminAiTracesQuery<T = unknown>(params?: QueryParams) {
  // TODO: <Fetch AI traces from GET /api/v1/admin/ai-traces>
  return useMockQuery<T>([...queryKeys.admin.all, "ai-traces", params ?? {}], {
    days: 7,
    total: 0,
    byFeature: [],
    byStatus: [],
    recent: [],
  } as unknown as T);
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

export function useAdminMutation<TData = unknown, TVariables = void>(
  fn: (variables: TVariables) => ReturnType<typeof api.post<TData>>,
) {
  return useApiMutation<TData, TVariables>(fn, {
    invalidate: [queryKeys.admin.all],
  });
}
