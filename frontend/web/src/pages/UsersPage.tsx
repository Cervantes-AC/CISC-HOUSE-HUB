import { useState } from "react";
import {
  KeyRound,
  PauseCircle,
  Play,
  RefreshCw,
  Search,
  ShieldCheck,
  UserPlus,
  XCircle,
} from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Banner } from "@/components/ui/Banner";
import { DataState } from "@/components/ui/DataState";
import { Dialog } from "@/components/ui/Dialog";
import { ExportButton } from "@/components/ui/ExportButton";
import { Field } from "@/components/ui/Field";
import { FilterBar } from "@/components/ui/FilterBar";
import { IconButton } from "@/components/ui/IconButton";
import { PageHeader } from "@/components/ui/PageHeader";
import { Pagination } from "@/components/ui/Pagination";
import { Switch } from "@/components/ui/Switch";
import { Table, TableShell, Td, Th, Tr } from "@/components/ui/Table";
import { useAuth } from "@/features/auth/AuthContext";
import { roleLabel } from "@/lib/roles";
import { formatDate, formatRelative } from "@/lib/format";
import { cn } from "@/lib/utils";
import {
  useApproveUser,
  useCreateUser,
  useHouseOptions,
  useLinkStudentRecord,
  useReactivateUser,
  useRejectUser,
  useSendPasswordReset,
  useSuspendUser,
  useUpdateUser,
  useUsers,
  type AccountStatus,
  type UserRow,
  type UserRole,
} from "@/features/users/api";

const ROLE_OPTIONS: UserRole[] = ["admin", "house_officer", "faculty", "student"];

const STATUS_OPTIONS: AccountStatus[] = [
  "pending",
  "active",
  "suspended",
  "deactivated",
  "invited",
];

const STATUS_LABELS: Record<AccountStatus, string> = {
  pending: "Pending",
  active: "Active",
  deactivated: "Deactivated",
  suspended: "Suspended",
  invited: "Invited",
};

const STATUS_CLASSES: Record<AccountStatus, string> = {
  pending: "border-warning-line bg-warning-wash text-warning",
  active: "border-primary/30 bg-primary/10 text-primary",
  deactivated: "border-border bg-surface-2 text-muted-foreground",
  suspended: "border-destructive/35 bg-destructive/10 text-destructive",
  invited: "border-border bg-surface-3/50 text-foreground",
};

function StatusBadge({ status }: { status: AccountStatus | null }) {
  if (!status) return <span className="text-xs text-muted-foreground">—</span>;

  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full border px-2 py-0.5 text-xs font-medium",
        STATUS_CLASSES[status],
      )}
    >
      {STATUS_LABELS[status]}
    </span>
  );
}

type DialogKind = "create" | "reject" | "suspend" | "link" | null;

