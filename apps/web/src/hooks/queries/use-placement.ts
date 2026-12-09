"use client";

import type { api } from "@/lib/api";
import { MOCK_OFFICER_ANALYTICS } from "@/lib/mock-data";
import { queryKeys } from "@/lib/query-keys";
import { useToast } from "@acadia/ui";
import { useApiMutation, useMockQuery, type QueryParams } from "./base";

export function usePlacementAnalyticsQuery<T = unknown>() {
  // TODO: <Fetch placement analytics from GET /api/v1/placement/analytics>
  return useMockQuery<T>(queryKeys.placement.overview(), MOCK_OFFICER_ANALYTICS as unknown as T);
}

export function usePlacementRolesQuery<T = unknown[]>() {
  // TODO: <Fetch placement roles from GET /api/v1/placement/roles>
  return useMockQuery<T>(queryKeys.placement.roles(), [
    { key: "sde", title: "Software Development Engineer", description: "Backend, DSA & System Design", skillCount: 5 },
    { key: "data-analyst", title: "Data Analyst", description: "SQL, Python, Statistics & BI", skillCount: 4 },
  ] as unknown as T);
}

export function usePlacementStudentsQuery<T = unknown[]>(params?: QueryParams) {
  // TODO: <Fetch placement students from GET /api/v1/placement/students>
  return useMockQuery<T>([...queryKeys.placement.all, "students", params ?? {}], [] as unknown as T);
}

export function usePlacementStudentViewQuery<T = unknown>(id: string) {
  // TODO: <Fetch placement student view from GET /api/v1/placement/students/${id}>
  return useMockQuery<T>([...queryKeys.placement.all, "student", id], null as unknown as T);
}

export function usePlacementProfileQuery<T = unknown>() {
  // TODO: <Fetch placement profile from GET /api/v1/placement/profile>
  return useMockQuery<T>([...queryKeys.placement.all, "profile"], {
    targetRoleKey: "sde",
    skills: [
      { name: "TypeScript", level: 4 },
      { name: "React", level: 4 },
      { name: "Node.js", level: 3 },
    ],
    certifications: [],
    projects: [],
    experienceMonths: 2,
    dsaLevel: 3,
    communicationLevel: 4,
    updatedAt: null,
  } as unknown as T);
}

export function usePlacementReadinessQuery<T = unknown>(role: string | null | undefined) {
  // TODO: <Fetch placement readiness from GET /api/v1/placement/readiness>
  return useMockQuery<T>(queryKeys.placement.readiness({ role: role ?? "sde" }), {
    roleKey: role ?? "sde",
    score: 72,
    band: "Almost ready",
    components: [
      { key: "skills", label: "Role skill coverage", score: 75, weight: 0.4, contribution: 30, note: "3 of 4 core skills covered" },
      { key: "academics", label: "Academic standing", score: 80, weight: 0.3, contribution: 24, note: "CGPA & backlog check" },
      { key: "dsa", label: "DSA & problem solving", score: 60, weight: 0.3, contribution: 18, note: "Level 3 of 5" },
    ],
    skillGap: {
      roleKey: role ?? "sde",
      roleTitle: "Software Development Engineer",
      rows: [],
      strengths: [],
      partial: [],
      missing: [],
      coveragePercent: 75,
      priorities: [],
      roadmap: [],
    },
    missingData: [],
  } as unknown as T);
}

export function usePlacementHistoryQuery<T = unknown[]>() {
  // TODO: <Fetch placement history from GET /api/v1/placement/readiness/history>
  return useMockQuery<T>([...queryKeys.placement.all, "history"], [] as unknown as T);
}

export function usePlacementMutation<TData = unknown, TVariables = void>(
  _fn: (variables: TVariables) => ReturnType<typeof api.post<TData>>,
) {
  const toast = useToast();
  return useApiMutation<TData, TVariables>(async () => {
    // TODO: <Wire placement mutations to backend>
    toast.info("TODO: <Implement placement mutation>");
    return { data: undefined as unknown as TData };
  });
}
