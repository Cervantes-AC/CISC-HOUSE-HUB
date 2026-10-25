import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Archive, Megaphone, Pencil, Pin, Send } from "lucide-react";
import { client } from "@/api/client";
import { Button } from "@/components/ui/Button";
import { DataState } from "@/components/ui/DataState";
import { Dialog } from "@/components/ui/Dialog";
import { Field } from "@/components/ui/Field";
import { HouseBadge } from "@/components/ui/HouseBadge";
import { PageHeader } from "@/components/ui/PageHeader";
import { useAuth } from "@/features/auth/AuthContext";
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
  author_id?: number;
  house?: { id: number; name: string; color_hex: string } | null;
  author?: { id: number; full_name: string } | null;
}

interface ListResult {
  data: Announcement[];
  meta: { current_page: number; last_page: number; total: number };
}

interface HouseOption {
  id: number;
  name: string;
}

const EXCERPT_LENGTH = 240;

function errMessage(error: unknown, fallback: string): string {
  const payload = error as { message?: string; errors?: Record<string, string[]> } | undefined;
  const first = payload?.errors ? Object.values(payload.errors).flat()[0] : undefined;
  return first ?? payload?.message ?? fallback;
}

/** Announcement body text is a textarea, not a single-line Field; share the styles. */
function BodyArea({
  value,
  onChange,
  rows = 5,
}: {
  value: string;
  onChange: (v: string) => void;
  rows?: number;
}) {
  return (
    <div className="space-y-1.5">
      <label className="block text-sm font-medium text-foreground" htmlFor="announcement-body">
        Body
      </label>
      <textarea
        id="announcement-body"
        value={value}
        rows={rows}
        onChange={(e) => onChange(e.target.value)}
        className="w-full rounded-lg border border-input bg-background px-3 py-2 text-sm focus-visible:border-ring"
      />
    </div>
  );
}

export function AnnouncementsPage() {
  const { user } = useAuth();
  const isAdmin = user?.role === "admin";
  const isOfficer = user?.role === "house_officer";
  const canCreate = isAdmin || isOfficer;

  const queryClient = useQueryClient();
  const [status, setStatus] = useState("");
  const [editing, setEditing] = useState<Announcement | null>(null);
  const [creating, setCreating] = useState(false);
  const [banner, setBanner] = useState<{ tone: "ok" | "err"; text: string } | null>(null);

  const query = useQuery({
    queryKey: ["announcements", isAdmin ? status : "feed"],
    queryFn: async () => {
      const query_: Record<string, string> = {};
      if (isAdmin && status) query_.status = status;
      const { data } = await client.GET("/v1/announcements", { params: { query: query_ as never } });
      return (data as unknown as ListResult) ?? { data: [], meta: { current_page: 1, last_page: 1, total: 0 } };
    },
  });

  const transition = useMutation({
    mutationFn: async ({ id, action }: { id: number; action: "publish" | "archive" }) => {
      const { error } =
        action === "publish"
          ? await client.POST("/v1/announcements/{announcement}/publish", {
              params: { path: { announcement: id } },
            })
          : await client.POST("/v1/announcements/{announcement}/archive", {
              params: { path: { announcement: id } },
            });
      if (error) throw new Error(errMessage(error, `The announcement could not be ${action}ed.`));
    },
    onSuccess: (_d, vars) => {
      queryClient.invalidateQueries({ queryKey: ["announcements"] });
      setBanner({ tone: "ok", text: vars.action === "publish" ? "Announcement published." : "Announcement archived." });
    },
    onError: (err: Error) => setBanner({ tone: "err", text: err.message }),
  });

  function canManage(announcement: Announcement): boolean {
    return isAdmin || (isOfficer && announcement.author_id === user?.id);
  }

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Communication"
        title="Announcements"
        description="Notices published to the whole college or to a single house. Pinned notices stay at the top of the list."
        actions={
          canCreate && (
            <Button onClick={() => setCreating(true)}>
              <Megaphone className="h-4 w-4" aria-hidden="true" />
              New announcement
            </Button>
          )
        }
      />

      {banner && (
        <p
          role="status"
          className={cn(
            "rounded-lg border px-3 py-2 text-sm",
            banner.tone === "ok"
              ? "border-emerald-600/30 bg-emerald-600/5 text-emerald-800"
              : "border-destructive/30 bg-destructive/5 text-destructive",
          )}
        >
          {banner.text}
        </p>
      )}

      {isAdmin && (
        <div className="flex flex-wrap gap-2" role="group" aria-label="Filter announcements">
          {[
            { v: "", label: "Relevant" },
            { v: "draft", label: "Drafts" },
            { v: "active", label: "Active" },
            { v: "archived", label: "Archived" },
            { v: "all", label: "All" },
          ].map((opt) => (
            <button
              key={opt.v || "default"}
              type="button"
              onClick={() => setStatus(opt.v)}
              aria-pressed={status === opt.v}
              className={cn(
                "rounded-full border px-3 py-1.5 text-xs font-medium transition-colors",
                status === opt.v
                  ? "border-primary bg-primary text-primary-foreground"
                  : "border-border bg-card text-muted-foreground hover:bg-accent",
              )}
            >
              {opt.label}
            </button>
          ))}
        </div>
      )}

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
                  <AnnouncementCard
                    announcement={announcement}
                    canManage={canManage(announcement)}
                    busy={transition.isPending}
                    onEdit={() => setEditing(announcement)}
                    onPublish={() => transition.mutate({ id: announcement.id, action: "publish" })}
                    onArchive={() => transition.mutate({ id: announcement.id, action: "archive" })}
                  />
                </li>
              ))}
            </ul>
          </div>
        )}
      />

      {(creating || editing) && (
        <AnnouncementFormDialog
          announcement={editing}
          isAdmin={isAdmin}
          officerHouseId={isOfficer ? user?.officer_house_id ?? null : null}
          onClose={() => {
            setCreating(false);
            setEditing(null);
          }}
          onDone={(text) => {
            setBanner({ tone: "ok", text });
            setCreating(false);
            setEditing(null);
            queryClient.invalidateQueries({ queryKey: ["announcements"] });
          }}
          onError={(text) => setBanner({ tone: "err", text })}
        />
      )}
    </div>
  );
}

