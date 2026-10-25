# Phase 1 Business Decision Register — RBAC and User Management

**Purpose:** every ambiguity that must be resolved *before* a production migration or an
authorization change is written. Nothing in this file is approved; nothing in it has been
implemented.

Companion: [`rbac-user-management-phase-1-audit.md`](./rbac-user-management-phase-1-audit.md)
(findings A-1…A-12, risks R-1…R-8).

**How to read the statuses**

| Status | Meaning |
|---|---|
| **BLOCKS P2** | Phase 2 (migrations/backend) cannot start safely until answered |
| **BLOCKS P2 (scope)** | Determines *which* endpoints/screens Phase 2-3 build |
| **DEFER** | Can be resolved with the stated least-privilege default; revisit later |

**Least-privilege default** = the behavior the implementation will use if the decision is left
unanswered. Defaults never grant new authority; they only withhold it.

---

## A. Role structure

### D-01 — Which database is production, and what is its recovery story?

| | |
|---|---|
| **Question** | Is the system of record the local PostgreSQL 17.11 instance (`127.0.0.1:5432/cisc_house_hub`, currently active in `.env`) or the Supabase project described in the docs? What backup/restore point exists for it? |
| **Evidence** | `.env` → local PG. `.env.supabase` → `DB_HOST` empty, `DB_SSLMODE=require`, credentials present. `config/database.php` (uncommitted, unstaged) adds a purpose-built `supabase` connection reading `SUPABASE_DB_*` and prescribes `php artisan migrate --database=supabase` — so a cutover was planned and is only half-wired (see audit §6.1). Project history records an approved "Supabase via session pooler, env-only cutover" decision that the active env does not reflect. `docs/deployment.md` and `infra/docker-compose.yml` describe further alternatives. |
| **Options** | (a) Local PG is production. (b) Supabase is production and the local env is development only. (c) Both, with a defined promotion path. |
| **Recommendation** | **(b)**, and before any migration: reconcile the `SUPABASE_DB_*` vs `DB_*` prefix mismatch, fill in the pooler host, and use the project-qualified username `postgres.<project-ref>` that the new config demands. Confirm the provider offers a restore point, or establish `pg_dump` as the mandatory pre-migration snapshot. Verify connectivity first with the existing read-only prober (`php artisan db:check-supabase`) — it writes nothing and rolls its probe back. |
| **Security note** | The prober and the audit helpers deliberately mask the project ref and the password. Keep it that way in every report, log and screenshot. |
| **Blocks** | **BLOCKS P2.** Migration risk assessment, pooler behavior for `ALTER TYPE`, and the entire rollback plan differ by answer. |
| **Decision** | ☐ pending |

### D-02 — Does "House Head" need to be a distinct role, or a responsibility on a staff account?

| | |
|---|---|
| **Question** | Requested label "House Head" has no counterpart in the current enum. |
| **Evidence** | `user_role` = `admin, house_officer, faculty, student` (verified live). `UserRole::label()` renders "House Officer". No code distinguishes a "head" from an ordinary officer. |
| **Options** | (a) New enum value `house_head`. (b) Additive boolean/flag on `users` (e.g. `is_house_head`) consumed by specific policies. (c) A `staff_responsibilities(user_id, responsibility, house_id)` table. (d) No distinction — House Head == `house_officer`. |
| **Recommendation** | **(d) for Phase 2**, then (b) if and when a concrete capability difference is approved. Rationale: a new enum value costs an isolated non-transactional migration, touches all 12 policies, the frontend `ROLES` union, nav filters, role badge styles and ~20 test files (audit §10), while offering no capability that a flag could not. (a) is also the *irreversible* direction — enum values cannot be removed once used. |
| **Least-privilege default** | Treat House Head as identical to `house_officer`. No extra authority. |
| **Blocks** | **BLOCKS P2 (scope)** only if (a) is chosen; otherwise no schema change at all. |
| **Decision** | ☐ pending |

### D-03 — Does "House Administrator" mean anything beyond `admin`?

