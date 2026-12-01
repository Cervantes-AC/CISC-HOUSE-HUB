# Architecture

This document describes the **implemented** architecture. The approved design
and scope live in `docs/backend docu/backend.md` and `docs/web docu/web.md`,
which remain the source of truth. Project-wide binding standards live in
`docs/project docu/` (`constraints.md`, `coding-standards.md`, `workflow.md`,
`git-version-control.md`, `logo-branding.md`) and take precedence wherever
this document is less specific.

## 1. System overview

```
Browser (React web)  ──┐
Desktop client (future)─┼── HTTPS/JSON ──> Laravel REST API (/api/v1) ──> PostgreSQL
Mobile client (future) ┘                         │
                                                 ├── Authentication (Sanctum)
                                                 ├── Validation (Form Requests)
                                                 ├── Authorization (Policies/Gates)
                                                 ├── Business rules (Services/Models)
                                                 └── Audit logging
```

One shared backend enforces the same business rules and permissions for every
client. Hiding UI controls is never treated as authorization.

## 2. Repository layout (implemented)

```
backend/            Laravel 12 application (PHP 8.2, PostgreSQL)
  bootstrap/app.php   API prefix (api/v1), Sanctum stateful API, JSON error envelope
  app/Support/        ApiResponse — single source of the response envelope
  app/Enums/          Backed enums mirroring the PostgreSQL enum types exactly
  app/Http/Controllers/Api/V1/   Versioned HTTP handlers (thin)
  app/Http/Requests/Api/V1/      Form Requests (validation + authorize())
  app/Http/Resources/            Response shaping (API Resources)
  app/Models/                    Eloquent models
  app/Policies/                  Resource-level authorization
  app/Services/                  Business rules (HouseAssignmentService, AttendanceService, QrTokenService, PointService, NotificationService, AnnouncementService, ReportService, AuditLogger)
  database/migrations            Full approved schema (raw SQL, native PG features)
  routes/api.php                 All v1 routes
  tests/Feature/Api/             HTTP/authorization tests
  tests/Feature/Database/        Schema-integrity tests (constraints.md §4 rules)
frontend/web/        React 19 + Vite 6 + TypeScript SPA
  src/lib/            api.ts (fetch client), api-types.ts (envelope types), utils.ts
  src/features/       Feature-scoped API hooks and state (TanStack Query)
  src/pages/          Route screens
  src/components/     Shared UI (AppLayout; shadcn/ui components added in Phase 7)
  src/routes/         React Router configuration
  src/test/           Vitest setup and component tests
docs/                Planning documents and these engineering docs
infra/               Docker Compose + Nginx + backup procedure (Phase 8)
  docker-compose.yml   Services: db (PG 17), app (PHP-FPM), web (Nginx)
  nginx/               Reverse proxy + SPA + security headers
  postgres/            Init SQL (test DB, UTC pinning)
  backup-restore.md    Documented dump/restore/rollback procedure
backend/
  Dockerfile           Multi-stage (composer → php:8.2-fpm-alpine)
  docker/php.ini       OPcache, upload limits, display_errors=Off
```

Note: `frontend/desktop` and `frontend/mobile` are reserved for the
future clients; they consume the same API.

## 3. Backend layering

| Layer | Responsibility | Rule |
| --- | --- | --- |
| Controller (`Api/V1`) | Parse HTTP request, dispatch to service/form request, return a resource | No business rules inline |
| Form Request | Validation rules **and** the authorization check for the action | Never trust client-supplied ids/roles |
| Policy / Gate | Resource-level authorization | Enforced server-side on every request |
| Service / domain method | Reusable business rules (transfers, rankings, QR validation) | Single place per rule; no duplication |
| Model / Eloquent relation | Persistence and relationship integrity | Prefer Eloquent over raw SQL |
| API Resource | Consistent output shape | No query logic in resources |