function AnnouncementCard({
  announcement,
  canManage,
  busy,
  onEdit,
  onPublish,
  onArchive,
}: {
  announcement: Announcement;
  canManage: boolean;
  busy: boolean;
  onEdit: () => void;
  onPublish: () => void;
  onArchive: () => void;
}) {
  const [expanded, setExpanded] = useState(false);
  const isLong = announcement.body.length > EXCERPT_LENGTH;
  const visibleBody =
    expanded || !isLong ? announcement.body : `${announcement.body.slice(0, EXCERPT_LENGTH).trimEnd()}…`;
  const isDraft = announcement.published_at === null;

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
          {announcement.is_pinned && <Pin className="mt-0.5 h-4 w-4 shrink-0 text-cisc-yellow" aria-hidden="true" />}
          {announcement.title}
          {isDraft && (
            <span className="rounded-full border border-border bg-muted px-2 py-0.5 font-mono text-[10px] uppercase tracking-[0.14em] text-muted-foreground">
              Draft
            </span>
          )}
        </h2>
      </div>

      <p className="mt-2 whitespace-pre-wrap text-sm leading-relaxed text-muted-foreground">{visibleBody}</p>
      {isLong && (
        <button
          type="button"
          onClick={() => setExpanded((v) => !v)}
          aria-expanded={expanded}
          className="mt-1 text-xs font-medium text-primary hover:underline"
        >
          {expanded ? "Show less" : "Show more"}
        </button>
      )}

      <footer className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1.5 border-t border-border pt-3 text-xs text-muted-foreground">
        {announcement.house?.name ? (
          <HouseBadge name={announcement.house.name} colorHex={announcement.house.color_hex} />
        ) : (
          <span className="rounded-full border border-border bg-surface-2 px-2 py-0.5">All houses</span>
        )}
        {announcement.author?.full_name && <span>by {announcement.author.full_name}</span>}
        {announcement.expires_at && <span>Expires {formatDate(announcement.expires_at)}</span>}
        {announcement.published_at && (
          <time dateTime={announcement.published_at} title={formatLongDate(announcement.published_at)}>
            {formatRelative(announcement.published_at)}
          </time>
        )}

        {canManage && (
          <div className="ml-auto flex flex-wrap items-center gap-1.5">
            <Button size="sm" variant="ghost" onClick={onEdit}>
              <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
              Edit
            </Button>
            {isDraft ? (
              <Button size="sm" variant="primary" disabled={busy} onClick={onPublish}>
                <Send className="h-3.5 w-3.5" aria-hidden="true" />
                Publish
              </Button>
            ) : (
              <Button size="sm" variant="secondary" disabled={busy} onClick={onArchive}>
                <Archive className="h-3.5 w-3.5" aria-hidden="true" />
                Archive
              </Button>
            )}
          </div>
        )}
      </footer>
    </article>
  );
}