| | |
|---|---|
| **Question** | Is House Administrator a whole-system admin (== `admin`), or an admin restricted to one house? |
| **Evidence** | Today there is exactly one non-`admin` staff scope mechanism: `officer_house_id`, used by `house_officer`. `admin` is unrestricted in every policy. |
| **Options** | (a) synonym for `admin`. (b) synonym for `house_officer` with delegated abilities (see D-12/D-13/D-14). (c) a genuinely new house-limited administrative role. |
| **Recommendation** | **(b)** — express "House Administrator" as a set of *delegated abilities on `house_officer`*, decided individually in D-12…D-14. Do not create (c): a house-limited admin is a new authorization concept (partial admin) and would require auditing every policy for "admin OR (actor-of-this-house)" branches — high risk of a cross-house leak, which is the one failure mode this work order explicitly forbids. |
| **Least-privilege default** | `admin` keeps full scope; `house_officer` keeps exactly the current abilities. |
| **Blocks** | **BLOCKS P2 (scope)** |
| **Decision** | ☐ pending |

### D-04 — Faculty: confirm the intended permission set.

| | |
|---|---|
| **Question** | Faculty currently sit in an odd middle ground: they can list **all** students, read **all** assignment history, read **every** house's announcements and open reports — but cannot record attendance, create events, award points, manage anything, or even read a single user account (`UserPolicy::view` allows admin+officer only). |
| **Evidence** | `StudentPolicy::view` (faculty → true), `HouseAssignmentPolicy::viewAny/view`, `AnnouncementPolicy::view` (faculty → true), `Gate::define('viewReports')`, `AttendancePolicy::record` (officers only), `UserPolicy::view` (faculty excluded). |
| **Options** | (a) Keep as-is (staff-wide read, zero write). (b) Extend: allow faculty to check students in manually / publish announcements. (c) Reduce: scope faculty reads to assigned courses/houses. |
| **Recommendation** | Keep **(a)** as the baseline; do not silently widen or narrow. If faculty need attendance recording, approve it explicitly under D-13's shape (own-house events only). |
| **Least-privilege default** | No new faculty abilities in Phase 2. |
| **Blocks** | Not blocking (documented behavior preserved). |
| **Decision** | ☐ pending |

---

## B. User account lifecycle

### D-05 — Which account states are actually required?

| | |
|---|---|
| **Question** | The requested lifecycle is creation, invitations, pending approval, activation, suspension, deactivation. Which of these are in scope? |
| **Evidence** | Only `users.is_active` exists (verified live column list). It is overloaded: `false` means "pending approval" for self-registered students *and* "deactivated" for admin-closed accounts — indistinguishable in data and in the UI. `students` has a precedent two-field model (`is_active` + `deactivated_at`, with a CHECK tying them). |
| **Required (recommend)** | `pending`, `active`, `deactivated` — these three already exist implicitly and must be told apart. |
| **Optional (need explicit approval)** | `suspended` (temporary block with preserved role, implies session revocation + appeal notes); `invited` (admin-created, never signed in, awaiting first password — only meaningful if D-11 lands); `archived` (long-closed, read-only). |
| **Recommendation** | Phase 2 implements **pending/active/deactivated** discrimination plus the additive `account_status` column (audit §8.3 Stage 1-2), with `suspended` and `invited` **defined in the enum but not wired** unless approved. |
| **Migration shape** | New enum `user_account_status` + **nullable** `users.account_status`, backfilled, kept consistent with `is_active`; `is_active` stays authoritative for login until Stage 3. **`is_active` is not dropped or repurposed in Phase 2.** |
| **Blocks** | **BLOCKS P2** — determines the enum values written into the first migration. |
| **Decision** | ☐ pending |

### D-06 — Session revocation on status change (security fix, needs approval because it changes behavior).