Phase 2 implements authentication and the admin user directory through these
layers (`AuthController` + `LoginRequest` + `UserPolicy`). Phase 3 implements
students, houses and the assignment/transfer workflow through the same layers
(`StudentController`/`HouseController`/`HouseAssignmentController` + their Form
Requests + `StudentPolicy`/`HousePolicy`/`HouseAssignmentPolicy`, with the transactional transfer/audit in `HouseAssignmentService` + `AuditLogger`). Phase 4 implements
events and attendance through the same layers (`EventController`/
`AttendanceController` + Form Requests + `EventPolicy`/`AttendancePolicy`),
with the rotating-token math in `QrTokenService` and the transactional
manual/QR check-in + attempt tracing + audit in `AttendanceService`. Phase 5
implements points and rankings through the same layers (`PointRuleController`/
`PointAwardController`/`RankingController` + Form Requests +
`PointRulePolicy`/`PointAwardPolicy`), with the append-only ledger writes
(award / void with complete reversal data) and their audit entries committed
atomically in `PointService`; standings are read straight from the derived
`house_rankings` view, never stored ad hoc (AC-5). Phase 6 implements
announcements and notifications through the same layers
(`AnnouncementController`/`NotificationController` + Form Requests +
`AnnouncementPolicy`/`NotificationPolicy`), with the draft → publish →
archive lifecycle, its audit entries and the in-app notification fan-out
committed in one transaction in `AnnouncementService` +
`NotificationService`; the same service also delivers reminders from the
hourly `notifications:event-reminders` scheduler command, and event
scheduling/point awards fan out from their own transactions. Phase 7
implements the read-only reports and audit-log endpoints through the same
layers (`ReportController`/`AuditLogController` + `MembershipReportRequest`/
`AttendanceReportRequest` + `AuditLogPolicy` and the `viewReports` Gate),
with the bounded aggregations derived at query time in `ReportService` —
no new write path, so reports always mirror the audited source tables
rather than a cached rollup.

## 4. Frontend architecture

- **Auth:** `AuthProvider` context (`src/features/auth/`) checks session on
  mount via `GET /v1/auth/me` and exposes `login`/`logout`. Sanctum CSRF is
  fetched lazily before the first stateful request (401/419 retry handled).
  `ProtectedRoute` guards routes: redirects unauthenticated users to `/login`
  and optionally restricts by role (UX only — Laravel is the security boundary).
- **API client:** `openapi-fetch` typed from the Scramble `api.json`
  (`src/api/client.ts` + generated `schema.d.ts`); regenerate with
  `npm run generate:api` after backend changes.
- **Server state** is owned by TanStack Query (`src/features/**` hooks and
  in-page `useQuery`). No data is duplicated into client-only stores.
- **Routing** uses React Router v7 with a shared `AppLayout` (role-aware
  sidebar, mobile-first). Feature routes added per module.
- **Shared state components:** `DataState` renders loading, error, empty,
  and success uniformly — every list/detail page uses it.
- **Charts:** Recharts (bar chart) on the dashboard for house rankings;
  selected over Chart.js for its React-native API.
- **State coverage:** every integrated screen must render loading, empty,
  success, validation-error, and failure states (see `web.md`).
- **Layout** is mobile-first and must remain usable from 360 px to desktop.

## 5. Time handling

Timestamps are stored as `timestamptz` in **UTC** (Laravel `APP_TIMEZONE=UTC`).
Because a locally hosted PostgreSQL session otherwise inherits the server
timezone (Asia/Manila) while Laravel writes offset-less timestamps, every
pgsql connection pins its session to UTC (`SET TIME ZONE 'UTC'`,
`AppServiceProvider`) — otherwise `timestamptz` values land 8 hours off and
window comparisons (check-in times) break.

The pin is registered on **two** events, and the second one is not redundant:
`ConnectionEstablished` alone silently fails to run. `DatabaseManager`
dispatches it once, at the moment the PDO handle is created, and with
`SESSION_DRIVER`/`CACHE_STORE` set to `database` the store opens that
connection during an earlier bootstrapper — before `AppServiceProvider::boot()`
has had a chance to subscribe. The event then fires into an empty listener list,
the session stays on the server timezone, and **every** write on that
connection is 8 hours off. `StatementPrepared` is dispatched from
`Connection::run()` immediately before each statement, so it also covers a
connection that was already alive; the handler pins at most once per connection
object, which keeps the cost per connection rather than per query. Do not
simplify this back to a single `ConnectionEstablished` listener — that is the
shape that shipped broken. Verifiable with `SELECT now()`, which must report
`+00` from any Laravel-driven path.

