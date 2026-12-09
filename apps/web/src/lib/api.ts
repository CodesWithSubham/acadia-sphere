"use client";

import type { PageMeta } from "@acadia/types";
import { useCallback, useEffect, useRef, useState } from "react";

export class ApiError extends Error {
  constructor(
    public readonly status: number,
    public readonly code: string,
    message: string,
    public readonly details?: unknown,
    public readonly requestId?: string,
  ) {
    super(message);
    this.name = "ApiError";
  }
  /** Field-level problems from the API's validation errors, keyed by field path. */
  get fieldErrors(): Record<string, string> {
    const out: Record<string, string> = {};
    if (Array.isArray(this.details))
      for (const d of this.details as { field?: string; message?: string }[])
        if (d?.field && d.message && !(d.field in out))
          out[d.field] = d.message;
    return out;
  }
}

export interface ApiResult<T> {
  data: T;
  meta?: PageMeta | undefined;
}

type Query = Record<string, string | number | boolean | undefined | null>;

export function withQuery(path: string, query?: Query): string {
  if (!query) return path;
  const qs = new URLSearchParams();
  for (const [k, v] of Object.entries(query))
    if (v !== undefined && v !== null && v !== "") qs.set(k, String(v));
  const s = qs.toString();
  return s ? `${path}${path.includes("?") ? "&" : "?"}${s}` : path;
}