function AnnouncementFormDialog({
  announcement,
  isAdmin,
  officerHouseId,
  onClose,
  onDone,
  onError,
}: {
  announcement: Announcement | null;
  isAdmin: boolean;
  officerHouseId: number | null;
  onClose: () => void;
  onDone: (text: string) => void;
  onError: (text: string) => void;
}) {
  const isEdit = announcement !== null;
  const queryClient = useQueryClient();

  const [title, setTitle] = useState(announcement?.title ?? "");
  const [body, setBody] = useState(announcement?.body ?? "");
  const [houseId, setHouseId] = useState<number | "">(
    announcement?.house_id ?? officerHouseId ?? (isAdmin ? "" : ""),
  );
  const [isPinned, setIsPinned] = useState(announcement?.is_pinned ?? false);
  const [expiresAt, setExpiresAt] = useState(toLocalDateInput(announcement?.expires_at ?? null));
  const [publishNow, setPublishNow] = useState(!isAdmin);
  const [error, setError] = useState<string | null>(null);

  const housesQuery = useQuery({
    queryKey: ["houses", "options"],
    enabled: isAdmin,
    queryFn: async () => {
      const { data } = await client.GET("/v1/houses", { params: { query: { per_page: 100 } as never } });
      return ((data as unknown as { data?: HouseOption[] })?.data) ?? [];
    },
  });

  const save = useMutation({
    mutationFn: async () => {
      const payload = {
        title: title.trim(),
        body: body.trim(),
        house_id: houseId === "" ? null : Number(houseId),
        is_pinned: isPinned,
        expires_at: expiresAt ? new Date(expiresAt).toISOString() : null,
      };

      let createdId = announcement?.id;

      if (isEdit) {
        const { error: apiError } = await client.PUT("/v1/announcements/{announcement}", {
          params: { path: { announcement: announcement.id } },
          body: payload,
        });
        if (apiError) throw new Error(errMessage(apiError, "The announcement could not be updated."));
      } else {
        const { data, error: apiError } = await client.POST("/v1/announcements", { body: payload });
        if (apiError) throw new Error(errMessage(apiError, "The announcement could not be created."));
        createdId = (data as unknown as { data?: Announcement })?.data?.id;
      }

      // A freshly created draft is invisible to a non-admin author's own feed, so
      // publish it in the same action when requested.
      if (!isEdit && publishNow && createdId != null) {
        const { error: pubError } = await client.POST("/v1/announcements/{announcement}/publish", {
          params: { path: { announcement: createdId } },
        });
        if (pubError) throw new Error(errMessage(pubError, "It was saved as a draft but could not be published."));
      }

      queryClient.invalidateQueries({ queryKey: ["notifications"] });
    },
    onSuccess: () =>
      onDone(isEdit ? "Announcement updated." : publishNow ? "Announcement published." : "Draft saved."),
    onError: (err: Error) => {
      setError(err.message);
      onError(err.message);
    },
  });

  function submit() {
    setError(null);
    if (!title.trim() || !body.trim()) return setError("Title and body are required.");
    save.mutate();
  }

  return (
    <Dialog
      open
      onClose={onClose}
      title={isEdit ? "Edit announcement" : "New announcement"}
      description={
        isAdmin
          ? "An all-house notice reaches every house; a house-pinned one reaches that house only."
          : "Officers publish to their own house."
      }
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button onClick={submit} disabled={save.isPending}>
            {save.isPending ? "Saving…" : isEdit ? "Save changes" : publishNow ? "Create & publish" : "Save draft"}
          </Button>
        </>
      }
    >
      <div className="space-y-3">
        <Field label="Title" value={title} onChange={(e) => setTitle(e.target.value)} />
        <BodyArea value={body} onChange={setBody} />

        {isAdmin ? (
          <label className="block space-y-1.5">
            <span className="block text-sm font-medium">Audience</span>
            <select
              value={houseId}
              onChange={(e) => setHouseId(e.target.value === "" ? "" : Number(e.target.value))}
              className="h-10 w-full rounded-lg border border-input bg-background px-3 text-sm"
            >
              <option value="">All houses</option>
              {housesQuery.data?.map((h) => (
                <option key={h.id} value={h.id}>
                  {h.name}
                </option>
              ))}
            </select>
          </label>
        ) : (
          <p className="text-xs text-muted-foreground">
            This announcement is pinned to your house.
          </p>
        )}

        <Field
          label="Expires (optional)"
          type="date"
          value={expiresAt}
          onChange={(e) => setExpiresAt(e.target.value)}
        />

        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" checked={isPinned} onChange={(e) => setIsPinned(e.target.checked)} />
          Pin to the top
        </label>

        {!isEdit && isAdmin && (
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={publishNow} onChange={(e) => setPublishNow(e.target.checked)} />
            Publish immediately
          </label>
        )}

        {error && (
          <p role="alert" className="rounded-lg border border-destructive/30 bg-destructive/5 px-3 py-2 text-sm text-destructive">
            {error}
          </p>
        )}
      </div>
    </Dialog>
  );
}

function toLocalDateInput(iso: string | null): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}
