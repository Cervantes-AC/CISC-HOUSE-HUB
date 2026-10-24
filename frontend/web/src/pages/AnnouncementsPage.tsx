import { useQuery } from "@tanstack/react-query";
import { client } from "@/api/client";
import { DataState } from "@/components/ui/DataState";
import { Pin } from "lucide-react";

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

export function AnnouncementsPage() {
  const query = useQuery({
    queryKey: ["announcements"],
    queryFn: async () => {
      const { data } = await client.GET("/v1/announcements");
      return (data as unknown as ListResult) ?? { data: [], meta: { current_page: 1, last_page: 1, total: 0 } };
    },
  });

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-semibold">Announcements</h1>
      <DataState
        query={query}
        empty={(d) => d.data.length === 0}
        render={(result) => (
          <div className="space-y-3">
            {result.data.map((a) => (
              <article key={a.id} className="rounded-lg border border-border bg-card p-4">
                <div className="flex items-start gap-2">
                  {a.is_pinned && <Pin className="mt-0.5 h-4 w-4 text-amber-500" />}
                  <h3 className="font-medium">{a.title}</h3>
                </div>
                <p className="mt-2 whitespace-pre-wrap text-sm text-muted-foreground">
                  {a.body.length > 200 ? `${a.body.slice(0, 200)}…` : a.body}
                </p>
                <div className="mt-2 flex items-center gap-3 text-xs text-muted-foreground">
                  {a.house?.name && <span className="rounded bg-muted px-1.5 py-0.5">{a.house.name}</span>}
                  {a.author?.full_name && <span>by {a.author.full_name}</span>}
                  {a.published_at && <span>{new Date(a.published_at).toLocaleDateString("en-PH", { timeZone: "Asia/Manila" })}</span>}
                </div>
              </article>
            ))}
          </div>
        )}
      />
    </div>
  );
}