| | |
|---|---|
| **Question** | When an account is deactivated/suspended, must its currently-open sessions die immediately? |
| **Evidence** | Finding A-2: `is_active` is checked only at login. Nothing re-checks it, so a deactivated user keeps full API access until logout. `sessions` table (253 rows live) is the store; `refresh_tokens` exists but is unused (A-10). |
| **Options** | (a) Delete `sessions` rows in the status-change transaction. (b) Add `EnsureAccountIsActive` middleware on the `api` group. (c) Both. (d) Leave as-is. |
| **Recommendation** | **(c)** — middleware closes the hole for every existing and future route; deleting session rows makes the revocation immediate and observable. Both are backward compatible for correctly-behaving clients. |
| **Risk** | (b) returns 401 for any request from a deactivated account, including a mid-flow UI session — intended, but must be announced in the release notes. |
| **Blocks** | **BLOCKS P2** (it is a security fix, and it changes observable behavior). |
| **Decision** | ☐ pending |

---

## C. Account creation and approval

### D-07 — Who may create accounts, and with which roles?

| | |
|---|---|
| **Question** | No `POST /api/v1/users` exists (A-1). Which roles may create which account roles, and may non-admins create anything? |
| **Recommendation** | `admin` may create `admin`, `house_officer`, `faculty`, `student`. Non-admins may create **nothing** in Phase 2. Creating a staff account must remain admin-only, and the actor must never be able to create or modify an account with a role the actor does not hold. |
| **Open** | Should `house_officer` be able to invite a **member** into their own house? (attractive, but it introduces house-scoped user creation and a second authorization branch — needs approval) |
| **Least-privilege default** | Admin-only creation, no invitation by officers. |
| **Blocks** | **BLOCKS P2** |
| **Decision** | ☐ pending |

### D-08 — Registration approval: dedicated action, or keep `PATCH {is_active:true}`?

| | |
|---|---|
| **Question** | Today "approval" is an admin flipping `is_active` through the generic PATCH; there is no queue, no reason, no reject. |
| **Evidence** | `AuthController::register` forces `student` + `is_active=false`; `RegistrationTest` proves an admin can activate. `HouseAssignmentPolicy` already documents an analogous "open decision". |
| **Recommendation** | Add `POST /users/{id}/approve` and `POST /users/{id}/reject` (reason required, audited, reject ⇒ deactivated — **never delete**, because 8 RESTRICT FKs make deletion impossible without data loss), while keeping the existing PATCH behavior untouched for backward compatibility. `GET /users?account_status=pending` becomes the queue. |
| **Blocks** | **BLOCKS P2 (scope)** |
| **Decision** | ☐ pending |

### D-09 — May one administrator grant the `admin` role, and should that need extra protection?

| | |
|---|---|
| **Question** | Privilege escalation boundary. |
| **Evidence** | `UserPolicy::update` = `isAdmin()`; `UserController::update` blocks only *self* role change and self-deactivation (409). Nothing stops admin A from making admin B, and nothing stops the *last* admin from deactivating everyone else (A-3). |
| **Recommendation** | Keep "only `admin` grants `admin`" (already true) and **add a last-active-admin guard**: refuse (409) any role change or deactivation that would leave the system with zero active `admin` accounts. Optional hardening for approval: require a confirmation phrase/type-to-confirm in the UI for `admin` grants. |
| **Least-privilege default** | No new grant capability; last-admin guard implemented as a safety fix. |
| **Blocks** | **BLOCKS P2** (the guard is a behavior change). |
| **Decision** | ☐ pending |

### D-10 — Passwords for admin-created accounts.

| | |
|---|---|
| **Question** | How does a user created by an administrator set a password? |
| **Options** | (a) Admin sets a temporary password (plaintext passes through the browser and API — **rejected**). (b) Account created with no usable password; admin triggers the existing Laravel broker reset link (`Password::sendResetLink`) — reuses a tested, tokenized, expiring mechanism already configured for the SPA. (c) A separate invitation-token table. |
| **Recommendation** | **(b)**. It requires no new secret storage, no new token table, and the reset URL plumbing already exists (`ResetPassword::createUrlUsing`, `app.frontend_url`). Requires the mail driver to be functional in the target environment — see D-01. |
| **Blocks** | **BLOCKS P2 (scope)** |
| **Decision** | ☐ pending |

### D-11 — May an administrator initiate a password reset for another user?

