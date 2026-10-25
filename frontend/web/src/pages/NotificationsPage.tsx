import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import {
  Bell,
  CalendarClock,
  CalendarPlus,
  CheckCheck,
  Info,
  Megaphone,
  Trophy,
  type LucideIcon,
} from "lucide-react";
import { client } from "@/api/client";
import { Button } from "@/components/ui/Button";
import { DataState } from "@/components/ui/DataState";
import { PageHeader } from "@/components/ui/PageHeader";
import { formatLongDate, formatRelative } from "@/lib/format";
import { cn } from "@/lib/utils";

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

/** Mirrors NotificationType::label() in the backend enum. */
const TYPE_LABELS: Record<string, string> = {
  announcement: "Announcement",
  event_created: "New event",
  event_reminder: "Event reminder",
  points_awarded: "Points awarded",
  system: "System",
};

const TYPE_ICONS: Record<string, LucideIcon> = {
  announcement: Megaphone,
  event_created: CalendarPlus,
  event_reminder: CalendarClock,
  points_awarded: Trophy,
  system: Info,
};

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
    // Prefix match: also refreshes the shell's unread summary query.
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

  const unreadCount = query.data?.meta.unread_count ?? 0;

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Inbox"
        title="Notifications"
        description="System notices for events, points and announcements. Unread items are highlighted until you mark them read."
        actions={
          <>
            <span className="inline-flex items-center rounded-full border border-border bg-surface-2 px-3 py-1.5 text-xs font-medium text-muted-foreground">
              <span className="tabular font-semibold text-foreground">{unreadCount}</span>
              &nbsp;unread
            </span>
            <Button
              variant="secondary"
              onClick={() => markAllRead.mutate()}
              disabled={markAllRead.isPending || unreadCount === 0}
            >
              <CheckCheck className="h-4 w-4" aria-hidden="true" />
              {markAllRead.isPending ? "Marking…" : "Mark all read"}
            </Button>
          </>
        }
      />

      {(markAllRead.isError || markRead.isError) && (
        <p role="alert" className="text-sm text-destructive">
          {(markAllRead.error ?? markRead.error)?.message}
        </p>
      )}

      <DataState
        query={query}
        empty={(d) => d.data.length === 0}
        emptyHint="You will be notified here about events, points and announcements."
        render={(result) => (
          <ul className="space-y-2">
            {result.data.map((notification) => {
              const Icon = TYPE_ICONS[notification.type] ?? Bell;
              const unread = !notification.read_at;

              return (
                <li key={notification.id}>
                  <article
                    className={cn(
                      "flex gap-3 rounded-panel border p-4 transition-colors sm:gap-4",
                      unread
                        ? "border-primary/25 bg-primary/[0.04]"
                        : "border-border/70 bg-card",
                    )}
                  >
                    <span
                      aria-hidden="true"
                      className={cn(
                        "flex h-9 w-9 shrink-0 items-center justify-center rounded-full",
                        unread ? "bg-primary/10 text-primary" : "bg-surface-2 text-muted-foreground",
                      )}
                    >
                      <Icon className="h-4 w-4" />
                    </span>

                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="rounded-full border border-border bg-surface-2 px-2 py-0.5 font-mono text-[10px] uppercase tracking-[0.14em] text-ink-subtle">
                          {TYPE_LABELS[notification.type] ?? notification.type}
                        </span>
                        <h2 className={cn("text-sm", unread ? "font-semibold" : "font-medium")}>
                          {notification.title}
                        </h2>
                        {unread && <span className="sr-only">Unread</span>}
                      </div>

                      {notification.body && (
                        <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
                          {notification.body}
                        </p>
                      )}

                      <div className="mt-2 flex flex-wrap items-center gap-3 text-xs text-muted-foreground">
                        <time
                          dateTime={notification.created_at}
                          title={formatLongDate(notification.created_at)}
                        >
                          {formatRelative(notification.created_at)}
                        </time>
                        {unread && (
                          <button
                            type="button"
                            onClick={() => markRead.mutate(notification.id)}
                            disabled={markRead.isPending}
                            className="font-medium text-primary hover:underline disabled:opacity-60"
                          >
                            Mark read
                          </button>
                        )}
                      </div>
                    </div>

                    {unread && (
                      <span
                        aria-hidden="true"
                        className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-primary"
                      />
                    )}
                  </article>
                </li>
              );
            })}
          </ul>
        )}
      />
    </div>
  );
}
