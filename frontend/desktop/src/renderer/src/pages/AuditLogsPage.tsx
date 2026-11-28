import { useEffect, useState, type FormEvent } from "react";
import type { DesktopAuditLog, DesktopAuditLogQuery } from "../../../shared/api";

interface AuditFilters {
  action: string;
  entityType: string;
  entityId: string;
  actorId: string;
  from: string;
  to: string;
}

const emptyFilters: AuditFilters = {
  action: "",
  entityType: "",
  entityId: "",
  actorId: "",
  from: "",
  to: "",
};

function message(error: unknown, fallback: string): string {
  return error instanceof Error && error.message ? error.message : fallback;
}

function jsonText(value: unknown): string {
  if (value === null) return "No values recorded";
  try {
    return JSON.stringify(value, null, 2) ?? String(value);
  } catch {
    return "Values could not be displayed.";
  }
}

export function AuditLogsPage() {
  const [logs, setLogs] = useState<DesktopAuditLog[]>([]);
  const [filters, setFilters] = useState<AuditFilters>(emptyFilters);
  const [applied, setApplied] = useState<AuditFilters>(emptyFilters);
  const [page, setPage] = useState(1);
  const [lastPage, setLastPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detail, setDetail] = useState<DesktopAuditLog | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(null);
    const query: DesktopAuditLogQuery = { page, per_page: 25 };
    if (applied.action.trim()) query.action = applied.action.trim();
    if (applied.entityType.trim()) query.entity_type = applied.entityType.trim();
    if (applied.entityId) query.entity_id = Number(applied.entityId);
    if (applied.actorId) query.actor_user_id = Number(applied.actorId);
    if (applied.from) query.from = `${applied.from}T00:00:00.000Z`;
    if (applied.to) query.to = `${applied.to}T23:59:59.999Z`;
    void window.desktop.listAuditLogs(query).then((result) => {
      if (!active) return;
      setLogs(result.data);
      setLastPage(result.meta.last_page);
      setTotal(result.meta.total);
      setLoading(false);
    }).catch((requestError: unknown) => {
      if (!active) return;
      setError(message(requestError, "Audit logs could not be loaded."));
      setLoading(false);
    });
    return () => { active = false; };
  }, [page, applied]);

  function applyFilters(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (filters.from && filters.to && filters.from > filters.to) {
      setError("The start date must be on or before the end date.");
      return;
    }
    if ((filters.entityId && (!Number.isSafeInteger(Number(filters.entityId)) || Number(filters.entityId) < 1)) ||
        (filters.actorId && (!Number.isSafeInteger(Number(filters.actorId)) || Number(filters.actorId) < 1))) {
      setError("Entity and actor IDs must be positive whole numbers.");
      return;
    }
    setError(null);
    setPage(1);
    setApplied({ ...filters });
  }

  async function showDetails(id: number) {
    setDetailLoading(true);
    setError(null);
    try {
      setDetail(await window.desktop.getAuditLog(id));
    } catch (requestError) {
      setError(message(requestError, "Audit-log details could not be loaded."));
    } finally {
      setDetailLoading(false);
    }
  }

  return (
    <section className="module-page" aria-labelledby="audit-title">
      <header className="module-heading">
        <div>
          <p className="eyebrow">ADMINISTRATION</p>
          <h1 id="audit-title">Audit logs</h1>
          <p className="module-description">Immutable record of administrative and account activity.</p>
        </div>
      </header>
      {error && <p className="module-error" role="alert">{error}</p>}

      <form className="audit-filters" onSubmit={applyFilters}>
        <label>Action<input maxLength={120} value={filters.action} onChange={(event) => setFilters({ ...filters, action: event.target.value })} placeholder="e.g. user.approved" /></label>
        <label>Entity type<input maxLength={120} value={filters.entityType} onChange={(event) => setFilters({ ...filters, entityType: event.target.value })} placeholder="e.g. user" /></label>
        <label>Entity ID<input type="number" min={1} step={1} value={filters.entityId} onChange={(event) => setFilters({ ...filters, entityId: event.target.value })} /></label>
        <label>Actor user ID<input type="number" min={1} step={1} value={filters.actorId} onChange={(event) => setFilters({ ...filters, actorId: event.target.value })} /></label>
        <label>From<input type="date" value={filters.from} onChange={(event) => setFilters({ ...filters, from: event.target.value })} /></label>
        <label>To<input type="date" value={filters.to} onChange={(event) => setFilters({ ...filters, to: event.target.value })} /></label>
        <button className="primary-button" type="submit" disabled={loading}>{loading ? "Loading…" : "Apply filters"}</button>
      </form>

      {loading && logs.length === 0 ? <p className="module-state" role="status">Loading audit logs…</p> : error && logs.length === 0 ? null : logs.length === 0 ? <p className="module-state">No audit entries match these filters.</p> : (
        <>
          <div className="student-table-wrap">
            <table className="student-table audit-table">
              <thead><tr><th>When</th><th>Action</th><th>Entity</th><th>Actor</th><th>Client</th><th>Details</th></tr></thead>
              <tbody>{logs.map((log) => <tr key={log.id}>
                <td>{log.created_at ? new Date(log.created_at).toLocaleString() : "—"}</td>
                <td><code>{log.action}</code></td>
                <td>{log.entity_type}{log.entity_id !== null ? ` #${log.entity_id}` : ""}</td>
                <td>{log.actor?.full_name ?? "System"}{log.actor_user_id !== null && <small className="audit-secondary">User #{log.actor_user_id}</small>}</td>
                <td>{log.client_platform ?? "—"}{log.ip_address && <small className="audit-secondary">{log.ip_address}</small>}</td>
                <td><button className="quiet-button" type="button" onClick={() => void showDetails(log.id)}>View details</button></td>
              </tr>)}</tbody>
            </table>
          </div>
          <div className="student-pagination"><span>{total} entries · Page {page} of {lastPage}</span><div><button className="quiet-button" type="button" disabled={loading || page <= 1} onClick={() => setPage((value) => value - 1)}>Previous</button><button className="quiet-button" type="button" disabled={loading || page >= lastPage} onClick={() => setPage((value) => value + 1)}>Next</button></div></div>
        </>
      )}

      {detailLoading && <div className="module-confirm" role="status">Loading audit details…</div>}
      {detail && <div className="audit-detail-backdrop">
        <section className="audit-detail" role="dialog" aria-modal="true" aria-labelledby="audit-detail-title">
          <header><div><p className="eyebrow">AUDIT ENTRY #{detail.id}</p><h2 id="audit-detail-title">{detail.action}</h2></div><button className="quiet-button" type="button" onClick={() => setDetail(null)}>Close</button></header>
          <dl className="audit-detail-meta">
            <div><dt>Entity</dt><dd>{detail.entity_type}{detail.entity_id !== null ? ` #${detail.entity_id}` : ""}</dd></div>
            <div><dt>Actor</dt><dd>{detail.actor?.full_name ?? "System"}{detail.actor_user_id !== null ? ` · User #${detail.actor_user_id}` : ""}</dd></div>
            <div><dt>Timestamp</dt><dd>{detail.created_at ? new Date(detail.created_at).toLocaleString() : "—"}</dd></div>
            <div><dt>Client</dt><dd>{detail.client_platform ?? "—"} · {detail.ip_address ?? "—"}</dd></div>
          </dl>
          <div className="audit-values">
            <section><h3>Previous values</h3><pre>{jsonText(detail.old_values)}</pre></section>
            <section><h3>New values</h3><pre>{jsonText(detail.new_values)}</pre></section>
          </div>
        </section>
      </div>}
    </section>
  );
}
