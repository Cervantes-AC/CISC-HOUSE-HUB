# Phase 1 Audit — RBAC and User Management

**Status:** Proposal for approval. **No schema changes and no production migrations were made in this phase.**
**Date:** 2026-10-25
**Scope:** repository + live database audit, role compatibility proposal, permission matrix, account lifecycle proposal, house-scope proposal, migration risk assessment.
**Companion file:** [`rbac-decision-register.md`](./rbac-decision-register.md) — the list of business decisions that must be approved before Phase 2 begins.

Verification method: source inspection of migrations, models, form requests, controllers,
resources, policies, gates, routes, bootstrap/middleware, seeders, factories and tests; plus a
read-only catalog query against the live database (`backend/.dev/audit_schema.php`, SELECT-only,
credentials never printed). Test suite run read-only against the disposable `cisc_house_hub_test`
database.

---

## 0. Executive summary

| Item | Finding |
|---|---|
| System health | **Green.** `php artisan test` → **175 passed (705 assertions)**, 29s. Baseline recorded before any change. |
| Roles | Native PG enum `user_role` with exactly `admin`, `house_officer`, `faculty`, `student`. Verified present in the live DB, same order. |
| User management API | **Partially exists already** (correcting the initial audit): `GET /api/v1/users`, `GET /api/v1/users/{user}`, `PATCH /api/v1/users/{user}` with admin-only policies, self-lockout guard and audit logging. **Missing:** account creation, dedicated status/role endpoints, approval queue, invitation. |
| User management UI | **Does not exist.** No Users page, no route, no nav item, no feature API module. Types exist in the generated OpenAPI schema and `lib/api-types.ts` but are unused. |
| Account lifecycle | Single `users.is_active` boolean only. Registration already uses it as an approval flag (`student` + `is_active=false`). No pending/suspended/archived concept. |
| House scope | Students: `house_assignments` (history, one open row per student). Staff: `users.officer_house_id` (scalar, current, single house). Two deliberately different mechanisms. |
| RLS | **Row Level Security is OFF on every table; zero policies exist.** Verified live, and confirmed as a deliberate decision in the (uncommitted) working-tree `backend/.env.example` note: "RLS stays OFF for these tables because Laravel is the sole client and enforces all authorization itself". Nothing to preserve or modify at the RLS layer — but that note also says RLS **must** be configured first if the Data API or direct browser access is ever enabled. |
| Live DB size | 2 users (1 active admin, 1 pending student), 3 houses, 1 student, 2 house assignments, 3 audit logs. Data volume is tiny → migration risk is about *correctness*, not scale. |
| Environment discrepancy | Project history records a decision to run on Supabase via the **session pooler** with an env-only Laravel cutover, but the active `.env` connects to **local PostgreSQL 17.11 at 127.0.0.1 / `cisc_house_hub`**. `.env.supabase` has an **empty `DB_HOST`**, and the uncommitted `config/database.php` adds a `supabase` connection that reads different variable names — the cutover was prepared, not completed (or was reverted). Must be resolved before any migration is treated as a production change (D-01, §6.1). |

**Highest-value gaps found (all fixable backward-compatibly):**

1. No admin-created accounts and no invitation path (`POST /users` absent).
2. Deactivating a user does **not** terminate their already-open session (finding A-2).
3. `failed_logins` is written but never incremented or enforced — account lockout is inert (A-4).
4. A self-registered student never gets a `students` row, so it cannot be assigned to a house (A-7).
5. No "last administrator" guard — only *self*-demotion and *self*-deactivation are blocked, so nothing prevents an admin from leaving the system with zero active administrators (A-3).

---

## 1. Current database schema and role constraints

### 1.1 Connection and catalog facts (read-only, live)

```
Server:   PostgreSQL 17.11, 127.0.0.1:5432, database cisc_house_hub, role cisc_app
migrations rows: 15 (all committed migrations applied)
RLS:      relrowsecurity = off, relforcerowsecurity = off on all 23 public tables
RLS policies: 0
Views:    house_rankings
```

Passwords, tokens and privileged keys were not read or printed by any audit step. The audit
helper redacts any `*PASSWORD*|*SECRET*|*TOKEN*|*KEY*` env value and only reports its length.

### 1.2 `user_role` enum (live, in sort order)

```
admin | house_officer | faculty | student
```

Created by `database/migrations/2026_10_25_000100_create_schema_types.php` inside a
`DO $$ ... EXCEPTION WHEN duplicate_object THEN NULL` block, i.e. it **survives
`migrate:fresh`** (which drops tables but leaves custom types). `down()` does
`DROP TYPE ... CASCADE` — dangerous by design and a reason never to run a full rollback in
production (see §7).

### 1.3 `users` table (live column list)

| Column | Type (live) | Null | Default | Notes |
|---|---|---|---|---|
| `id` | `bigint` GENERATED ALWAYS AS IDENTITY | no | — | PK |
| `email` | `varchar(255)` | no | — | unique index on `lower(email)` |
| `password_hash` | `varchar(255)` | no | — | not named `password`; model overrides it |
| `full_name` | `varchar(150)` | no | — | |
| `role` | `user_role` (enum) | no | — | no DB default: always explicit |
| `officer_house_id` | `smallint` → `houses.id` | yes | null | staff house scope |
| `is_active` | `boolean` | no | `true` | the **only** lifecycle field |
| `failed_logins` | `smallint` | no | `0` | inert, see A-4 |
| `last_login_at` | `timestamptz` | yes | null | |
| `created_at` / `updated_at` | `timestamptz` | no | `now()` | |

Constraints and indexes (live):

- `users_email_format CHECK (email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$')`
- `users_officer_has_house CHECK (role <> 'house_officer' OR officer_house_id IS NOT NULL)`
- `users_pkey (id)`, `users_email_lower_uq (lower(email))`
- trigger `users_updated_at` → `set_updated_at()`
- **No index on `role` or `is_active`** — the directory's role/status filters are sequential scans (fine at 2 rows, worth adding with the user-directory work).