export function UsersPage() {
  const { user: actor } = useAuth();
  const [page, setPage] = useState(1);
  const [perPage, setPerPage] = useState(25);
  const [search, setSearch] = useState("");
  const [role, setRole] = useState<UserRole | "">("");
  const [status, setStatus] = useState<AccountStatus | "">("");
  const [officerHouse, setOfficerHouse] = useState<number | "">("");
  const [activeOnly, setActiveOnly] = useState(false);
  const [selected, setSelected] = useState<UserRow | null>(null);
  const [dialog, setDialog] = useState<DialogKind>(null);
  const [banner, setBanner] = useState<{ tone: "ok" | "err"; text: string } | null>(null);

  // Shares the cache the account dialogs already populate.
  const houses = useHouseOptions();

  const listQuery = useUsers({
    page,
    perPage,
    search: search || undefined,
    role,
    account_status: status,
    officer_house_id: officerHouse,
    is_active: activeOnly ? true : undefined,
  });

  const hasFilters =
    Boolean(search) || Boolean(role) || Boolean(status) || officerHouse !== "" || activeOnly;

  function clearFilters() {
    setSearch("");
    setRole("");
    setStatus("");
    setOfficerHouse("");
    setActiveOnly(false);
    setPage(1);
  }

  const approve = useApproveUser();
  const reactivate = useReactivateUser();

  function report(ok: boolean, text: string) {
    setBanner({ tone: ok ? "ok" : "err", text });
  }

  function onApprove(target: UserRow) {
    approve.mutate(target.id, {
      onSuccess: () => report(true, `${target.full_name} has been activated.`),
      onError: (err) => report(false, err.message),
    });
  }

  function onReactivate(target: UserRow) {
    reactivate.mutate(target.id, {
      onSuccess: () => report(true, `${target.full_name} has been restored to active.`),
      onError: (err) => report(false, err.message),
    });
  }

  const isBusy = approve.isPending || reactivate.isPending;

  // Rows carry only the officer house id; the options query supplies the name.
  function houseName(id: number | null): string {
    if (id === null) return "—";
    return houses.data?.find((house) => house.id === id)?.name ?? `House #${id}`;
  }

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Administration"
        title="User accounts"
        description="Create and maintain staff, faculty and student accounts. Every action here is enforced again by the server — the UI only offers what your role may perform."
        actions={
          <>
            <IconButton
              label="Refresh accounts"
              icon={RefreshCw}
              busy={listQuery.isFetching}
              onClick={() => listQuery.refetch()}
            />
            <Button
              onClick={() => {
                setDialog("create");
              }}
            >
              <UserPlus className="h-4 w-4" aria-hidden="true" />
              Create account
            </Button>
          </>
        }
      />

      {banner && (
        <Banner tone={banner.tone} onDismiss={() => setBanner(null)}>
          {banner.text}
        </Banner>
      )}

      <FilterBar label="Filter accounts" onClear={clearFilters} clearDisabled={!hasFilters}>
        <div className="relative w-full sm:w-60">
          <Search
            className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
            aria-hidden="true"
          />
          <input
            type="search"
            aria-label="Search accounts by name or email"
            placeholder="Search by name or email…"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            className="control rounded-full pl-9 pr-3"
          />
        </div>

        <select
          aria-label="Filter by role"
          value={role}
          onChange={(e) => {
            setRole(e.target.value as UserRole | "");
            setPage(1);
          }}
          className="control h-9 w-auto pr-8"
        >
          <option value="">All roles</option>
          {ROLE_OPTIONS.map((r) => (
            <option key={r} value={r}>
              {roleLabel(r)}
            </option>
          ))}
        </select>

        <select
          aria-label="Filter by account status"
          value={status}
          onChange={(e) => {
            setStatus(e.target.value as AccountStatus | "");
            setPage(1);
          }}
          className="control h-9 w-auto pr-8"
        >
          <option value="">All statuses</option>
          {STATUS_OPTIONS.map((s) => (
            <option key={s} value={s}>
              {STATUS_LABELS[s]}
            </option>
          ))}
        </select>

        {/* Staff scope only — officers carry a single house, other roles never do. */}
        <select
          aria-label="Filter by officer house"
          value={officerHouse}
          onChange={(e) => {
            setOfficerHouse(e.target.value === "" ? "" : Number(e.target.value));
            setPage(1);
          }}
          className="control h-9 w-auto pr-8"
        >
          <option value="">Any house</option>
          {(houses.data ?? []).map((house) => (
            <option key={house.id} value={house.id}>
              {house.name}
            </option>
          ))}
        </select>

        <Switch
          checked={activeOnly}
          onChange={(checked) => {
            setActiveOnly(checked);
            setPage(1);
          }}
          label="Active only"
        />
      </FilterBar>

      <DataState
        query={listQuery}
        empty={(d) => d.data.length === 0}
        emptyHint="Adjust the filters, or create the first account."
        render={(result) => (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-ink-subtle">
                {result.meta.total} {result.meta.total === 1 ? "account" : "accounts"}
                {hasFilters && " matching"}
              </p>
              <ExportButton
                filename="user-accounts-page.csv"
                label="Export"
                rows={result.data}
                columns={[
                  { header: "Name", value: (row) => row.full_name },
                  { header: "Email", value: (row) => row.email },
                  { header: "Role", value: (row) => roleLabel(row.role) },
                  {
                    header: "Officer house",
                    value: (row) => houseName(row.officer_house_id),
                  },
                  {
                    header: "Account status",
                    value: (row) => (row.account_status ? STATUS_LABELS[row.account_status] : ""),
                  },
                  { header: "Active", value: (row) => (row.is_active ? "Yes" : "No") },
                  { header: "Last login", value: (row) => row.last_login_at },
                ]}
              />
            </div>

            <TableShell>
              <Table className="min-w-[880px]">
                <caption className="sr-only">
                  User accounts with name, email, role, house and status.
                </caption>
                <thead>
                  <tr>
                    <Th>Name</Th>
                    <Th>Email</Th>
                    <Th>Role</Th>
                    <Th>House</Th>
                    <Th>Status</Th>
                    <Th>Last login</Th>
                    <Th className="text-right">Actions</Th>
                  </tr>
                </thead>
                <tbody>
                  {result.data.map((row) => {
                    const isSelf = actor?.id === row.id;

                    return (
                      <Tr key={row.id}>
                        <Td className="font-medium">
                          {row.full_name}
                          {isSelf && (
                            <span className="ml-2 rounded-full bg-primary/10 px-1.5 py-0.5 text-[10px] font-medium text-primary">
                              You
                            </span>
                          )}
                        </Td>
                        <Td className="text-muted-foreground">{row.email}</Td>
                        <Td>{roleLabel(row.role)}</Td>
                        <Td className="text-muted-foreground">
                          {row.officer_house_id === null ? "—" : houseName(row.officer_house_id)}
                        </Td>
                        <Td>
                          <StatusBadge status={row.account_status} />
                        </Td>
                        <Td className="text-xs text-muted-foreground">
                          {row.last_login_at ? formatRelative(row.last_login_at) : "Never"}
                        </Td>
                        <Td className="text-right">
                          <div className="inline-flex items-center gap-1">
                            {row.account_status === "pending" && (
                              <Button
                                variant="secondary"
                                size="sm"
                                disabled={isBusy}
                                onClick={() => onApprove(row)}
                              >
                                <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                                Approve
                              </Button>
                            )}
                            {/* Suspension is reversible; reactivation is its only
                                way back, so both sit next to each other. */}
                            {!isSelf && row.account_status === "active" && (
                              <Button
                                variant="secondary"
                                size="sm"
                                disabled={isBusy}
                                onClick={() => {
                                  setSelected(row);
                                  setDialog("suspend");
                                }}
                              >
                                <PauseCircle className="h-3.5 w-3.5" aria-hidden="true" />
                                Suspend
                              </Button>
                            )}
                            {!isSelf &&
                              row.account_status !== "active" &&
                              row.account_status !== "pending" && (
                                <Button
                                  variant="secondary"
                                  size="sm"
                                  disabled={isBusy}
                                  onClick={() => onReactivate(row)}
                                >
                                  <Play className="h-3.5 w-3.5" aria-hidden="true" />
                                  Reactivate
                                </Button>
                              )}
                            <Button variant="ghost" size="sm" onClick={() => setSelected(row)}>
                              Manage
                            </Button>
                          </div>
                        </Td>
                      </Tr>
                    );
                  })}
                </tbody>
              </Table>
            </TableShell>

            <Pagination
              page={page}
              lastPage={result.meta.last_page}
              total={result.meta.total}
              perPage={perPage}
              onPerPageChange={(value) => {
                setPerPage(value);
                setPage(1);
              }}
              itemLabel="accounts"
              onPageChange={setPage}
            />
          </div>
        )}
      />

      {dialog === "create" && (
        <CreateAccountDialog onClose={() => setDialog(null)} onDone={report} />
      )}

      {selected && (
        <ManageAccountDialog
          target={selected}
          isSelf={actor?.id === selected.id}
          onClose={() => setSelected(null)}
          onReject={() => setDialog("reject")}
          onSuspend={() => setDialog("suspend")}
          onLink={() => setDialog("link")}
          onReport={report}
        />
      )}

      {dialog === "reject" && selected && (
        <RejectDialog target={selected} onClose={() => setDialog(null)} onDone={report} />
      )}

      {dialog === "suspend" && selected && (
        <SuspendDialog target={selected} onClose={() => setDialog(null)} onDone={report} />
      )}

      {dialog === "link" && selected && (
        <LinkStudentDialog target={selected} onClose={() => setDialog(null)} onDone={report} />
      )}
    </div>
  );
}