export const API_BASE_URL = (process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:4000").replace(/\/$/, "");
export const UNAUTHENTICATED_EVENT = "acadia:unauthenticated";

/** One entry point for every API call: JSON envelope in, typed result or `ApiError` out. */
export async function request<T>(
  method: string,
  path: string,
  opts: {
    body?: unknown;
    form?: FormData;
    query?: Query;
    signal?: AbortSignal;
  } = {},
): Promise<ApiResult<T>> {
  const url = withQuery(`${API_BASE_URL}/api/v1${path}`, opts.query);
  const init: RequestInit = {
    method,
    credentials: "include",
    headers: { accept: "application/json" },
  };
  if (opts.signal) init.signal = opts.signal;
  if (opts.form) init.body = opts.form;
  else if (opts.body !== undefined) {
    init.body = JSON.stringify(opts.body);
    (init.headers as Record<string, string>)["content-type"] =
      "application/json";
  }
  let res: Response;
  try {
    res = await fetch(url, init);
  } catch (err) {
    if ((err as Error).name === "AbortError") throw err;
    throw new ApiError(
      0,
      "NETWORK",
      "Can’t reach the server. Check your connection and try again.",
    );
  }
  let json: {
    ok?: boolean;
    data?: T;
    meta?: PageMeta;
    error?: { code?: string; message?: string; details?: unknown };
    requestId?: string;
  } | null = null;
  try {
    json = await res.json();
  } catch {
    /* non-JSON error body (e.g. a proxy page) */
  }
  if (!res.ok || !json?.ok) {
    if (res.status === 401 && typeof window !== "undefined")
      window.dispatchEvent(new Event(UNAUTHENTICATED_EVENT));
    const message =
      res.status === 429
        ? `Too many requests. Try again in ${res.headers.get("retry-after") ?? "a few"} seconds.`
        : (json?.error?.message ??
          (res.status >= 500
            ? "The server hit a problem. Try again in a moment."
            : "The request didn’t go through."));
    throw new ApiError(
      res.status,
      json?.error?.code ?? "ERROR",
      message,
      json?.error?.details,
      json?.requestId,
    );
  }
  return { data: json.data as T, meta: json.meta };
}

export const api = {
  get: <T>(path: string, query?: Query, signal?: AbortSignal) =>
    request<T>("GET", path, {
      ...(query ? { query } : {}),
      ...(signal ? { signal } : {}),
    }),
  post: <T>(path: string, body?: unknown) =>
    request<T>("POST", path, { body: body ?? {} }),
  put: <T>(path: string, body?: unknown) =>
    request<T>("PUT", path, { body: body ?? {} }),
  patch: <T>(path: string, body?: unknown) =>
    request<T>("PATCH", path, { body: body ?? {} }),
  del: <T>(path: string, body?: unknown) =>
    request<T>("DELETE", path, body === undefined ? {} : { body }),
  upload: <T>(path: string, form: FormData) =>
    request<T>("POST", path, { form }),
};

// hooks
export interface Loaded<T> {
  data: T | undefined;
  meta: PageMeta | undefined;
  error: ApiError | undefined;
  /** True only for the first load; a refresh keeps showing the previous data. */
  loading: boolean;
  refreshing: boolean;
  reload: () => void;
  /** Replace the cached value after a mutation without refetching. */
  set: (next: T) => void;
}

/**
 * Fetches `path` (null = do nothing) and refetches when the path or query changes. Stale responses are aborted,
 * and `pollMs` refreshes while something is still being processed in the background (documents, AI jobs).
 */
export function useApi<T>(
  path: string | null,
  query?: Query,
  opts: { pollMs?: number | ((data: T | undefined) => number | false) } = {},
): Loaded<T> {
  const key = path === null ? null : withQuery(path, query);
  const [state, setState] = useState<{
    key: string | null;
    data?: T;
    meta?: PageMeta;
    error?: ApiError;
  }>({ key: null });
  const [tick, setTick] = useState(0);
  const [refreshing, setRefreshing] = useState(false);
  const dataRef = useRef<T | undefined>(undefined);
  const pollRef = useRef(opts.pollMs);
  useEffect(() => {
    pollRef.current = opts.pollMs;
  });

  useEffect(() => {
    if (key === null) return;
    const ctrl = new AbortController();
    let timer: ReturnType<typeof setTimeout> | undefined;
    Promise.resolve().then(() => {
      if (!ctrl.signal.aborted) setRefreshing(true);
    });
    request<T>("GET", key, { signal: ctrl.signal })
      .then((r) => {
        dataRef.current = r.data;
        setState({ key, data: r.data, meta: r.meta });
        const p = pollRef.current;
        const wait = typeof p === "function" ? p(r.data) : p;
        if (wait) timer = setTimeout(() => setTick((t) => t + 1), wait);
      })
      .catch((err: unknown) => {
        if ((err as Error).name === "AbortError") return;
        setState({
          key,
          error:
            err instanceof ApiError
              ? err
              : new ApiError(0, "ERROR", "Something went wrong."),
        });
      })
      .finally(() => {
        if (!ctrl.signal.aborted) setRefreshing(false);
      });
    return () => {
      ctrl.abort();
      if (timer) clearTimeout(timer);
    };
  }, [key, tick]);

  const current = state.key === key;
  return {
    data: current ? state.data : undefined,
    meta: current ? state.meta : undefined,
    error: current ? state.error : undefined,
    loading: key !== null && !current,
    refreshing,
    reload: useCallback(() => setTick((t) => t + 1), []),
    set: useCallback(
      (next: T) => setState((s) => ({ ...s, key: s.key, data: next })),
      [],
    ),
  };
}

/** Runs one action at a time and tracks its state, so buttons can show progress and forms can show the error. */
export function useAction<A extends unknown[], R>(
  fn: (...args: A) => Promise<R>,
) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<ApiError | undefined>();
  const run = useCallback(
    async (...args: A): Promise<R | undefined> => {
      setBusy(true);
      setError(undefined);
      try {
        return await fn(...args);
      } catch (err) {
        setError(
          err instanceof ApiError
            ? err
            : new ApiError(
                0,
                "ERROR",
                (err as Error).message || "Something went wrong.",
              ),
        );
        return undefined;
      } finally {
        setBusy(false);
      }
    },
    [fn],
  );
  return { run, busy, error, clear: () => setError(undefined) };
}