| | |
|---|---|
| **Evidence** | Only self-service `POST /auth/forgot-password` exists (rate-limited 5/min). No admin-triggered reset. |
| **Recommendation** | Allow admins to trigger the broker reset for a target account (option b of D-10), audited as `user.password_reset_requested`, **never** returning the link or token in the API response. |
| **Blocks** | Not blocking; naturally part of the account-creation slice if approved. |
| **Decision** | ☐ pending |

### D-12 — Who may view the user directory and individual accounts?

| | |
|---|---|
| **Evidence** | `UserPolicy::viewAny` = admin only, but `view` allows **any** house officer to fetch **any** single account by id — including other houses' officers and student accounts (A-5, an IDOR-shaped inconsistency). |
| **Options** | (a) admin only. (b) admin + self. (c) admin + self + officers reading members of their own house. |
| **Recommendation** | **(b)** for now (tighten `view` to admin-or-self); extend to (c) only if an approved workflow requires it — note that (c) needs a *student → open assignment → house* join, exactly as `StudentPolicy::view` does, and cannot be a naive `officer_house_id` comparison because accounts have no house unless they are officers. |
| **Blocks** | **BLOCKS P2** (tightening a policy is a behavior change, though in the secure direction). |
| **Decision** | ☐ pending |

---

## D. House scope

### D-13 — May a staff member manage more than one house?

| | |
|---|---|
| **Question** | Explicitly called out in the work order as "do not assume". |
| **Evidence** | `users.officer_house_id SMALLINT` is a single scalar with a CHECK tying it to `house_officer`. No join table exists. Every house-scoped policy compares one value: `$actor->officer_house_id === $resource->house_id`. |
| **Answer required** | **NO — not assumed. Requires confirmation.** |
| **Recommendation** | Keep single-house scope in Phase 2 (no schema change). If multi-house is confirmed later, add an *additional* table (`staff_house_scopes(user_id, house_id)` with a unique pair) consulted alongside `officer_house_id`; keep `officer_house_id` as the primary house so no existing policy or test breaks at the moment of introduction. Do **not** generalize `house_assignments` — it is student history, append-only, with a one-open-row partial unique index, and merging would break `activeAssignment()`, `StudentPolicy`, reports and the QR `house_not_allowed` path. |
| **Blocks** | Not blocking (the recommendation is "no change"). Answer needed before Phase 3 UI wording ("House" vs "Houses"). |
| **Decision** | ☐ pending |

### D-14 — Should house officers be able to assign/transfer students in their own house?

| | |
|---|---|
| **Evidence** | `HouseAssignmentPolicy::assign` is admin-only and its class comment already flags this as an open decision pending the permission matrix. |
| **Recommendation** | If approved, implement exactly like `PointAwardPolicy`: allow `house_officer` only when the destination house == `officer_house_id`; transfers *out* of the officer's house also require the source house to match. Everything remains transactional + audited, and history rows are still never edited or deleted. |
| **Blocks** | **BLOCKS P3 (scope)**; no Phase-2 migration depends on it. |
| **Decision** | ☐ pending |

### D-15 — Should officers be able to record attendance for events their house is not part of?

| | |
|---|---|
| **Evidence** | `AttendancePolicy::record(User $actor, Event $event)` ignores `$event` and returns true for any officer — the only house-scoping hole found in the codebase (A-6). |
| **Recommendation** | Treat as a **defect**: scope to events the actor's house participates in (`event_houses`), matching `EventPolicy::displayQr`. Requires approval because it *removes* a currently-granted ability. |
| **Blocks** | Not blocking P2 schema work; must be decided before the Phase-4 security review is signed off. |
| **Decision** | ☐ pending |

### D-16 — Should faculty be able to publish announcements?

| **Evidence** | `AnnouncementPolicy::create` allows admin, or officer for their own house. Faculty can *read* everything but publish nothing. `backend.md` does not specify. |
| **Recommendation** | Leave denied. Announcements are house-facing; publishing authority is a deliberate act. |
| **Blocks** | Not blocking. |
| **Decision** | ☐ pending |

