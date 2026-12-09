"use client";

import { useToast } from "@acadia/ui";
import { useQueryClient } from "@tanstack/react-query";
import type { ApiResult } from "@/lib/api";
import { MOCK_NOTIFICATIONS } from "@/lib/mock-data";
import { queryKeys } from "@/lib/query-keys";
import { useApiMutation, useMockQuery, type QueryParams } from "./base";

export interface NotificationItem {
  id: string;
  title: string;
  body?: string;
  link?: string;
  read: boolean;
  createdAt: string;
}

export interface NotificationFeed {
  items: NotificationItem[];
  unreadCount: number;
}

const INITIAL_FEED: NotificationFeed = {
  items: MOCK_NOTIFICATIONS.map((n) => ({
    id: n.id,
    title: n.title,
    ...(n.body ? { body: n.body } : {}),
    ...(n.link ? { link: n.link } : {}),
    read: n.read,
    createdAt: n.createdAt,
  })),
  unreadCount: MOCK_NOTIFICATIONS.filter((n) => !n.read).length,
};

export function useNotificationsQuery(params?: QueryParams) {
  // TODO: <Fetch notifications from GET /api/v1/notifications>
  return useMockQuery<NotificationFeed>(queryKeys.notifications.list(params), INITIAL_FEED);
}

export function useMarkNotificationReadMutation() {
  const queryClient = useQueryClient();
  return useApiMutation<unknown, string>(async (id) => {
    // TODO: <Mark notification read via POST /api/v1/notifications/${id}/read>
    queryClient.setQueriesData<ApiResult<NotificationFeed>>(
      { queryKey: queryKeys.notifications.all },
      (old) => {
        if (!old) return old;
        const items = old.data.items.map((x) => (x.id === id ? { ...x, read: true } : x));
        return { ...old, data: { items, unreadCount: items.filter((x) => !x.read).length } };
      },
    );
    return { data: { id } };
  });
}

export function useMarkAllNotificationsReadMutation() {
  const queryClient = useQueryClient();
  const toast = useToast();
  return useApiMutation<unknown, void>(async () => {
    // TODO: <Mark all notifications read via POST /api/v1/notifications/read-all>
    queryClient.setQueriesData<ApiResult<NotificationFeed>>(
      { queryKey: queryKeys.notifications.all },
      (old) => {
        if (!old) return old;
        const items = old.data.items.map((x) => ({ ...x, read: true }));
        return { ...old, data: { items, unreadCount: 0 } };
      },
    );
    toast.info("TODO: <Persist mark all notifications read>");
    return { data: { ok: true } };
  });
}
