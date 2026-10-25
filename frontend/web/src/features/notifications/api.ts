import { useQuery } from "@tanstack/react-query";
import { client } from "@/api/client";

/** NotificationResource (backend/app/Http/Resources/NotificationResource.php). */
export interface NotificationRow {
  id: number;
  title: string;
  body: string | null;
  is_read: boolean;
  read_at: string | null;
  created_at: string | null;
  scheduled_for: string | null;
}

export interface NotificationSummary {
  rows: NotificationRow[];
  /** `meta.unread_count` — maintained by the API for the inbox badge. */
  unread: number;
}

/**
 * First page of the signed-in user's inbox plus the unread count.
 *
 * Shared by the app shell (bell badge) and the dashboard so both read one cache
 * entry; invalidating `["notifications"]` refreshes every consumer.
 */
export function useNotificationSummary(perPage = 4) {
  return useQuery({
    queryKey: ["notifications", "summary", perPage],
    queryFn: async (): Promise<NotificationSummary> => {
      const { data } = await client.GET("/v1/notifications", {
        // Scramble doesn't emit pagination params for this route; cast to bypass.
        params: { query: { per_page: perPage } as never },
      });
      const body = data as
        | { data?: NotificationRow[]; meta?: { unread_count?: number } }
        | undefined;

      return { rows: body?.data ?? [], unread: body?.meta?.unread_count ?? 0 };
    },
  });
}
