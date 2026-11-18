import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import {
  Bell,
  CalendarClock,
  CalendarPlus,
  CheckCheck,
  Info,
  Megaphone,
  RefreshCw,
  Trophy,
  type LucideIcon,
} from "lucide-react";
import { client } from "@/api/client";
import { Banner } from "@/components/ui/Banner";
import { Button } from "@/components/ui/Button";
import { DataState } from "@/components/ui/DataState";
import { FilterBar } from "@/components/ui/FilterBar";
import { IconButton } from "@/components/ui/IconButton";
import { PageHeader } from "@/components/ui/PageHeader";
import { Pagination } from "@/components/ui/Pagination";
import { Segmented, type SegmentedOption } from "@/components/ui/Segmented";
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

/** Read-state filter values; `unread` becomes the API's `unread=true`. */
type ReadState = "all" | "unread";
const READ_OPTIONS: SegmentedOption<ReadState>[] = [
  { value: "all", label: "All" },
  { value: "unread", label: "Unread only" },
];

/** Type filter options; `""` means the API default (every type). */
const TYPE_OPTIONS = [
  { value: "", label: "All types" },
  { value: "announcement", label: "Announcements" },
  { value: "event_created", label: "New events" },
  { value: "event_reminder", label: "Event reminders" },
  { value: "points_awarded", label: "Points awarded" },
  { value: "system", label: "System" },
];

export function NotificationsPage() {
  const queryClient = useQueryClient();
  const [page, setPage] = useState(1);
  const [perPage, setPerPage] = useState(25);
  const [readFilter, setReadFilter] = useState<"all" | "unread">("all");
  const [typeFilter, setTypeFilter] = useState("");
  const [error, setError] = useState<string | null>(null);

  const unreadOnly = readFilter === "unread";

  const query = useQuery({
    queryKey: ["notifications", page, perPage, unreadOnly, typeFilter],
    queryFn: async () => {
      const params: Record<string, string | number> = { page, per_page: perPage };
      if (unreadOnly) params.unread = "true";
      if (typeFilter) params.type = typeFilter;
      const { data, error } = await client.GET("/v1/notifications", {
        params: { query: params as never },
      });
      // An expired session or a server fault must not look like an empty inbox.
      if (error) throw new Error(error.message ?? "Notifications could not be loaded.");

      return (
        (data as unknown as ListResult) ?? {
          data: [],
          meta: { current_page: 1, last_page: 1, total: 0 },
        }
      );
    },
  });

  // Prefix match: also refreshes the shell's unread summary query.
  const refreshInbox = () => queryClient.invalidateQueries({ queryKey: ["notifications"] });

  const markAllRead = useMutation({
    mutationFn: () => client.POST("/v1/notifications/mark-all-read", {}),
    onSuccess: () => {
      setError(null);
      refreshInbox();
    },
    onError: (err: Error) => setError(err.message),
  });

  const markRead = useMutation({
    mutationFn: (id: number) =>
      client.PATCH("/v1/notifications/{notification}", {
        params: { path: { notification: id } },
        body: { read: "true" as const },
      }),
    onSuccess: () => {
      setError(null);
      refreshInbox();
      // In the unread-only view the row vanishes; an emptied last page would
      // otherwise strand the user on a blank screen.
      if (unreadOnly && query.data?.data.length === 1 && page > 1) setPage(page - 1);
    },
    onError: (err: Error) => setError(err.message),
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
            <IconButton
              label="Refresh notifications"
              icon={RefreshCw}
              busy={query.isFetching}
              onClick={() => query.refetch()}
            />
            <span className="inline-flex items-center rounded-full border border-border bg-surface-2 px-3 py-1.5 text-xs font-medium text-muted-foreground">
              <span className="tabular font-medium text-foreground">{unreadCount}</span>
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

      {error && (
        <Banner tone="err" onDismiss={() => setError(null)}>
          {error}
        </Banner>
      )}

      <div className="space-y-3">
        <FilterBar
          label="Filter notifications"
          onClear={() => {
            setTypeFilter("");
            setReadFilter("all");
            setPage(1);
          }}
          clearDisabled={!typeFilter && readFilter === "all"}
        >
          <select
            aria-label="Filter by type"
            value={typeFilter}
            onChange={(e) => {
              setTypeFilter(e.target.value);
              setPage(1);
            }}
            className="control h-9 w-auto pr-8"
          >
            {TYPE_OPTIONS.map((option) => (
              <option key={option.value || "all"} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </FilterBar>

        <Segmented
          label="Filter notifications by read state"
          options={READ_OPTIONS}
          value={readFilter}
          onChange={(value) => {
            setReadFilter(value);
            setPage(1);
          }}
        />
      </div>

      <DataState
        query={query}
        empty={(d) => d.data.length === 0}
        emptyHint={
          typeFilter
            ? "No notifications of this type yet. Clear the filter to see the rest of your inbox."
            : unreadOnly
              ? "You have read everything in your inbox."
              : "You will be notified here about events, points and announcements."
        }
        onRetry={() => query.refetch()}
        render={(result) => (
          <div className="space-y-4">
            <ul className="space-y-2">
              {result.data.map((notification) => {
                const Icon = TYPE_ICONS[notification.type] ?? Bell;
                const unread = !notification.read_at;

                return (
                  <li key={notification.id}>
                    <article
                      className={cn(
                        "flex gap-3 rounded-panel border p-4 transition-colors sm:gap-4",
                        unread ? "border-primary/25 bg-primary/[0.05]" : "border-border bg-card",
                      )}
                    >
                      <span
                        aria-hidden="true"
                        className={cn(
                          "flex h-9 w-9 shrink-0 items-center justify-center rounded-full",
                          unread
                            ? "bg-primary/10 text-primary"
                            : "bg-surface-2 text-muted-foreground",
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
            <Pagination
              page={result.meta.current_page}
              lastPage={result.meta.last_page}
              total={result.meta.total}
              perPage={perPage}
              onPerPageChange={(value) => {
                setPerPage(value);
                setPage(1);
              }}
              itemLabel="notifications"
              onPageChange={setPage}
            />
          </div>
        )}
      />
    </div>
  );
}