### 1.4 Adjacent schema facts that constrain any RBAC change

- `students.user_id BIGINT NULL UNIQUE REFERENCES users(id) ON DELETE SET NULL`;
  `students.is_active` + `deactivated_at` with
  `students_deactivation_consistent CHECK (is_active OR deactivated_at IS NOT NULL)` — the
  project already has a precedent for a two-field deactivation model on another table.
- `house_assignments`: `student_id` (RESTRICT), `house_id`, `assigned_by` (RESTRICT),
  `assigned_at`, `ended_at`, `reason`; unique partial index
  `house_assignments_one_active_uq (student_id) WHERE ended_at IS NULL`;
  partial index `house_assignments_house_active_idx (house_id) WHERE ended_at IS NULL`.
- `audit_logs`: append-only — trigger `audit_logs_no_update_delete` raises
  `'audit_logs is append-only'` on UPDATE/DELETE. FK `actor_user_id` is RESTRICT.
- `refresh_tokens` table exists ("future token clients") but is **unused by any code**.
- `personal_access_tokens` exists (Sanctum tokens) with **0 rows** — the SPA uses cookies.

---

## 2. Existing authentication and account workflows

| Concern | Current implementation | Evidence |
|---|---|---|
| Auth provider | Laravel Sanctum **SPA/cookie** flow (`$middleware->statefulApi()`), `web` session guard, eloquent user provider | `bootstrap/app.php`, `config/auth.php` |
| Password column | `getAuthPasswordName() → 'password_hash'`, `hashed` cast | `app/Models/User.php` |
| Login | `User::whereRaw('lower(email)=?')` → `Auth::validate()` → **`is_active` must be true** → `Auth::login()` + `session()->regenerate()`; resets `failed_logins`, stamps `last_login_at`. Uniform 401 for unknown/wrong-pw/inactive. | `AuthController::login` |
| Self-registration | Public `POST /auth/register`. **Forced** `role = student`, `is_active = false`. Client-supplied role/flags ignored by design. Returns "an administrator must activate your account". | `AuthController::register`, `RegisterRequest` |
| Approval | There is **no approval endpoint**; approval == admin `PATCH /users/{id} {is_active:true}` (tested). | `RegistrationTest::test_admin_can_activate_a_pending_account` |
| Password reset | Laravel `Password` broker over `password_reset_tokens`; reset URL points at the SPA (`app.frontend_url`/reset-password). Generic answer for unknown emails. | `AuthController::forgotPassword/resetPassword`, `AppServiceProvider::boot` |
| Logout | `Auth::guard('web')->logout()` + session invalidate + token regenerate. | `AuthController::logout` |
| Rate limiting | `login` 5/min per email+IP, `register` 5/min per IP, `password-reset` 5/min per email+IP, `check-in` 10/min per user+IP. | `AppServiceProvider`, `routes/api.php` |
| Timezone safety | `ConnectionEstablished` listener pins every PG session to UTC. | `AppServiceProvider::boot` |
| Frontend session | `AuthProvider` restores `GET /v1/auth/me` on mount; no token in JS; `queryClient.clear()` + `resetCsrf()` on login/logout. | `frontend/web/src/features/auth/AuthProvider.tsx` |

**Nothing in the repository implements invitations, account creation by staff, or an
approval queue screen.** `docs/backend docu/backend.md` §4.7 states the requirement only as
"Authenticate users and manage accounts. Assign/revoke roles and deactivate accounts."

---

## 3. Existing role checks and where they live

Authorization is implemented in **four places only** — a single, consistent pattern:

1. **Model helpers** — `User::isAdmin/isHouseOfficer/isFaculty/isStudent`.
2. **Policies** (12 classes) — the primary boundary, invoked via `$this->authorize()` or
   `FormRequest::authorize()`; no `Gate::before` super-admin shortcut exists.
3. **One Gate** — `viewReports` (`admin | house_officer | faculty`) in `AppServiceProvider`.
4. **Controllers/services** — self-lockout guard in `UserController::update`; role-based
   notification fan-out in `NotificationService`.

There is **no role middleware** (no `role:`/`permission:` alias) and no second authorization
framework. `bootstrap/app.php` only configures `statefulApi()`.

Frontend role logic is presentational only: `ProtectedRoute allowedRoles`, role-filtered nav
registry in `AppLayout`, `lib/roles.ts` helpers (`canViewReports`, `canViewStudents`,
`isAdministrator`). Every one of these mirrors a server-side rule and is documented as UX-only.

---

## 4. Current house-scoping rules

| Area | Rule (server-side) | Source |
|---|---|---|
| Students | `viewAny`: admin/officer/faculty. `view`: admin+faculty all; **officer only students whose *open* assignment is their own house**; student only their own linked profile. All writes admin-only. | `StudentPolicy` |
| Assignments/transfers | read: staff scoped, own history for student; `assign`: **admin only** (a documented open decision in the policy comment). | `HouseAssignmentPolicy` |
| Announcements | officer may create/edit/publish/archive **only their own house's** announcements; faculty read any house; students own-house or general. | `AnnouncementPolicy` |
| Points | rules admin-only; award grant/void: admin, or officer whose `officer_house_id` matches the award house. | `PointAwardPolicy`, `PointRulePolicy` |
| Events | create: admin/officer; update: admin or the officer-creator; delete: admin; QR display: admin, or officer/faculty tied to a participating house. | `EventPolicy` |
| Attendance | manual record: admin or any officer (see A-6); QR check-in: students only; correction: admin (then officer rules). | `AttendancePolicy` |
| Reports | `viewReports` gate; officers scoped to own house inside controllers. | `Gate::define('viewReports')`, `ReportController` |
| Audit logs | admin only, read-only. | `AuditLogPolicy` |
| User directory | `viewAny` admin; `view` admin **or any officer** (unscoped, see A-5); `update` admin. | `UserPolicy` |