interface ReportFn {
  (ok: boolean, text: string): void;
}

function CreateAccountDialog({ onClose, onDone }: { onClose: () => void; onDone: ReportFn }) {
  const createUser = useCreateUser();
  const houses = useHouseOptions();
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [role, setRole] = useState<UserRole>("student");
  const [houseId, setHouseId] = useState<number | "">("");
  const [error, setError] = useState<string | null>(null);

  const needsHouse = role === "house_officer";

  function submit() {
    setError(null);
    if (!fullName.trim() || !email.trim()) {
      setError("Enter the full name and email.");
      return;
    }
    if (needsHouse && houseId === "") {
      setError("A house officer must be assigned to a house.");
      return;
    }

    createUser.mutate(
      {
        full_name: fullName.trim(),
        email: email.trim(),
        role,
        officer_house_id: needsHouse && houseId !== "" ? Number(houseId) : null,
      },
      {
        onSuccess: (created) => {
          onDone(
            true,
            `Account created for ${created.full_name}. Send a password reset link to activate it.`,
          );
          onClose();
        },
        onError: (err) => setError(err.message),
      },
    );
  }

  return (
    <Dialog
      open
      onClose={onClose}
      title="Create account"
      description="The account is created pending and without a password. Use a password-reset link to let the holder set one."
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button onClick={submit} disabled={createUser.isPending}>
            {createUser.isPending ? "Creating…" : "Create account"}
          </Button>
        </>
      }
    >
      <div className="space-y-3">
        <Field
          label="Full name"
          autoComplete="off"
          value={fullName}
          onChange={(e) => setFullName(e.target.value)}
        />
        <Field
          label="Email"
          type="email"
          autoComplete="off"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
        />
        <label className="block space-y-1.5">
          <span className="block text-sm font-medium">Role</span>
          <select
            value={role}
            onChange={(e) => setRole(e.target.value as UserRole)}
            className="control"
          >
            {ROLE_OPTIONS.map((r) => (
              <option key={r} value={r}>
                {roleLabel(r)}
              </option>
            ))}
          </select>
        </label>

        {needsHouse && (
          <label className="block space-y-1.5">
            <span className="block text-sm font-medium">Assigned house</span>
            <select
              value={houseId}
              onChange={(e) => setHouseId(e.target.value === "" ? "" : Number(e.target.value))}
              className="control"
            >
              <option value="">Select a house…</option>
              {houses.data?.map((h) => (
                <option key={h.id} value={h.id}>
                  {h.name}
                </option>
              ))}
            </select>
          </label>
        )}

        {error && (
          <p
            role="alert"
            className="rounded-lg border border-destructive/30 bg-destructive/5 px-3 py-2 text-sm text-destructive"
          >
            {error}
          </p>
        )}
      </div>
    </Dialog>
  );
}

