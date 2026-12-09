"use client";

import type { PageMeta } from "@acadia/types";
import {
  useMutation,
  useQuery,
  useQueryClient,
  type QueryKey,
  type UseMutationOptions,
  type UseQueryOptions,
} from "@tanstack/react-query";
import { useCallback } from "react";
import { api, type ApiError, type ApiResult } from "@/lib/api";

export type QueryParams = Record<string, string | number | boolean | undefined | null>;

export interface ApiQueryState<T> {
  data: T | undefined;
  meta: PageMeta | undefined;
  error: ApiError | undefined;
  loading: boolean;
  refreshing: boolean;
  reload: () => void;
  set: (next: T) => void;
}

export function useApiQuery<T>(
  queryKey: QueryKey,
  path: string | null,
  params?: QueryParams,
  options?: Omit<UseQueryOptions<ApiResult<T>, ApiError>, "queryKey" | "queryFn" | "enabled"> & {
    enabled?: boolean;
  },
): ApiQueryState<T> {
  const queryClient = useQueryClient();
  const enabled = path !== null && (options?.enabled ?? true);

  const q = useQuery<ApiResult<T>, ApiError>({
    queryKey,
    queryFn: ({ signal }) => api.get<T>(path!, params, signal),
    enabled,
    ...options,
  });

  const reload = useCallback(() => {
    void q.refetch();
  }, [q]);

  const set = useCallback(
    (next: T) => {
      queryClient.setQueryData<ApiResult<T>>(queryKey, (old) => ({
        data: next,
        meta: old?.meta,
      }));
    },
    [queryClient, queryKey],
  );

  return {
    data: q.data?.data,
    meta: q.data?.meta,
    error: q.error ?? undefined,
    loading: enabled && q.isPending,
    refreshing: q.isFetching && !q.isPending,
    reload,
    set,
  };
}

/**
 * Frontend-only query hook matching the prototype's `ApiQueryState<T>` contract.
 * Uses TanStack Query with `initialData` so mock data renders immediately without a backend.
 */
export function useMockQuery<T>(queryKey: QueryKey, mockData: T): ApiQueryState<T> {
  const queryClient = useQueryClient();

  const q = useQuery<ApiResult<T>, ApiError>({
    queryKey,
    queryFn: async () => ({
      data: mockData,
      meta: { page: 1, pageSize: 20, total: Array.isArray(mockData) ? mockData.length : 1, totalPages: 1 },
    }),
    initialData: {
      data: mockData,
      meta: { page: 1, pageSize: 20, total: Array.isArray(mockData) ? mockData.length : 1, totalPages: 1 },
    },
    staleTime: Infinity,
  });

  const reload = useCallback(() => {
    void q.refetch();
  }, [q]);

  const set = useCallback(
    (next: T) => {
      queryClient.setQueryData<ApiResult<T>>(queryKey, (old) => ({
        data: next,
        meta: old?.meta,
      }));
    },
    [queryClient, queryKey],
  );

  return {
    data: q.data?.data,
    meta: q.data?.meta,
    error: q.error ?? undefined,
    loading: false,
    refreshing: q.isFetching && !q.isPending,
    reload,
    set,
  };
}

export function useApiMutation<TData, TVariables = void>(
  mutationFn: (variables: TVariables) => Promise<ApiResult<TData>>,
  opts?: {
    invalidate?: QueryKey[];
    onSuccess?: (data: ApiResult<TData>, variables: TVariables) => void | Promise<void>;
  } & Omit<UseMutationOptions<ApiResult<TData>, ApiError, TVariables>, "mutationFn" | "onSuccess">,
) {
  const queryClient = useQueryClient();
  const { invalidate, onSuccess, ...rest } = opts ?? {};

  const m = useMutation<ApiResult<TData>, ApiError, TVariables>({
    mutationFn,
    onSuccess: async (data, variables) => {
      if (invalidate?.length) {
        await Promise.all(invalidate.map((key) => queryClient.invalidateQueries({ queryKey: key })));
      }
      if (onSuccess) await onSuccess(data, variables);
    },
    ...rest,
  });

  return {
    ...m,
    run: async (variables: TVariables): Promise<ApiResult<TData> | undefined> => {
      try {
        return await m.mutateAsync(variables);
      } catch {
        return undefined;
      }
    },
    busy: m.isPending,
    error: m.error ?? undefined,
    clear: m.reset,
  };
}