Scoping mechanism: **one scalar per staff user** (`officer_house_id`). A staff member can never
belong to two houses; there is no join table for staff scope.

---

## 5. Existing user-management endpoints and UI

### Backend — already implemented

| Route | Method | Authorization | Behavior |
|---|---|---|---|
| `/api/v1/users` | GET | `viewAny` (admin) | paginated (`per_page` capped 100), `search` ilike on name/email, `role`, `is_active` filters |
| `/api/v1/users/{user}` | GET | `view` (admin/officer) | `UserResource` |
| `/api/v1/users/{user}` | PATCH | `UpdateUserRequest` → `update` (admin) | `role`, `is_active`, `officer_house_id`; officer-requires-house cross-field rule (422); self-role-change and self-deactivation → 409; non-officers get `officer_house_id` nulled; whole write + `user.update` audit log in one transaction |

`UserResource` exposes `id, full_name, email, role, officer_house_id, is_active, last_login_at,
created_at` — no hash, no `failed_logins`. Good.

### Backend — absent (to be added in Phase 2, pending approval)

`POST /api/v1/users` (create), dedicated status endpoints (activate/deactivate/suspend/
reactivate), dedicated role-change endpoint, registration-approval queue read, invitation /
admin-initiated password reset, per-user account history read, soft-delete/restore of accounts.

### Frontend — absent

No `UsersPage`, no `/users` route in `AppRoutes.tsx`, no nav entry in `AppLayout`, no
`features/users/api.ts`. Only type definitions exist: `UserAccount` in `lib/api-types.ts` and
`/v1/users` operations in the generated `src/api/schema.d.ts`. **No page, no hook, no test
calls the user endpoints today.**

### Test coverage that already exists

`UsersAccessTest` (4 tests: admin list, all three non-admin roles forbidden, guest 401,
pagination cap) and `UsersManagementTest` (7 tests: activate pending, non-admins forbidden,
officer-needs-house 422, promote stores house, demote clears house, self-role/self-deactivation
409, search+filter, guest 401) plus `RegistrationTest` (pending student, client privileges
ignored, duplicate email, weak password, pending cannot sign in, admin can activate).

---

## 6. Foreign keys, indexes, triggers, database policies

**FKs referencing `users` (12)** — the direct reason account deletion must be soft:

| From | Column | On delete |
|---|---|---|
| `notifications`, `refresh_tokens` | `user_id` | CASCADE |
| `students` | `user_id` | SET NULL |
| `audit_logs` | `actor_user_id` | NO ACTION (restrict) |
| `house_assignments` | `assigned_by` | NO ACTION |
| `events` | `created_by` | NO ACTION |
| `attendance` | `recorded_by` | NO ACTION |
| `attendance_attempts` | `user_id` | NO ACTION |
| `point_rules` | `created_by` | NO ACTION |
| `point_awards` | `awarded_by`, `voided_by` | NO ACTION |
| `announcements` | `author_id` | NO ACTION |

Eight RESTRICT relationships mean **a user with any operational history cannot be deleted at
all** without cascading data loss. Account removal must therefore be modelled as
deactivation/archival, never DELETE.

**Triggers:** `users_updated_at`, `students_updated_at`, `houses_updated_at`,
`events_updated_at`, `announcements_updated_at` (all `set_updated_at()`), plus
`audit_logs_no_update_delete` (append-only).

**Database policies:** none. RLS is off everywhere and there are 0 policies. Authorization
lives entirely in Laravel. Consequence: we have **no RLS to modify or preserve**, and equally
no database-level backstop — so every new endpoint must be policy-guarded server-side, with no
second line of defence to fall back on. This also means the work-order rule "React must
communicate with Laravel for privileged operations" is the *only* thing standing between a
browser and the data: any future direct-to-Supabase access (Data API, anon key, browser SDK)
would bypass every control in this system, and is therefore out of bounds.

### 6.1 Uncommitted working-tree state (must be understood before any deploy)

`git status` at the time of this audit showed changes **not made by this audit** and not yet
committed, all belonging to an in-progress Supabase-cutover workstream:

| Path | State | Relevance |
|---|---|---|
| `backend/config/database.php` | modified (unstaged) | adds `'sslrootcert'` to `pgsql` **and a second connection named `supabase`** driven by `SUPABASE_DB_*` variables |
| `backend/.env.example` | modified (unstaged) | documents the session-pooler (port 5432) recommendation and the RLS-off decision |
| `docs/deployment.md`, `README.md` | modified (unstaged) | +144 / +10 lines of cutover documentation |
| `backend/app/Console/Commands/CheckSupabaseConnection.php`, `backend/tests/Feature/Console/` | **untracked** | the read-only connection prober |

Two consequences for Phase 2:

1. **Variable-prefix mismatch.** The new `supabase` connection is intentional — its comment
   block prescribes `php artisan migrate --database=supabase` and refuses a localhost fallback
   "so a misconfigured deploy can never silently write to the local database". But it reads
   `SUPABASE_DB_HOST/PORT/DATABASE/USERNAME/PASSWORD/SSLMODE`, while `backend/.env.supabase` (the
   file that actually holds the values, and which `CheckSupabaseConnection` parses with its own
   dotenv reader) uses plain `DB_*`. As written, `--database=supabase` would connect with an
   **empty host**. The config comment also requires `DB_USERNAME` in the project-qualified form
   `postgres.<project-ref>` for the session pooler, whereas `.env.supabase` holds a bare
   `postgres`. Both must be reconciled before any migration is attempted (ties to D-01).
2. These files are part of someone's in-progress work. **Do not commit, revert or restage them
   as part of RBAC work** — Phase 2 changes must be staged explicitly and separately.

---

## 7. Migration risks and rollback strategy