function ManageAccountDialog({
  target,
  isSelf,
  onClose,
  onReject,
  onSuspend,
  onLink,
  onReport,
}: {
  target: UserRow;
  isSelf: boolean;
  onClose: () => void;
  onReject: () => void;
  onSuspend: () => void;
  onLink: () => void;
  onReport: ReportFn;
}) {
  const update = useUpdateUser();
  const approve = useApproveUser();
  const reactivate = useReactivateUser();
  const sendReset = useSendPasswordReset();
  const houses = useHouseOptions();
  const [role, setRole] = useState<UserRole>(target.role);
  const [houseId, setHouseId] = useState<number | "">(target.officer_house_id ?? "");

  const pending = target.account_status === "pending";
  const busy = update.isPending || approve.isPending || reactivate.isPending || sendReset.isPending;

  function saveRole() {
    if (role === "house_officer" && houseId === "") {
      onReport(false, "Choose a house for an officer before saving.");
      return;
    }

    update.mutate(
      {
        id: target.id,
        role,
        officer_house_id: role === "house_officer" && houseId !== "" ? Number(houseId) : null,
      },
      {
        onSuccess: () => onReport(true, "Role updated."),
        onError: (err) => onReport(false, err.message),
      },
    );
  }

  return (
    <Dialog
      open
      onClose={onClose}
      title={`Manage ${target.full_name}`}
      description={`${target.email} · joined ${formatDate(target.created_at)}`}
      footer={
        <Button variant="secondary" onClick={onClose}>
          Close
        </Button>
      }
    >
      <div className="space-y-5">
        <div className="flex items-center gap-2 text-sm">
          <span className="text-muted-foreground">Status:</span>
          <StatusBadge status={target.account_status} />
          {target.status_reason && (
            <span className="text-xs text-muted-foreground">({target.status_reason})</span>
          )}
        </div>

        {pending && (
          <Button
            onClick={() =>
              approve.mutate(target.id, {
                onSuccess: () => onReport(true, `${target.full_name} has been activated.`),
                onError: (err) => onReport(false, err.message),
              })
            }
            disabled={busy}
          >
            <ShieldCheck className="h-4 w-4" aria-hidden="true" />
            Approve account
          </Button>
        )}

        {!isSelf && (
          <div className="flex flex-wrap gap-2">
            <Button
              variant="secondary"
              disabled={busy}
              onClick={() =>
                update.mutate(
                  { id: target.id, is_active: !target.is_active },
                  {
                    onSuccess: () =>
                      onReport(
                        true,
                        target.is_active ? "Account deactivated." : "Account activated.",
                      ),
                    onError: (err) => onReport(false, err.message),
                  },
                )
              }
            >
              {target.is_active ? "Deactivate" : "Activate"}
            </Button>
            {/* Restore goes through the dedicated endpoint rather than the flag,
                so the status change and its actor are audited server-side. */}
            {!target.is_active && target.account_status !== "pending" && (
              <Button
                variant="secondary"
                disabled={busy}
                onClick={() =>
                  reactivate.mutate(target.id, {
                    onSuccess: () => onReport(true, "Account restored to active."),
                    onError: (err) => onReport(false, err.message),
                  })
                }
              >
                <Play className="h-4 w-4" aria-hidden="true" />
                Reactivate
              </Button>
            )}
            {target.account_status === "active" && (
              <Button variant="secondary" disabled={busy} onClick={onSuspend}>
                <PauseCircle className="h-4 w-4" aria-hidden="true" />
                Suspend
              </Button>
            )}
            <Button
              variant="secondary"
              disabled={busy}
              onClick={() =>
                sendReset.mutate(target.id, {
                  onSuccess: () => onReport(true, "Password reset link sent."),
                  onError: (err) => onReport(false, err.message),
                })
              }
            >
              <KeyRound className="h-4 w-4" aria-hidden="true" />
              Send password reset
            </Button>
            <Button variant="danger" disabled={busy} onClick={onReject}>
              <XCircle className="h-4 w-4" aria-hidden="true" />
              Reject / deactivate with reason
            </Button>
          </div>
        )}

        {isSelf && (
          <p className="rounded-lg border border-border bg-surface-2 px-3 py-2 text-xs text-muted-foreground">
            You cannot change your own role or activation state — this prevents locking yourself
            out.
          </p>
        )}

        {!isSelf && (
          <div className="space-y-3 border-t border-border pt-4">
            <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-ink-subtle">
              Change role
            </p>
            <label className="block space-y-1.5">
              <span className="block text-sm font-medium">Role</span>
              <select
                value={role}
                onChange={(e) => setRole(e.target.value as UserRole)}
                className="control"
              >
                {ROLE_OPTIONS.map((r) => (
                  <option key={r} value={r}>
                    {roleLabel(r)}
                  </option>
                ))}
              </select>
            </label>
            {role === "house_officer" && (
              <label className="block space-y-1.5">
                <span className="block text-sm font-medium">Assigned house</span>
                <select
                  value={houseId}
                  onChange={(e) => setHouseId(e.target.value === "" ? "" : Number(e.target.value))}
                  className="control"
                >
                  <option value="">Select a house…</option>
                  {houses.data?.map((h) => (
                    <option key={h.id} value={h.id}>
                      {h.name}
                    </option>
                  ))}
                </select>
              </label>
            )}
            <Button variant="secondary" disabled={busy} onClick={saveRole}>
              Save role
            </Button>
          </div>
        )}

        {target.role === "student" && !isSelf && (
          <div className="space-y-2 border-t border-border pt-4">
            <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-ink-subtle">
              Student record
            </p>
            <p className="text-xs text-muted-foreground">
              Link the students-table row for this member if one does not exist yet.
            </p>
            <Button variant="secondary" onClick={onLink}>
              Link student record
            </Button>
          </div>
        )}

        {update.isError && (
          <p role="alert" className="text-sm text-destructive">
            {update.error.message}
          </p>
        )}
      </div>
    </Dialog>
  );
}

