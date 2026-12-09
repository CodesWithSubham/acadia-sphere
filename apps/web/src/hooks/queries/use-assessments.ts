"use client";

import type { api } from "@/lib/api";
import { MOCK_FACULTY_DRAFTS } from "@/lib/mock-data";
import { queryKeys } from "@/lib/query-keys";
import { useToast } from "@acadia/ui";
import { useApiMutation, useMockQuery, type QueryParams } from "./base";

export function useAssessmentsQuery<T = unknown[]>(params?: QueryParams, _pollWhileGenerating = false) {
  // TODO: <Fetch assessments from GET /api/v1/assessments>
  return useMockQuery<T>(queryKeys.assessments.list(params), MOCK_FACULTY_DRAFTS as unknown as T);
}

export function useAssessmentDetailQuery<T = unknown>(id: string, _pollWhileGenerating = false) {
  // TODO: <Fetch assessment detail from GET /api/v1/assessments/${id}>
  return useMockQuery<T>(queryKeys.assessments.detail(id), (MOCK_FACULTY_DRAFTS[0] ?? null) as unknown as T);
}

export function useAssessmentQuestionsQuery<T = unknown[]>(id: string, _enabled = true) {
  // TODO: <Fetch assessment questions from GET /api/v1/assessments/${id}/questions>
  return useMockQuery<T>([...queryKeys.assessments.detail(id), "questions"], [] as unknown as T);
}

export function useAssessmentAttemptsQuery<T = unknown[]>(id: string, _enabled = true) {
  // TODO: <Fetch assessment attempts from GET /api/v1/assessments/${id}/attempts>
  return useMockQuery<T>([...queryKeys.assessments.detail(id), "attempts"], [] as unknown as T);
}

export function useAssessmentAnalyticsQuery<T = unknown>(id: string, _enabled = true) {
  // TODO: <Fetch assessment analytics from GET /api/v1/assessments/${id}/analytics>
  return useMockQuery<T>([...queryKeys.assessments.detail(id), "analytics"], { attempts: 0, averagePercent: null, topics: [] } as unknown as T);
}

export function useStudentAssessmentAttemptsQuery<T = unknown[]>(assessmentId: string, _enabled = true) {
  // TODO: <Fetch student attempts from GET /api/v1/attempts>
  return useMockQuery<T>([...queryKeys.assessments.detail(assessmentId), "my-attempts"], [] as unknown as T);
}

export function useAttemptStateQuery<T = unknown>(attemptId: string) {
  // TODO: <Fetch attempt state from GET /api/v1/attempts/${attemptId}>
  return useMockQuery<T>(queryKeys.assessments.attempt("current", attemptId), null as unknown as T);
}

export function useAttemptResultQuery<T = unknown>(attemptId: string) {
  // TODO: <Fetch attempt result from GET /api/v1/attempts/${attemptId}/result>
  return useMockQuery<T>([...queryKeys.assessments.attempt("current", attemptId), "result"], null as unknown as T);
}

export function useDiagnosticsMeQuery<T = unknown>(params?: QueryParams) {
  // TODO: <Fetch personal diagnostics from GET /api/v1/diagnostics/me>
  return useMockQuery<T>(queryKeys.assessments.diagnostics(params), { reports: [], topicMastery: [] } as unknown as T);
}

export function useAssessmentMutation<TData = unknown, TVariables = void>(
  _fn: (variables: TVariables) => ReturnType<typeof api.post<TData>>,
) {
  const toast = useToast();
  return useApiMutation<TData, TVariables>(async () => {
    // TODO: <Wire assessment mutations to backend>
    toast.info("TODO: <Implement assessment mutation>");
    return { data: undefined as unknown as TData };
  });
}
