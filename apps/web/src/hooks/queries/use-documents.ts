"use client";

import { useToast } from "@acadia/ui";
import { queryKeys } from "@/lib/query-keys";
import { useApiMutation, useMockQuery, type QueryParams } from "./base";

export function useDocumentsQuery<T extends { status: string }[]>(params: QueryParams) {
  // TODO: <Fetch documents from GET /api/v1/documents>
  return useMockQuery<T>(queryKeys.documents.list(params), [] as unknown as T);
}

export function useUploadDocumentMutation() {
  const toast = useToast();
  return useApiMutation<unknown, FormData>(async () => {
    // TODO: <Upload document via POST /api/v1/documents>
    toast.info("TODO: <Implement document upload>");
    return { data: null };
  });
}

export function useUpdateDocumentMutation() {
  const toast = useToast();
  return useApiMutation<unknown, { id: string; body: Record<string, unknown> }>(async () => {
    // TODO: <Update document via PATCH /api/v1/documents/:id>
    toast.info("TODO: <Implement document update>");
    return { data: null };
  });
}

export function useDeleteDocumentMutation() {
  const toast = useToast();
  return useApiMutation<unknown, string>(async () => {
    // TODO: <Delete document via DELETE /api/v1/documents/:id>
    toast.info("TODO: <Implement document delete>");
    return { data: null };
  });
}

export function useReindexDocumentMutation() {
  const toast = useToast();
  return useApiMutation<unknown, string>(async () => {
    // TODO: <Reindex document via POST /api/v1/documents/:id/reindex>
    toast.info("TODO: <Implement document reindex>");
    return { data: null };
  });
}
