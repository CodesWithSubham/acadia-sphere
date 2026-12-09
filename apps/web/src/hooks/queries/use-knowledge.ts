"use client";

import type { api } from "@/lib/api";
import { useToast } from "@acadia/ui";
import { queryKeys } from "@/lib/query-keys";
import { useApiMutation, useMockQuery } from "./base";

export function useKnowledgeTreeQuery<T>(subjectId: string | null | undefined) {
  // TODO: <Fetch knowledge tree from GET /api/v1/knowledge/subjects/${subjectId}/tree>
  return useMockQuery<T>(queryKeys.knowledge.map(subjectId ?? ""), { nodes: [] } as unknown as T);
}

export function useKnowledgeMutation<TData = unknown, TVariables = void>(
  _fn: (variables: TVariables) => ReturnType<typeof api.post<TData>>,
  _subjectId?: string,
) {
  const toast = useToast();
  return useApiMutation<TData, TVariables>(async () => {
    // TODO: <Wire knowledge map mutations to backend>
    toast.info("TODO: <Implement knowledge map mutation>");
    return { data: undefined as unknown as TData };
  });
}