### D-17 — How does a self-registered member become a `students` record?

| | |
|---|---|
| **Evidence** | Finding A-7: registration creates only a `users` row; house assignment requires a `students` row linked by the unique `students.user_id`. Today an approved self-registered member can sign in but can never be assigned to a house, check in, or earn points. |
| **Options** | (a) On approval, admin supplies `student_number`, `course`, `year_level` and the `students` row is created transactionally. (b) A separate "provision member record" action. (c) Auto-create with a generated student number. |
| **Recommendation** | **(b)** — an explicit, validated, audited action; (c) invents an identity scheme, and (a) makes approval require data the approver may not have. |
| **Blocks** | **BLOCKS P2 (scope)** — it decides whether a "link student record" endpoint exists. |
| **Decision** | ☐ pending |

---

## E. Permissions and UI

### D-18 — Which lifecycle actions must the frontend expose first?

| | |
|---|---|
| **Evidence** | No user-management UI exists at all (A-12): no route in `AppRoutes.tsx`, no nav entry, no `features/users/` module; only unused types (`UserAccount` in `lib/api-types.ts`, `/v1/users` in generated `schema.d.ts`). |
| **Recommendation** | Phase 3 order: directory (search/filter/paginate) → detail panel → role change → activate/deactivate → approval queue → create account → suspend/reactivate (only if D-05 approves them) → house-link action (only if D-17 approves it). Every action requires a confirmation dialog and must surface the real API result — no optimistic success, no placeholder buttons. |
| **Blocks** | **BLOCKS P3 (scope)** |
| **Decision** | ☐ pending |

### D-19 — Adoption of a normalized permissions model (`roles`/`permissions`/`role_user`).

| | |
|---|---|
| **Evidence** | `backend.md` §5.1 lists those tables **conditionally**: "Named actions *if* a fine-grained permission model is adopted." None exist in the live schema. The enum + 12 policies is the working, fully tested design. |
| **Recommendation** | **Do not adopt in this project phase.** Revisit only if D-02/D-03/D-14/D-15/D-16 accumulate into more than ~3 capability flags, at which point a `permission_overrides(user_id, permission_key, house_id)` table layered on top of the existing enum is the least-disruptive shape (the enum remains the role of record). |
| **Blocks** | Not blocking. |
| **Decision** | ☐ pending |

### D-20 — Rate limiting and audit depth for the new sensitive endpoints.

| | |
|---|---|
| **Evidence** | Existing limiters: `login` 5/min (email+IP), `register` 5/min (IP), `password-reset` 5/min (email+IP), `check-in` 10/min (user+IP). No limiter on admin mutation routes. Audit records actor, action, entity, old/new JSONB, IP and `X-Client-Platform`. |
| **Recommendation** | Add a `user-admin` limiter (e.g. 30/min per actor) on create/role/status/approval/reset-trigger routes; reuse the existing `AuditLogger::record` shape with new actions `user.create`, `user.role_changed`, `user.status_changed`, `user.approved`, `user.rejected`, `user.password_reset_requested`, `student.record_linked`. Because `audit_logs` is append-only at the DB level, wrong entries can never be cleaned up — action names must be settled before implementation. |
| **Blocks** | Not blocking, but action names must be frozen before Phase 2 coding starts. |
| **Decision** | ☐ pending |

---

## Decision summary