See §9 for the ranked risk list and the staged, reversible plan. Headline risks:

- **R-1 Enum value removal/renumbering.** `ALTER TYPE ... RENAME VALUE` and dropping a value
  require a table rewrite of `users` and break the `users_officer_has_house` CHECK, which
  references the literal `'house_officer'::user_role`. **Never rename or drop a value.**
- **R-2 `ADD VALUE` inside a transaction.** Laravel wraps migrations in a transaction. On PG < 12
  this is a hard error; on PG 12+ it is allowed but the new value is unusable until the
  transaction commits — so a later statement in the *same* migration that writes the new value
  fails. Any `ADD VALUE` must be its own migration with `protected bool $transaction = false;`
  semantics (or no subsequent use of the value in that file).
- **R-3 Enum → text or enum → new-enum conversion** requires `USING` casts, re-creation of the
  CHECK constraint and re-validation; combined with `DROP TYPE CASCADE` in
  `000100_create_schema_types::down()`, a naive `migrate:rollback` can delete types that other
  tables still depend on. **Rollback of the types migration is considered destructive and must
  never be run against a populated database.**
- **R-4 `migrate:fresh` semantics.** It leaves the enum types in place, so schema drift between
  "fresh" and "incrementally migrated" databases is possible. Any new type/value must be added
  to `000100` **and** by additive migration, and verified on both paths.
- **R-5 Status column vs `is_active`.** Login, registration and every test depend on
  `is_active`. Replacing it in one step would break authentication. Staged approach in §8.3.
- **R-6 Sessions are not revoked by status changes.** Any lifecycle work must include session
  invalidation, or suspension becomes cosmetic.
- **R-7 Environment uncertainty (D-01).** Local PG today, documented Supabase target, prepared
  but incomplete `.env.supabase` (empty host). Backup/PITR characteristics, pooler behaviour
  (`ALTER TYPE`/prepared-statement limits) and superuser availability differ completely between
  the two — a migration validated on one is not automatically valid on the other.
- **R-8 Append-only audit trail.** Audit writes inside a transaction are correct, but a
  migration that tries to "fix" historical audit rows will fail at the trigger. No cleanup path
  exists — by design.

**Rollback strategy for Phase 2 (per migration):** additive-only first — new nullable columns,
new enum values, new tables, new indexes. Every such change is revertible by dropping the
column/index/table because old code never reads them. No change in the approved Phase-2 set
rewrites `users`, renames a column, or removes a value. A pre-migration `pg_dump` (local) or the
provider's restore point (hosted) is mandatory; rollback plan = restore that snapshot, not
`migrate:rollback`, because of R-3.

---

## 8. Proposals (for approval, not yet implemented)

> **Status 2026-10-25:** §8.1 (four role values kept), §8.3 (staged `account_status`, `is_active`
> never replaced in one step), §8.4 (creation/approval) and §8.5 (house scope not merged) were
> approved and are now implemented; see §12 and the register's "Confirmed as binding rules" table.
> The text below is kept as the reasoning of record and describes the state *before* that work.

### 8.1 Role compatibility proposal — keep four enum values

Requested labels map onto existing roles without renaming, deleting or merging any of them.
**No new enum value is required for the initial user-management rollout.**

| Requested organizational label | Proposed mapping | Mechanism | Privilege delta |
|---|---|---|---|
| System Administrator | existing `admin` | unchanged | none |
| House Administrator | **responsibility**, not a role | `admin`, or `house_officer` with additional delegated abilities (§8.4, **D-03**) | must be explicitly approved |
| House Head | existing `house_officer` (**by default**) | no change; only if a capability difference is approved, an additive flag `users.is_house_head BOOLEAN NOT NULL DEFAULT false` (or a `staff_responsibilities` table if more flags appear) | **TO CONFIRM (D-02)** — none unless approved |
| House Officer | existing `house_officer` | unchanged, `officer_house_id` scope | none |
| Member | existing `student` | unchanged | none |
| Faculty | existing `faculty` (kept separate) | unchanged | **TO CONFIRM (D-04)** — currently staff-level read on students/assignments, unrestricted announcement read, report access, but **cannot** record attendance manually or manage anything |

