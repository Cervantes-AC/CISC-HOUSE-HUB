import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { client } from "@/api/client";
import { DataState } from "@/components/ui/DataState";

interface Notification {
  id: number;
  type: string;
  title: string;
  body: string | null;
  read_at: string | null;
  created_at: string;
}

interface ListResult {
  data: Notification[];
  meta: { current_page: number; last_page: number; total: number; unread_count?: number };
}

export function NotificationsPage() {
  const queryClient = useQueryClient();

  const query = useQuery({
    queryKey: ["notifications"],
    queryFn: async () => {
      const { data } = await client.GET("/v1/notifications");
      return (data as unknown as ListResult) ?? { data: [], meta: { current_page: 1, last_page: 1, total: 0 } };
    },
  });

  const markAllRead = useMutation({
    mutationFn: () => client.POST("/v1/notifications/mark-all-read", {}),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["notifications"] }),
  });

  const markRead = useMutation({
    mutationFn: (id: number) =>
      client.PATCH("/v1/notifications/{notification}", {
        params: { path: { notification: id } },
        body: { read: "true" as const },
      }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["notifications"] }),
  });

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-semibold">Notifications</h1>
        <button
          onClick={() => markAllRead.mutate()}
          disabled={markAllRead.isPending}
          className="rounded-md bg-primary px-3 py-1.5 text-sm text-primary-foreground disabled:opacity-50"
        >
          Mark all read
        </button>
      </div>

      {query.data && (query.data as ListResult).meta.unread_count != null && (
        <p className="text-sm text-muted-foreground">
          {(query.data as ListResult).meta.unread_count} unread
        </p>
      )}

      <DataState
        query={query}
        empty={(d) => d.data.length === 0}
        render={(result) => (
          <div className="space-y-2">
            {result.data.map((n) => (
              <div
                key={n.id}
                className={`rounded-lg border p-3 text-sm ${n.read_at ? "border-border bg-card" : "border-primary/30 bg-primary/5"}`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <span className="mr-2 rounded bg-muted px-1.5 py-0.5 text-xs">{n.type}</span>
                    <span className="font-medium">{n.title}</span>
                  </div>
                  {!n.read_at && (
                    <button
                      onClick={() => markRead.mutate(n.id)}
                      className="shrink-0 text-xs text-primary hover:underline"
                    >
                      Mark read
                    </button>
                  )}
                </div>
                {n.body && <p className="mt-1 text-xs text-muted-foreground">{n.body}</p>}
                <p className="mt-1 text-xs text-muted-foreground">
                  {new Date(n.created_at).toLocaleString("en-PH", { timeZone: "Asia/Manila" })}
                </p>
              </div>
            ))}
          </div>
        )}
      />
    </div>
  );
}