The client formats stored instants for humans in **Asia/Manila** using `Intl`
with an explicit `timeZone`. The `/api/v1/health` payload returns an ISO-8601
instant plus the display timezone so this convention is verifiable end to end.

## 6. Roles

Roles are the PostgreSQL `user_role` enum values, fixed by
`docs/project docu/constraints.md` §3: **`admin`, `house_officer`, `faculty`,
`student`** (display names: Administrator, House Officer, Faculty, Student).
New roles require a schema migration and adviser sign-off. `house_officer`
accounts must carry an `officer_house_id` (CHECK constraint).

## 7. Data model

The approved schema is `docs/db setup initial schema.text`. Since Phase 2 it
**ships as Laravel migrations** (`backend/database/migrations`, raw SQL to
preserve native PG features) with integrity tests in
`tests/Feature/Database/SchemaIntegrityTest.php`. Enforced invariants (full
list in `constraints.md` §4):

- Official houses are exactly Java, Python, Perl.
- At most **one active** `house_assignments` row per student
  (PostgreSQL partial unique index on `student_id WHERE ended_at IS NULL`);
  transfers close the previous row instead of deleting history.
- `attendance` is unique per `(event_id, student_id)`.
- Point totals/rankings derive only from non-voided `point_awards`.
- `audit_logs` is append-only (DB trigger blocks UPDATE/DELETE).
- Transfers, attendance writes, and point corrections run inside transactions.

> The schema file uses identity `BIGINT`/`SMALLINT` primary keys rather than
> UUIDs. This deviates from the kickoff prompt's "use UUIDs where appropriate"
> and is flagged as an **open decision** (`docs/security-checklist.md` §5).

## 8. Cross-cutting concerns

- **Auth:** Laravel Sanctum. SPA cookie/session flow for the web client; token
  flow for desktop/mobile (to be confirmed).
- **Audit:** critical writes funnel through one `App\Services\AuditLogger` into
  the append-only `audit_logs` table, inside the same transaction as the change
  (from Phase 3: assignments/transfers, student and house mutations; from
  Phase 4: event create/update/status/delete, manual attendance,
  QR check-ins and corrections; from Phase 5: point rule create/update,
  point awards and voids; from Phase 6: announcement
  create/update/publish/archive). Phase 7 adds no new audited write — it
  exposes the read side of this trail through the admin-only
  `GET /audit-logs` endpoints.
- **Docs:** Scramble generates the OpenAPI 3 document at `/api/docs` and
  `/api/docs.json`.
- **Config:** all environment-specific values and secrets come from `.env`
  (never committed); `VITE_*` values are public by definition.
- **Testing:** PHPUnit on a dedicated PostgreSQL test database so real
  constraints are exercised; Vitest + Testing Library for components;
  Playwright for end-to-end flows in Phase 8.
- **Quality tooling (mandatory):** Laravel Pint (backend), ESLint + Prettier
  (web) — per `constraints.md` §2.
- **Charts:** exactly one library (Recharts **or** Chart.js) — not yet picked;
  open **[TO CONFIRM]** item tracked in `constraints.md` §9.

## 9. Local development environment status

`constraints.md` §2/§6 mandate **Docker Compose for local development**
(environment parity). Phase 8 authors the Compose stack
(`infra/docker-compose.yml`, `backend/Dockerfile`, Nginx and PostgreSQL
configs) so `docker compose up` is the ready command once Docker is
installed on the development machine. Current native setup (XAMPP PHP
8.2 + local PostgreSQL 17) remains the primary development path because
Docker Desktop is not yet available on this machine — a **documented
deviation**, not a decision to drop Docker. All configuration is
env-var driven, so switching to Compose introduces no code changes.
**[TO CONFIRM] with the adviser whether Docker must be introduced before
UAT/testing week.**