| ID | Topic | Recommendation | Least-privilege default | Blocks |
|---|---|---|---|---|
| D-01 | Which DB is production + backup | Supabase per history; verify/re-complete env | treat local as dev only | **P2** |
| D-02 | House Head role | no new enum value; == `house_officer` | no extra authority | P2 scope if (a) |
| D-03 | House Administrator | delegated abilities on `house_officer` | current abilities only | **P2 scope** |
| D-04 | Faculty permissions | keep current behavior | no new abilities | — |
| D-05 | Lifecycle states | pending/active/deactivated required; suspended/invited optional | no suspension UI, no invited state | **P2** |
| D-06 | Session revocation | middleware + session delete | revoke on deactivation | **P2** |
| D-07 | Who creates accounts | admin only | no non-admin creation | **P2** |
| D-08 | Approval as an action | dedicated approve/reject endpoints | PATCH keeps working | P2 scope |
| D-09 | Admin granting admin / last admin | add last-active-admin guard | allow grant, block zero-admin | **P2** |
| D-10 | Password for created accounts | reuse broker reset link | no admin-set passwords | P2 scope |
| D-11 | Admin-initiated reset | allow, audited, never returns token | disallow | — |
| D-12 | Directory/account visibility | tighten `view` to admin-or-self | tighten | **P2** |
| D-13 | Multi-house staff scope | **not assumed — needs confirmation** | single house only | — |
| D-14 | Officer assigns own-house students | decide per need | admin only | P3 scope |
| D-15 | Officer records any event (defect) | scope to participating house | leave as-is until decided | P4 sign-off |
| D-16 | Faculty publishes announcements | deny | deny | — |
| D-17 | Registered member → student record | explicit provisioned link action | no auto-create | P2 scope |
| D-18 | Frontend action set/order | as listed | no placeholder actions | P3 scope |
| D-19 | Normalized permissions model | defer; enum stays role of record | no new tables | — |
| D-20 | Rate limits + audit action names | add `user-admin` limiter, freeze names | names frozen before coding | P2 naming |

## Adoption record

Every decision below was adopted with the **recommended (least-privilege) option** the decision
entry describes; the rationale text above is unchanged and remains the record of *why*. Anything
the recommendation deferred stays deferred (see “Explicitly out of scope” in the implementation
plan). Behavior-reducing items are announced in [`../release-notes.md`](../release-notes.md).

| Decision | Approved | Chosen option | Approver | Date |
|---|---|---|---|---|
| D-01 | Y | Local PostgreSQL 17.11 (`cisc_house_hub`) is the migration/dev target for this round. No Supabase migration is run and no remote database is touched; the half-wired cutover stays a documented future deployment step. | User | 2026-10-25 |
| D-02 | Y | No new enum value. House Head is treated as `house_officer`. | User | 2026-10-25 |
| D-03 | Y | House Administrator expressed as delegated abilities on `house_officer` (D-12…D-14), never a partial-admin role. | User | 2026-10-25 |
| D-04 | Y | Faculty keeps the current staff-wide read / zero-write set. | User | 2026-10-25 |
| D-05 | Y | `pending`/`active`/`deactivated`/`suspended` wired. `suspend` (reason required, sessions revoked) and `reactivate` are dedicated audited endpoints; `invited` stays in the enum, unexposed, for a future invitation flow. | User | 2026-10-25 |
| D-06 | Y | `EnsureAccountIsActive` on the authenticated `api` group **and** `sessions` rows deleted inside the status-change transaction. | User | 2026-10-25 |
| D-07 | Y | Account creation is `admin`-only; officers create nothing. | User | 2026-10-25 |
| D-08 | Y | Dedicated `approve`/`reject` actions (reject requires a reason); `GET /users?account_status=pending` is the queue; the generic PATCH keeps working. | User | 2026-10-25 |
| D-09 | Y | `admin` remains the only role that grants `admin`; a last-active-admin guard answers 409 instead of allowing a zero-admin system. | User | 2026-10-25 |
| D-10 | Y | Admin-created accounts have no usable password; the Laravel broker reset link is the activation path. | User | 2026-10-25 |
| D-11 | Y | Admin-triggered reset is audited as `user.password_reset_requested` and never returns the link or token. | User | 2026-10-25 |
| D-12 | Y | `UserPolicy::view` tightened to admin-or-self (officers can no longer read arbitrary accounts). | User | 2026-10-25 |
| D-13 | Y | Staff scope stays the single scalar `officer_house_id` and `house_assignments` remains student history — the two are **not** merged. Multi-house staff is **not assumed**: no `staff_house_scopes` table is built until a real requirement is confirmed. | User | 2026-10-25 |
| D-14 | Y | Officer assignment/transfer stays admin-only in this round. | User | 2026-10-25 |
| D-15 | Y | Treated as a defect: `AttendancePolicy::record` scoped to events the actor's house participates in. | User | 2026-10-25 |
| D-16 | Y | Faculty still cannot publish announcements. | User | 2026-10-25 |
| D-17 | Y | Explicit, validated, audited `link-student-record` action; no auto-created student numbers. | User | 2026-10-25 |
| D-18 | Y | Frontend order as listed; every sensitive action confirms and reports the real API result. | User | 2026-10-25 |
| D-19 | Y | No normalized permissions tables; the enum remains the role of record. | User | 2026-10-25 |
| D-20 | Y | `user-admin` limiter (30/min per actor) on user-mutating routes; audit action names frozen as `user.create`, `user.role_changed`, `user.status_changed`, `user.approved`, `user.rejected`, `user.password_reset_requested`, `student.record_linked`. | User | 2026-10-25 |