function RejectDialog({
  target,
  onClose,
  onDone,
}: {
  target: UserRow;
  onClose: () => void;
  onDone: ReportFn;
}) {
  const reject = useRejectUser();
  const [reason, setReason] = useState("");
  const [error, setError] = useState<string | null>(null);

  function submit() {
    if (!reason.trim()) {
      setError("A reason is required to reject an account.");
      return;
    }
    reject.mutate(
      { id: target.id, reason: reason.trim() },
      {
        onSuccess: () => {
          onDone(true, `${target.full_name} has been rejected and their sessions revoked.`);
          onClose();
        },
        onError: (err) => setError(err.message),
      },
    );
  }

  return (
    <Dialog
      open
      onClose={onClose}
      title={`Reject ${target.full_name}`}
      description="This deactivates the account and terminates its live sessions. The record is never deleted."
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button variant="danger" onClick={submit} disabled={reject.isPending}>
            {reject.isPending ? "Rejecting…" : "Confirm reject"}
          </Button>
        </>
      }
    >
      <div className="space-y-3">
        <Field
          label="Reason"
          value={reason}
          onChange={(e) => setReason(e.target.value)}
          hint="Recorded in the audit trail and shown on the account."
        />
        {error && (
          <p role="alert" className="text-sm text-destructive">
            {error}
          </p>
        )}
      </div>
    </Dialog>
  );
}

