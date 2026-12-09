"use client";

import { useToast } from "@acadia/ui";
import { queryKeys } from "@/lib/query-keys";
import { useApiMutation, useMockQuery, type QueryParams } from "./base";

export function useConversationsQuery<T = unknown[]>(params?: QueryParams) {
  // TODO: <Fetch copilot conversations from GET /api/v1/copilot/conversations>
  return useMockQuery<T>(queryKeys.copilot.conversations(params), [] as unknown as T);
}

export function useCopilotSuggestionsQuery<T = unknown[]>(subjectId?: string, _enabled = true) {
  // TODO: <Fetch copilot suggestions from GET /api/v1/copilot/suggestions>
  return useMockQuery<T>(queryKeys.copilot.suggestions(subjectId), [
    "Summarize key exam topics from Unit 1",
    "Explain the difference between BFS and DFS with complexity",
  ] as unknown as T);
}

export function useRenameConversationMutation() {
  const toast = useToast();
  return useApiMutation<unknown, { id: string; title: string }>(async () => {
    // TODO: <Rename conversation via PATCH /api/v1/copilot/conversations/:id>
    toast.info("TODO: <Implement rename conversation>");
    return { data: null };
  });
}

export function useDeleteConversationMutation() {
  const toast = useToast();
  return useApiMutation<unknown, string>(async () => {
    // TODO: <Delete conversation via DELETE /api/v1/copilot/conversations/:id>
    toast.info("TODO: <Implement delete conversation>");
    return { data: null };
  });
}
