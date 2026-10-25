import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Search } from "lucide-react";
import { client } from "@/api/client";
import { DataState } from "@/components/ui/DataState";
import { PageHeader } from "@/components/ui/PageHeader";
import { Pagination } from "@/components/ui/Pagination";
import { Table, TableShell, Td, Th, Tr } from "@/components/ui/Table";
import { formatDate, formatLongDate, formatTime } from "@/lib/format";

interface AuditEntry {
  id: number;
  action: string;
  entity_type: string | null;
  entity_id: number | null;
  // Backend AuditLogResource eager-loads the actor as a nested user object.
  actor: { id: number; full_name: string; email: string; role: string } | null;
  actor_user_id: number | null;
  created_at: string;
}

interface ListResult {
  data: AuditEntry[];
  meta: { current_page: number; last_page: number; total: number };
}

export function AuditLogsPage() {
  const [entityType, setEntityType] = useState("");
  const [page, setPage] = useState(1);

  const query = useQuery({
    queryKey: ["audit-logs", entityType, page],
    queryFn: async () => {
      const params: Record<string, string | number> = { page, per_page: 25 };
      if (entityType) params.entity_type = entityType;
      // Controller reads raw query(); Scramble doesn't emit typed params for this route.
      const { data } = await client.GET("/v1/audit-logs", { params: { query: params as never } });
      return (data as unknown as ListResult) ?? { data: [], meta: { current_page: 1, last_page: 1, total: 0 } };
    },
  });

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Administration"
        title="Audit Log"
        description="Every state-changing action recorded by the API, with its actor, target record and Manila timestamp. Entries are append-only."
      />

      <div className="w-full max-w-sm space-y-1.5">
        <label htmlFor="audit-table-filter" className="block text-sm font-medium">
          Entity type
        </label>
        <div className="relative">
          <Search
            className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
            aria-hidden="true"
          />
          <input
            id="audit-table-filter"
            value={entityType}
            onChange={(e) => {
              setEntityType(e.target.value);
              setPage(1);
            }}
            placeholder="e.g. App\Models\Event"
            className="h-10 w-full rounded-lg border border-input bg-card pl-9 pr-3 text-sm placeholder:text-muted-foreground/70 focus-visible:border-ring"
          />
        </div>
        <p className="text-xs text-muted-foreground">
          Filter by the audited model class. Leave empty to see every entry.
        </p>
      </div>

      <DataState
        query={query}
        empty={(d) => d.data.length === 0}
        emptyHint={entityType ? "No entries match this entity type." : "Actions will be recorded here as they happen."}
        render={(result) => (
          <div className="space-y-4">
            <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-ink-subtle">
              {result.meta.total} {result.meta.total === 1 ? "entry" : "entries"}
            </p>

            <TableShell>
              <Table className="min-w-[760px]">
                <caption className="sr-only">
                  Audit trail with actor, action, entity and Manila timestamp.
                </caption>
                <thead>
                  <tr>
                    <Th>User</Th>
                    <Th>Action</Th>
                    <Th>Entity</Th>
                    <Th className="text-right">Record</Th>
                    <Th>When (PHT)</Th>
                  </tr>
                </thead>
                <tbody>
                  {result.data.map((entry) => (
                    <Tr key={entry.id}>
                      <Td className="font-medium">{entry.actor?.full_name ?? "—"}</Td>
                      <Td>
                        <span className="inline-flex rounded-full border border-border bg-surface-2 px-2 py-0.5 font-mono text-[11px]">
                          {entry.action}
                        </span>
                      </Td>
                      <Td className="max-w-[16rem] truncate text-muted-foreground" title={entry.entity_type ?? undefined}>
                        {entry.entity_type ?? "—"}
                      </Td>
                      <Td className="tabular text-right">{entry.entity_id ?? "—"}</Td>
                      <Td className="whitespace-nowrap text-xs">
                        <time dateTime={entry.created_at} title={formatLongDate(entry.created_at)}>
                          {formatDate(entry.created_at)} · {formatTime(entry.created_at)}
                        </time>
                      </Td>
                    </Tr>
                  ))}
                </tbody>
              </Table>
            </TableShell>

            <Pagination
              page={page}
              lastPage={result.meta.last_page}
              total={result.meta.total}
              itemLabel="entries"
              onPageChange={setPage}
            />
          </div>
        )}
      />
    </div>
  );
}
