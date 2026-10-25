import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Pin } from "lucide-react";
import { client } from "@/api/client";
import { DataState } from "@/components/ui/DataState";
import { HouseBadge } from "@/components/ui/HouseBadge";
import { PageHeader } from "@/components/ui/PageHeader";
import { formatDate, formatLongDate, formatRelative } from "@/lib/format";
import { cn } from "@/lib/utils";

interface Announcement {
  id: number;
  title: string;
  body: string;
  is_pinned: boolean;
  published_at: string | null;
  expires_at: string | null;
  house_id: number | null;
  // Backend AnnouncementResource eager-loads house/author as nested objects.
  house?: { id: number; name: string; color_hex: string } | null;
  author?: { id: number; full_name: string } | null;
}

interface ListResult {
  data: Announcement[];
  meta: { current_page: number; last_page: number; total: number };
}

/** Body is clipped at a readable excerpt length; the toggle expands in place. */
const EXCERPT_LENGTH = 240;

export function AnnouncementsPage() {
  const query = useQuery({
    queryKey: ["announcements"],
    queryFn: async () => {
      const { data } = await client.GET("/v1/announcements");
      return (data as unknown as ListResult) ?? { data: [], meta: { current_page: 1, last_page: 1, total: 0 } };
    },
  });

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Communication"
        title="Announcements"
        description="Notices published to the whole college or to a single house. Pinned notices stay at the top of the list."
      />

      <DataState
        query={query}
        empty={(d) => d.data.length === 0}
        emptyHint="New announcements will appear here as soon as they are published."
        render={(result) => (
          <div className="space-y-4">
            <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-ink-subtle">
              {result.meta.total} {result.meta.total === 1 ? "announcement" : "announcements"}
            </p>
            <ul className="space-y-3">
              {result.data.map((announcement) => (
                <li key={announcement.id}>
                  <AnnouncementCard announcement={announcement} />
                </li>
              ))}
            </ul>
          </div>
        )}
      />
    </div>
  );
}

function AnnouncementCard({ announcement }: { announcement: Announcement }) {
  const [expanded, setExpanded] = useState(false);
  const isLong = announcement.body.length > EXCERPT_LENGTH;
  const visibleBody =
    expanded || !isLong
      ? announcement.body
      : `${announcement.body.slice(0, EXCERPT_LENGTH).trimEnd()}…`;

  return (
    <article
      className={cn(
        "relative isolate overflow-hidden rounded-panel border bg-card p-5 shadow-elev-1 transition-shadow duration-300 ease-quint hover:shadow-elev-2",
        announcement.is_pinned ? "border-cisc-yellow/50" : "border-border/70",
      )}
    >
      {announcement.is_pinned && (
        <span aria-hidden="true" className="absolute inset-y-0 left-0 w-0.5 bg-cisc-yellow" />
      )}

      <div className="flex flex-wrap items-start justify-between gap-2">
        <h2 className="flex items-start gap-2 text-base font-semibold tracking-tight">
          {announcement.is_pinned && (
            <Pin className="mt-0.5 h-4 w-4 shrink-0 text-cisc-yellow" aria-hidden="true" />
          )}
          {announcement.title}
        </h2>
        {announcement.is_pinned && (
          <span className="rounded-full border border-cisc-yellow/50 bg-cisc-yellow/10 px-2 py-0.5 font-mono text-[10px] uppercase tracking-[0.16em] text-amber-800">
            Pinned
          </span>
        )}
      </div>

      <p className="mt-2 whitespace-pre-wrap text-sm leading-relaxed text-muted-foreground">
        {visibleBody}
      </p>
      {isLong && (
        <button
          type="button"
          onClick={() => setExpanded((value) => !value)}
          aria-expanded={expanded}
          className="mt-1 text-xs font-medium text-primary hover:underline"
        >
          {expanded ? "Show less" : "Show more"}
        </button>
      )}

      <footer className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1.5 border-t border-border pt-3 text-xs text-muted-foreground">
        {announcement.house?.name && (
          <HouseBadge name={announcement.house.name} colorHex={announcement.house.color_hex} />
        )}
        {announcement.author?.full_name && <span>by {announcement.author.full_name}</span>}
        {announcement.expires_at && <span>Expires {formatDate(announcement.expires_at)}</span>}
        {announcement.published_at && (
          <time
            dateTime={announcement.published_at}
            title={formatLongDate(announcement.published_at)}
            className="ml-auto"
          >
            {formatRelative(announcement.published_at)}
          </time>
        )}
      </footer>
    </article>
  );
}