function SuspendDialog({
  target,
  onClose,
  onDone,
}: {
  target: UserRow;
  onClose: () => void;
  onDone: ReportFn;
}) {
  const suspend = useSuspendUser();
  const [reason, setReason] = useState("");
  const [error, setError] = useState<string | null>(null);

  function submit() {
    if (!reason.trim()) {
      setError("A reason is required to suspend an account.");
      return;
    }
    suspend.mutate(
      { id: target.id, reason: reason.trim() },
      {
        onSuccess: () => {
          onDone(
            true,
            `${target.full_name} has been suspended; their sessions are ended. Reactivate to restore access.`,
          );
          onClose();
        },
        onError: (err) => setError(err.message),
      },
    );
  }

  return (
    <Dialog
      open
      onClose={onClose}
      title={`Suspend ${target.full_name}`}
      description="Access is withdrawn and live sessions end, but the account keeps its role and history and can be reactivated later. Nothing is deleted."
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button variant="danger" onClick={submit} disabled={suspend.isPending}>
            {suspend.isPending ? "Suspending…" : "Confirm suspend"}
          </Button>
        </>
      }
    >
      <div className="space-y-3">
        <Field
          label="Reason"
          value={reason}
          onChange={(e) => setReason(e.target.value)}
          hint="Recorded in the audit trail and shown on the account."
        />
        {error && (
          <p role="alert" className="text-sm text-destructive">
            {error}
          </p>
        )}
      </div>
    </Dialog>
  );
}

function LinkStudentDialog({
  target,
  onClose,
  onDone,
}: {
  target: UserRow;
  onClose: () => void;
  onDone: ReportFn;
}) {
  const link = useLinkStudentRecord();
  const [studentNumber, setStudentNumber] = useState("");
  const [course, setCourse] = useState("");
  const [yearLevel, setYearLevel] = useState("1");
  const [error, setError] = useState<string | null>(null);

  function submit() {
    if (!studentNumber.trim() || !course.trim()) {
      setError("Student number and course are required.");
      return;
    }
    if (!/^[1-6]$/.test(yearLevel)) {
      setError("Year level must be between 1 and 6.");
      return;
    }
    link.mutate(
      {
        id: target.id,
        student_number: studentNumber.trim(),
        course: course.trim(),
        year_level: Number(yearLevel),
      },
      {
        onSuccess: () => {
          onDone(true, "Student record linked.");
          onClose();
        },
        onError: (err) => setError(err.message),
      },
    );
  }

  return (
    <Dialog
      open
      onClose={onClose}
      title={`Link student record — ${target.full_name}`}
      description="Creates the students-table row tied to this account. Name fields default to the account holder."
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button onClick={submit} disabled={link.isPending}>
            {link.isPending ? "Linking…" : "Link record"}
          </Button>
        </>
      }
    >
      <div className="space-y-3">
        <Field
          label="Student number"
          autoComplete="off"
          value={studentNumber}
          onChange={(e) => setStudentNumber(e.target.value)}
        />
        <Field
          label="Course"
          autoComplete="off"
          placeholder="BS Computer Science"
          value={course}
          onChange={(e) => setCourse(e.target.value)}
        />
        <Field
          label="Year level"
          type="number"
          inputMode="numeric"
          min={1}
          max={6}
          value={yearLevel}
          onChange={(e) => setYearLevel(e.target.value)}
        />
        {error && (
          <p role="alert" className="text-sm text-destructive">
            {error}
          </p>
        )}
      </div>
    </Dialog>
  );
}
