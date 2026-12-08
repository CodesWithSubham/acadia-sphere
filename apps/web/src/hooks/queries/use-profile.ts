"use client";

import { api } from "@/lib/api";
import { queryKeys } from "@/lib/query-keys";
import { useApiMutation, useApiQuery } from "./base";

export function usePublicConfigQuery() {
  return useApiQuery<{ googleSignIn: boolean }>(
    queryKeys.auth.publicConfig(),
    "/public-config",
    undefined,
    { staleTime: 5 * 60_000 },
  );
}

export function useUpdateProfileMutation() {
  return useApiMutation<unknown, Record<string, unknown>>(
    (body) => api.patch("/me", body),
  );
}
