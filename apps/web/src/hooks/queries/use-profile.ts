"use client";

import { useToast } from "@acadia/ui";
import { queryKeys } from "@/lib/query-keys";
import { useApiMutation, useMockQuery } from "./base";

export function usePublicConfigQuery() {
  // TODO: <Fetch GET /api/v1/public-config from backend>
  return useMockQuery(queryKeys.auth.publicConfig(), { googleSignIn: false });
}

export function useUpdateProfileMutation() {
  const toast = useToast();
  return useApiMutation<unknown, Record<string, unknown>>(async (body) => {
    // TODO: <Persist profile changes via PATCH /api/v1/me>
    toast.info("TODO: <Implement save profile>");
    return { data: body };
  });
}