### Implementation state (this round)

- Migration adds `user_account_status` and backfills `account_status` from `is_active` with a CHECK;
  `is_active` stays authoritative for login and is dual-written.
- `UserPolicy` create/approve/reject/suspend/reactivate/changeRole/changeStatus + self-lockout and
  the last-admin guard.
- New endpoints: `POST /users`, `POST /users/{user}/approve`, `POST /users/{user}/reject`,
  `POST /users/{user}/suspend`, `POST /users/{user}/reactivate`,
  `POST /users/{user}/send-password-reset`, `POST /users/{user}/link-student-record`; PATCH extended.
- Screens: Users (admin-only), Points, Events lifecycle + venue QR, Attendance record/correct,
  Students assignment/transfer history, Announcements create/edit/publish/archive, Dashboard aggregates.
- Verification: backend suite green on the disposable `cisc_house_hub_test` database; frontend
  `npm run test` (29 tests), `npm run typecheck`, `npm run lint`, `npm run build` all clean.

### Confirmed as binding rules (2026-10-25, second pass)

Four points were re-stated by the user as requirements rather than options. Each is now enforced
by code, not only by convention:

| Rule | How it is enforced |
|---|---|
| Keep all four `user_role` values; House Head / House Administrator are **responsibilities, not roles** | No `ALTER TYPE … ADD VALUE` exists anywhere; `UserRole` still has exactly four cases. Verified against the live schema (`pg_enum` returns admin, house_officer, faculty, student). |
| Never replace `is_active` in one step | `account_status` is a companion column kept consistent by the model's saving hook plus the `users_account_status_is_active_consistent` CHECK. Login, `AuthController` and `EnsureAccountIsActive` all still read `is_active`. |
| Do not merge `house_assignments` with staff scope | `house_assignments` is untouched; staff scope remains the scalar `officer_house_id`, documented at the directory filter that reads it. Multi-house staff stays unconfirmed (D-13). |
| Accounts are never deleted | Migration `2026_10_25_001400_prevent_user_account_deletion` installs a `BEFORE DELETE` trigger on `users` that raises, mirroring the append-only guard on `audit_logs`. There is no delete route, policy ability or UI action. |

A defect found while writing these tests was fixed in the same pass: the saving hook mapped *any*
`is_active = false` write to `deactivated`, so re-saving an already-inactive account silently
overwrote a more specific status (`suspended`, or a rejection) and orphaned its recorded reason.
The hook now only converts a genuine active → inactive move.

## Approval

Phase 2 may begin only after the decisions marked **BLOCKS P2** are answered — **D-01** (which
database is production and how it is backed up), **D-05** (state set), **D-06** (session
revocation), **D-07** (who may create accounts), **D-09** (last-active-admin guard), **D-12**
(directory visibility) — together with **D-03** (which delegated abilities exist, because it
determines endpoint shapes) and, if account creation / reset / member provisioning are to be
built at all, **D-08, D-10, D-11, D-17**.

In addition, the approved migration plan for `account_status` (audit §8.3 Stage 1-2) must be
reviewed **after being applied to a disposable copy** of the database identified in D-01, never
against that database itself.

The adoption table above records the answers; the signature block below is retired in its favor.