Rationale for not adopting a normalized `roles`/`permissions`/`role_user` model now: the
planning document lists those tables as conditional ("if a fine-grained permission model is
adopted", `backend.md` §5.1); the current enum + 12 policies is coherent and fully tested; a
join-table model would require rewriting every policy, all 175 tests and the auth flow —
maximum disruption, no approved requirement. A hybrid is available later: keep the enum as the
*role of record* and add a `permission_overrides` table only for the confirmed extra
responsibilities.

### 8.2 Role-permission matrix (baseline = what the code enforces today)

Legend: **A** admin, **HO** house officer, **F** faculty, **S** student.
✔ allowed today · ✖ denied today · **TC** TO CONFIRM (unresolved, in the decision register).

| Capability | A | HO | F | S | Source / note |
|---|---|---|---|---|---|
| Create account (staff role) | ✔ | ✖ | ✖ | ✖ | not implemented at all (A-1); **TC D-07** |
| Create account (member role) | ✔ | **TC** | **TC** | ✖ | **TC D-07** — may an officer invite a member into their own house? |
| View user directory | ✔ | ✖ (`viewAny`) | ✖ | ✖ | `UserPolicy::viewAny` |
| View single user | ✔ | ✔ | ✖ | self only | inconsistent today (A-5), **TC D-12** |
| Change a role | ✔ | ✖ | ✖ | ✖ | self-change blocked with 409 |
| Assign *any* role incl. `admin` | ✔ | ✖ | ✖ | ✖ | **TC D-09** — self-grant already blocked; undecided whether granting `admin` needs a second confirmation |
| Activate / deactivate | ✔ | ✖ | ✖ | ✖ | self-deactivation blocked 409; last-active-admin guard **TC D-09** |
| Suspend / reactivate | **TC** | ✖ | ✖ | ✖ | does not exist; state set is **TC D-05** |
| Approve registration | ✔ | ✖ | ✖ | ✖ | only via `is_active`; dedicated action **TC D-08** |
| Initiate password reset for another user | ✖ | ✖ | ✖ | ✖ | not implemented; **TC D-11** |
| View account history / audit | ✔ | ✖ | ✖ | ✖ | `AuditLogPolicy`, admin only |
| Student records: read | ✔ | own house | ✔ all | own profile | `StudentPolicy` |
| Student records: create/update/deactivate | ✔ | ✖ | ✖ | ✖ | admin only |
| House records: read | ✔ | ✔ | ✔ | ✔ | roster readable by all |
| House records: create/update/delete | ✔ | ✖ | ✖ | ✖ | admin only |
| House assignment / transfer | ✔ | ✖ | ✖ | ✖ | `assign` admin only; officer-assigns-own-house **TC D-14** |
| Assignment history read | ✔ | own house | ✔ | own | `HouseAssignmentPolicy` |
| Events: read | ✔ | ✔ | ✔ | ✔ | drafts: author+admin only |
| Events: create / update | ✔ | ✔ (own) | ✖ | ✖ | `EventPolicy` |
| Events: retire/delete | ✔ | ✖ | ✖ | ✖ | FK-blocked when attendance exists |
| Event status transitions, QR display | ✔ | ✔ | QR only if tied to house | ✖ | `EventPolicy::displayQr`, `status` |
| Attendance: read | ✔ | ✔ | ✔ | ✔ | `AttendancePolicy::viewAny` true |
| Attendance: manual record | ✔ | ✔ **any event** | ✖ | ✖ | A-6: not own-house-scoped → **TC D-15** |
| Attendance: QR check-in | ✖ | ✖ | ✖ | ✔ | students only |
| Attendance: correct/remove | ✔ | officer rules in policy | ✖ | ✖ | see `AttendancePolicy::correct` |
| Points: rules | ✔ | ✖ | ✖ | ✖ | `PointRulePolicy` |
| Points: award / void | ✔ | own house | ✖ | ✖ | `PointAwardPolicy` |
| Rankings | ✔ | ✔ | ✔ | ✔ | derived view, all authenticated |
| Reports (aggregates) | ✔ | own house | ✔ | ✖ | `viewReports` gate |
| Announcements: read | ✔ | own+general | ✔ all | own+general | `AnnouncementPolicy` |
| Announcements: create/publish/archive | ✔ | own house (own drafts) | **TC** | ✖ | faculty publishing **TC D-16** |
| Audit logs | ✔ | ✖ | ✖ | ✖ | admin only |
| System config (point rules, houses, roles) | ✔ | ✖ | ✖ | ✖ | aggregate of the above |

Least-privilege statement retained from the current design: house-scoped actors are filtered by
comparing `officer_house_id` against the *resource's* house inside the policy — never by trusting
a request parameter. New endpoints must follow the same shape.

### 8.3 Account lifecycle proposal (staged and reversible)

Today: `is_active ∈ {true, false}` where `false` currently means "pending approval" for
self-registered students and is also the deactivation flag — two meanings in one boolean. That
overload is the core problem to solve without breaking login.

Required vs optional:

| State | Required? | Meaning | `is_active` mapping today |
|---|---|---|---|
| `pending` | **required** (already the de-facto registration state) | registered, not yet approved | false |
| `active` | **required** | can sign in | true |
| `suspended` | optional — **TC D-05** | temporarily blocked, retains history/role | false |
| `deactivated` | **required** | closed by admin, reversible | false |
| `invited` | optional — **TC D-05 / D-10** | created by admin, never signed in, awaiting first password | false |
| `archived` | optional (later) | long-closed record, read-only | false |

Proposed staged migration, each stage independently deployable and independently revertible:

1. **Stage 1 (additive, zero behavior change).** Create a new enum type `user_account_status`
   ('pending','active','suspended','deactivated','invited') and add a **nullable**
   `users.account_status` column plus nullable `users.status_changed_by`, `users.status_reason`,
   `users.archived_at`. Backfill from `is_active` (`true → active`; `false → pending` for student
   accounts, `deactivated` otherwise). `is_active` keeps its exact meaning; the model (or a DB
   trigger) keeps the two fields consistent so no existing workflow can diverge. **No code is
   required to read the new column yet.** The `CREATE TYPE` and the `ALTER TYPE`-style additions
   must live in their own migration, separate from any statement that writes a new value (R-2).
   Rollback: drop the new columns and the type. Nothing else was touched.
2. **Stage 2 (behavior additive).** Introduce dedicated, audited endpoints
   (`POST /users/{id}/role`, `/activate`, `/deactivate`, `/suspend`, `/reactivate`) that write
   **both** fields, validated by a transition matrix. Login/registration still read
   `is_active`, so behavior is identical.
3. **Stage 3 (read switch, only after Stage 2 is verified in production).** Code begins reading
   `account_status` for UI/filtering, while `is_active` continues to be written and remains the
   auth check. Optional: `GET /users?status=` becomes the filter of record.
4. **Stage 4 (deferred, not in Phase 2).** Consider making `account_status` NOT NULL with a
   default and treating `is_active` as a generated/compat column. **Explicitly out of scope now**
   — per instruction, do not replace `is_active` until the replacement is fully implemented and
   verified.

Proposed transition matrix (`TO CONFIRM` items marked):

| From → To | pending | active | suspended | deactivated |
|---|---|---|---|---|
| pending | — | approve ✔ (**D-08**) | ✔ TC (**D-05**) | ✔ TC (**D-05**) |
| active | revert TC | — | suspend TC (**D-05**) | deactivate ✔ |
| suspended | ✔ TC | reactivate ✔ TC (**D-05**) | — | deactivate ✔ TC |
| deactivated | ✔ TC | reactivate ✔ | ✔ TC | — |

Non-negotiable accompanying fix: **every transition to a non-active state must revoke active
sessions** (`DB::table('sessions')->where('user_id', …)->delete()`, plus `refresh_tokens` if that
table is ever adopted) and/or an `EnsureAccountIsActive` middleware on stateful API requests,
because a session created before the change survives it today (A-2, **D-06**).

### 8.4 Account creation and approval — who may do what (proposal)

| Action | Proposed authority | Notes |
|---|---|---|
| Create an account with a **member** role | admin ✔; house_officer/faculty **TC D-07** | if granted to officers, hard-scoped to their own house |
| Create an account with a **staff** role (admin/house_officer/faculty) | **admin only** | staff creation must never be delegable to non-admins |
| Assign or change roles | admin only | actor must hold `admin`; a user can never elevate themselves — self-target role change stays a hard 409 |
| Grant `admin` specifically | admin only | **TC D-09** whether an additional confirmation/second-admin rule is needed |
| Approve / reject registration | admin only | reject = deactivate with reason, never delete |
| Activate / deactivate / suspend / reactivate | admin only | audited + session revocation (**D-06**) |
| Initiate password reset for another user | **TC D-11** | prefer reusing the existing broker (`Password::sendResetLink`) so no plaintext password is ever generated or displayed; if admin-created accounts need onboarding, use the same broker rather than a new invitation system (**D-10**) |
| View account history | admin; assigned house for staff-owned records **TC D-12** | |

Privilege-escalation controls that must be preserved: `RegisterRequest` accepts only
name/email/password; `UserController::update` nulls `officer_house_id` for non-officers to keep
`users_officer_has_house` satisfiable; the self-role/self-deactivation guards return 409.
`User::$fillable` already excludes `failed_logins`/timestamps, keeping mass-assignment risk low —
any new column must be added to `$fillable` deliberately or left out.

### 8.5 House scope proposal

**Keep both mechanisms exactly as they are.**

- Do **not** convert `house_assignments` into a generic user-assignment table. It is a
  *historical, append-only* ledger for students: `assigned_at`/`ended_at`/`reason`, one-open-row
  partial unique index, RESTRICT FKs to `students` and `users`. Staff scope is *current and
  singular*. Merging them would destroy the "one active assignment per student" invariant,
  require re-interpreting `assigned_by`, and break `activeAssignment()`, `StudentPolicy`, the
  reports and the QR `house_not_allowed` rejection path — for no approved benefit.
- Staff scope stays `users.officer_house_id` (single house), enforced by
  `users_officer_has_house`.
- **One staff member managing multiple houses is NOT assumed.** It is logged as **D-13 —
  requires confirmation.** If it is confirmed later, the compatible approach is a *separate*
  additive table (e.g. `staff_house_scopes user_id + house_id + role_context`, unique pair,
  index on `house_id`) consulted by policies *in addition to* `officer_house_id`, with
  `officer_house_id` kept as the "primary house" until a deliberate later retirement. No Phase-2
  migration should create it now.
- Staff ↔ student profiles: `students.user_id` remains the single link between an account and a
  student record; self-registered accounts get that row via an explicit admin action
  (A-7 / **D-17**), not by silently creating student records.

### 8.6 Backend architecture — no change proposed

React 19 + Vite + TS → Laravel REST API → PostgreSQL, authorization via Laravel policies/gates,
Scramble-generated OpenAPI with the frontend typing coming from `src/api/schema.d.ts`. All
privileged operations continue to go through Laravel; `openapi-fetch` typed `client` for the SPA
and `credentials: "include"` stay as-is. No new auth provider, no second authorization
framework, no direct frontend DB access. `POST`/`PATCH` bodies must keep going through Form
Requests, which are the single place authorization + validation are combined in this codebase.

---

## 9. Findings register (defects and gaps in the current implementation)

Ordered by risk. None of these are caused by the requested feature work; all are pre-existing.
Fixes are proposed, not applied.

| ID | Severity | Finding | Evidence | Proposed fix (Phase 2) |
|---|---|---|---|---|
| **A-1** | High | **No account-creation path for administrators.** `UserController` has no `store()`; the only way an account exists is self-registration as a pending student. Staff accounts can only be made by promoting an existing self-registered account. | `UserController` (index/show/update only), `routes/api.php` L58-60 | `POST /api/v1/users` with a Form Request, role-aware validation, broker-based first-password flow (**D-07**, **D-10**) |
| **A-2** | High | **Deactivating a user does not terminate their existing session.** Login state comes from the `web` session guard; nothing re-checks `is_active` on subsequent requests. A deactivated user keeps full API access until they log out. | `AuthController::login` checks `is_active`; `bootstrap/app.php` has no such middleware; `auth` middleware resolves the session user unconditionally | Add `EnsureAccountIsActive` to the `api` middleware group and/or delete `sessions` rows inside the status-change transaction |
| **A-3** | High | **No protection against leaving the system with zero administrators.** Admin can deactivate/demote every other admin; only self-demotion is blocked. Combined with A-2, a lock-out is reachable. | `UserController::update` guards self only | Add a "last active admin" guard (409) for demote/deactivate of the final admin |
| **A-4** | Medium | **`failed_logins` is inert.** It is reset to 0 on successful login and initialized to 0, but never incremented and never checked — no lockout exists despite the column and the intent. | `AuthController::login`; no other writer in `app/` | Either implement increment + threshold lockout (audited) or document the column as reserved. Rate limiting already covers brute force at 5/min |
| **A-5** | Medium | **`UserPolicy::view` lets any house officer read any single user account** (including other houses' officers and all students), while `viewAny` is admin-only. This is both over-broad and inconsistent with the house-scoping rule used everywhere else. | `UserPolicy::view` L18-21 | Scope to `admin`, or self, or (if officers need lookups) only members of their own house — **D-12** |
| **A-6** | Medium | **`AttendancePolicy::record` accepts any officer for any event** — the `$event` argument is unused, so officers can manually record attendance for events their house does not participate in. Inconsistent with `PointAwardPolicy`/`AnnouncementPolicy`, which do compare `officer_house_id`. | `AttendancePolicy::record` L25-32 | Verify against the house's participation in the event — **D-15** |
| **A-7** | Medium | **Self-registered accounts can never be assigned to a house.** Registration creates only a `users` row; `house_assignments.student_id` requires a `students` row with `user_id`. Nothing links them, so an approved member has no roster record. | `AuthController::register`, `students.user_id UNIQUE`, `HouseAssignmentService` input is `student_id` | Explicit "provision student record for account" admin action (**D-17**), or link on activation |
| **A-8** | Low | **No index supporting the directory's `role` / `is_active` filters.** Harmless at 2 rows; will matter with a real roster. | live `pg_indexes` output (§1.3) | Add `users_role_status_idx (role, is_active)` in the Phase-2 additive migration |
| **A-9** | Low | **Generic PATCH for sensitive transitions.** A single `PATCH` mutates role, status and house together; there is no per-action authorization, reason capture, or transition validation. | `UserController::update`, `UpdateUserRequest` | Dedicated audited action endpoints (§8.3 Stage 2) while keeping PATCH working for compatibility |
| **A-10** | Low | **`refresh_tokens` and `personal_access_tokens` exist with 0 rows and no code path.** Dead schema that a future "logout everywhere" feature must not silently rely on. | live row counts §1.1 | Confirm intent before using; document as reserved |
| **A-11** | Low | **Environment/documentation drift.** `.env` is local PG; docs say Supabase; `.env.supabase` has an empty `DB_HOST`. | §1.1, `.env.supabase` | **D-01** before any migration planning is treated as production-ready |
| **A-12** | Low | **No frontend surface at all for existing admin endpoints** — the audited role/status capability is unusable without Postman. | `AppRoutes.tsx`, `AppLayout` nav registry, no `features/users` | Phase 3 user-management screens |

**What is already good and must be preserved:** server-side enforcement with no reliance on UI
hiding; uniform 401 that prevents account enumeration; generic forgot-password response;
transactional writes with in-transaction audit logging; enum-typed validation via
`Rule::enum`; append-only audit trail enforced by the database; paginated + capped listing;
`$hidden` password column; no secrets in the SPA bundle.

---

## 10. Features that depend on the four-role enum

Any change to `user_role` touches all of the following (this is the blast radius):

**Database:** `users.role` column type; `users_officer_has_house` CHECK (literal
`'house_officer'::user_role`); enum type created/dropped by
`2026_10_25_000100_create_schema_types.php`; seeders/factories default roles.
**Backend:** `App\Enums\UserRole` (+ `label()`); `User` casts and the four `isX()` helpers; all
12 policy classes; `Gate::define('viewReports')`; `NotificationService` role fan-out;
`UserController` role filter + officer-house normalization; `UpdateUserRequest` enum +
cross-field rule; `RegisterRequest`/`AuthController` forced `student`.
**Contracts:** `UserResource.role`; `src/lib/roles.ts` `ROLES`/`ROLE_LABELS` + helpers;
`AuthUser['role']`; `ProtectedRoute allowedRoles` literals (`"admin"`, `"house_officer"`,
`"faculty"`); `AppLayout` nav role filters and role badge styles; generated `schema.d.ts`.
**Tests:** ~20 test files reference `UserRole::*` or factory role states
(`admin()`, `faculty()`, `houseOfficer()`, `inactive()`), including
`SchemaIntegrityTest` which asserts live constraints.

Conclusion: adding an enum *value* is manageable (additive, one migration, additive frontend
union). **Renaming, deleting or renumbering a value touches every item above plus a table
rewrite** — which is exactly why §8.1 proposes responsibilities-over-roles.

---

## 11. Test plan to protect the working system

Baseline captured in this phase: **175 passed, 705 assertions** (`php artisan test`), plus
`UsersAccessTest` + `UsersManagementTest` + `tests/Feature/Api/Auth` re-run in isolation:
34 passed, 117 assertions. Frontend: `npm run typecheck` clean, `npm run test` **15 passed
across 5 files**. All green before any change is proposed.

Phase 2 must add, and Phase 4 must re-verify (each mapped to the numbered requirements of the
work order):

1. Existing users can still log in — keep the current `LoginTest`/`SessionTest` assertions
   untouched and add one for an account created before the migration (fixture row).
2. Existing roles keep approved behavior — role-by-role matrix test mirroring §8.2.
3. Unauthorized access denied — extend `UsersAccessTest` to every new route, all four roles + guest.
4. No self-privilege-escalation — self role/status/admin-grant attempts → 409/403.
5. House scoping — officer of house A cannot read or mutate house B's roster, awards,
   announcements, assignments (and, per D-15, attendance).
6. Validation — creation/update 422 shapes, officer-needs-house, duplicate email, enum rejection.
7. Status transitions — every cell of the §8.3 matrix, allowed and forbidden.
8. Student assignment history intact — assert existing `house_assignments` rows (2 live) and the
   one-open-assignment invariant survive `migrate` and `migrate:fresh` identically (R-4).
9. Audited — role change, status change, creation and (if built) invitation each write an
   `audit_logs` row with old/new values.
10. Regression — students, events, attendance, points, announcements, reports, rankings
    suites all still green; `SchemaIntegrityTest` extended for new constraints.
11. Migration safety — apply the full migration set to a **disposable copy** of the current
    database (e.g. `createdb cisc_house_hub_audit_copy -T cisc_house_hub`, or a dump/restore),
    verifying forward migration, existing-data compatibility (the 2 users / 1 student / 2
    assignments rows), and that `migrate:fresh` and incremental migration converge (R-4).
    Never trial a migration on the database identified in D-01 as production.
12. Frontend — `npm run typecheck`, `npm run lint`, `npm run test` (vitest), `npm run build`,
    `npm run generate:api` refresh from `backend/api.json` so the new endpoints are typed, plus
    `npm run test:e2e` (Playwright) for the new screens, with a before/after comparison of
    login → dashboard.

---

## 12. Phase 1 conclusion

- **What changed in this phase:** two documentation files in `docs/audit/` and two read-only
  audit helpers under `backend/.dev/` (`audit_schema.php`, `audit_env.php`). That directory is
  gitignored (`.gitignore:28`), so nothing in the tracked tree changed on account of this audit
  beyond the two documents. No application code, no migration, no schema change, no data change.
  The live database was only SELECTed against; the helpers print no credentials.
- **What was tested:** full backend suite (175/175) as the pre-change baseline; `UsersAccessTest`
  + `UsersManagementTest` + `tests/Feature/Api/Auth` re-run in isolation: 34 passed, 117
  assertions; frontend `npm run typecheck` clean and `npm run test` 15/15 passed (5 files).
  Live schema verified read-only; environment resolution verified.
- **Is the system safe to proceed?** Yes for **additive, staged** Phase-2 work: nullable
  columns, new enum values in isolated single-statement migrations, new endpoints behind the
  existing policy classes, plus the A-1/A-2/A-3 security fixes. **Not safe** to proceed with any
  role rename/removal, `is_active` replacement, `house_assignments` generalization, or a
  roles/permissions rewrite — each requires an approved decision first.
- **Blocking decisions:** D-01 (which database is production) and the register items listed as
  BLOCKS P2 — **D-05** (state set), **D-06** (session revocation), **D-07** (who creates
  accounts), **D-09** (last-admin guard), **D-12** (directory visibility) — plus **D-03**, whose
  delegated-ability outcome determines the shape of several endpoints, and **D-10/D-11/D-17**,
  which decide whether creation, reset and member-provisioning exist at all.
  See [`rbac-decision-register.md`](./rbac-decision-register.md). Everything else can proceed on
  the stated least-privilege defaults. **No production migration may be written or run until
  D-01 is answered and the Stage 1-2 migration has been validated on a disposable copy.**

---

## 13. Implementation record — the four binding rules (2026-10-25)

The user re-stated four recommendations as requirements. Each is now enforced by code rather than
by convention, and each was verified against the local development schema named by D-01 — never
against a remote database.

| Rule | Enforcement |
|---|---|
| Four `user_role` values, no new role | `UserRole` unchanged; `pg_enum` on the dev DB still returns exactly admin / house_officer / faculty / student. House Head and House Administrator stay responsibilities on `house_officer`. |
| `is_active` never replaced in one step | Stage 1 and Stage 2 are both in place: `account_status` is a companion column kept consistent by the model's saving hook plus a CHECK, while login, `AuthController`, `EnsureAccountIsActive` and the last-admin guard all still read `is_active`. Stage 3 (reads switched to `account_status`) has **not** been done — it needs an explicit decision. |
| `house_assignments` not merged with staff scope | Table untouched; staff scope remains the scalar `officer_house_id`. Multi-house staff is recorded as unconfirmed (D-13), so no scope table was built. |
| Accounts are never deleted | New `BEFORE DELETE` trigger on `users` raises, mirroring the `audit_logs` append-only guard. Probed inside a rolled-back transaction: the delete is refused and the row count is unchanged. |

### Newly built in this pass

- `2026_10_25_001400_prevent_user_account_deletion` — the deletion guard (additive, own `down()`).
- `POST /api/v1/users/{user}/suspend` — reason required, admin-only, never self, revokes sessions,
  audited as `user.suspended`, rate-limited with the existing `user-admin` limiter.
- `POST /api/v1/users/{user}/reactivate` — restores a suspended or deactivated account, clears the
  stored reason, audited as `user.reactivated`.
- `approve`/`reject` now refuse a repeated action with 409 instead of re-auditing a no-op, and the
  directory exposes every lifecycle status as a filter (previously only three were offered).
- Users screen: Suspend (with a confirm dialog and a required reason) and Reactivate actions, wired
  to the real endpoints; the pending-approval and suspended states are reachable from the table.

### Defect found and fixed while testing the rules

`User::booted()` mapped **any** `is_active = false` write to `deactivated`. Re-saving an already
inactive account therefore silently overwrote a more specific status — a suspension or a rejection
— and orphaned the reason recorded with it. The hook now converts only a genuine active → inactive
move, and `test_a_suspended_account_keeps_its_status_through_a_noop_flag_write` pins the behavior.

### Verification

- Disposable database first: the pending migrations were exercised by `RefreshDatabase` in
  `cisc_house_hub_test` before any local apply — backend **209 passed / 797 assertions** (15 new).
- Backup taken before applying to the dev schema: `.dev/backups/cisc_house_hub-pre-account-status-20261025-083449.dump`
  (gitignored), with pre-migration row counts recorded.
- `php artisan migrate` applied the migrations to local `cisc_house_hub`; row counts for `users`,
  `students`, `events`, `attendance`, `point_awards`, `audit_logs` and `house_assignments` are
  identical to the backup, `is_active`/`account_status` diverge on **0** rows, and RLS remains off
  with **0** policies (authorization stays in Laravel, as audited).
- Frontend: `npm run test` **29 passed** (2 new), `typecheck`, `lint` and `build` clean.
- OpenAPI regenerated (`api.json` → `schema.d.ts`), so the new endpoints are typed for the client.

### Still open

Stage 3 of the lifecycle rollout (making reads prefer `account_status` over `is_active`), the
`invited` state and any invitation flow, and the audit findings that need product input — the
unlinked self-registered student (A-7) is now actionable through `link-student-record`, but the
backfill of historical rows still needs a decision.
