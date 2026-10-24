import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { client } from "@/api/client";
import { DataState } from "@/components/ui/DataState";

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
    <div className="space-y-4">
      <h1 className="text-2xl font-semibold">Audit Log</h1>

      <div className="flex items-center gap-3">
        <label htmlFor="audit-table-filter" className="text-sm text-muted-foreground">Filter entity type:</label>
        <input
          id="audit-table-filter"
          className="h-9 rounded-md border border-input bg-background px-3 text-sm"
          value={entityType}
          onChange={(e) => { setEntityType(e.target.value); setPage(1); }}
          placeholder="e.g. App\\Models\\Event"
        />
      </div>

      <DataState
        query={query}
        empty={(d) => d.data.length === 0}
        render={(result) => (
          <div className="space-y-3">
            <p className="text-sm text-muted-foreground">{result.meta.total} entries</p>
            <div className="overflow-x-auto rounded-lg border border-border">
              <table className="w-full text-sm">
                <thead className="bg-muted/50 text-left">
                  <tr>
                    <th className="px-3 py-2 font-medium">User</th>
                    <th className="px-3 py-2 font-medium">Action</th>
                    <th className="px-3 py-2 font-medium">Entity</th>
                    <th className="px-3 py-2 font-medium">Record</th>
                    <th className="px-3 py-2 font-medium">When (PHT)</th>
                  </tr>
                </thead>
                <tbody>
                  {result.data.map((e) => (
                    <tr key={e.id} className="border-t border-border">
                      <td className="px-3 py-2">{e.actor?.full_name ?? "—"}</td>
                      <td className="px-3 py-2 font-mono text-xs">{e.action}</td>
                      <td className="px-3 py-2">{e.entity_type ?? "—"}</td>
                      <td className="px-3 py-2">{e.entity_id ?? "—"}</td>
                      <td className="px-3 py-2 text-xs">{new Date(e.created_at).toLocaleString("en-PH", { timeZone: "Asia/Manila" })}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {result.meta.last_page > 1 && (
              <div className="flex items-center gap-2 text-sm">
                <button disabled={page <= 1} onClick={() => setPage((p) => p - 1)} className="rounded border px-2 py-1 disabled:opacity-50">Prev</button>
                <span>Page {result.meta.current_page}/{result.meta.last_page}</span>
                <button disabled={page >= result.meta.last_page} onClick={() => setPage((p) => p + 1)} className="rounded border px-2 py-1 disabled:opacity-50">Next</button>
              </div>
            )}
          </div>
        )}
      />
    </div>
  );
}
