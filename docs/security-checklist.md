# Security Checklist

Tracks the controls required by `docs/backend docu/backend.md` §7 and the
kickoff rules, with current status. Legend: ✅ done · 🟡 partial / foundation
only · ⬜ not started (scheduled phase).

## 1. Authentication (Sanctum)

- ✅ Sanctum installed and configured; `statefulApi()` enabled for the SPA
  cookie/session flow (Phase 1).
- ✅ `SANCTUM_STATEFUL_DOMAINS`, `SESSION_DOMAIN`, `CORS_ALLOWED_ORIGINS`
  driven by `.env`, with sane local dev values and documented in `.env.example`.
- ✅ `HasApiTokens` on the `User` model for future desktop/mobile token clients.
- ✅ Login / logout / current-user endpoints implemented (Phase 2):
  `POST /api/v1/auth/login`, `POST /api/v1/auth/logout`, `GET /api/v1/auth/me`.
  Passwords verified against `password_hash` (bcrypt via the `hashed` cast);
  deactivated accounts cannot log in; uniform 401 never reveals whether an
  email exists. Verified live through the full Sanctum CSRF + session flow.
- ✅ Rate limiting on login: `throttle:login` — 5 attempts/min per
  email+IP (`AppServiceProvider`); covered by `LoginTest::test_login_is_rate_limited`.
- ⬜ Password reset + change-password endpoints (Phase 2 follow-up or 3).
- ⬜ Decide and document the token flow for desktop/mobile (open decision).

## 2. Authorization (least privilege)

- ✅ Architecture rule documented: Laravel enforces every sensitive operation
  server-side; frontend guards are UX only (`architecture.md`, `README.md`).
- ✅ Roles fixed by `docs/project docu/constraints.md` §3 as the PostgreSQL
  `user_role` enum: `admin`, `house_officer`, `faculty`, `student` (display:
  Administrator, House Officer, Faculty, Student). New roles require a schema
  migration and adviser sign-off.
- ✅ Roles implemented as the PG enum + PHP backed enum `App\Enums\UserRole`
  (no separate roles tables by schema design; values are the single source).
- ✅ `UserPolicy` with **negative** authorization tests per role
  (`UsersAccessTest`: admin 200; officer/faculty/student 403; guest 401).
- ✅ `StudentPolicy`, `HousePolicy`, `HouseAssignmentPolicy` (Phase 3),
  `EventPolicy`, `AttendancePolicy` (Phase 4), `PointRulePolicy`,
  `PointAwardPolicy` (Phase 5), `AnnouncementPolicy`,
  `NotificationPolicy` (Phase 6) and `AuditLogPolicy` (Phase 7) with negative
  per-role authorization tests (`StudentAccessTest`, `HouseManagementTest`,
  `HouseAssignmentTest`, `EventManagementTest`, `AttendanceManualTest`,
  `QrCheckInTest`, `PointRuleTest`, `PointAwardTest`, `RankingTest`,
  `AnnouncementTest`, `NotificationTest`, `MembershipReportTest`,
  `AttendanceReportTest`, `AuditLogAccessTest`). Report access is a single
  `viewReports` Gate (admin/officer/faculty; students denied) enforced in the
  report Form Requests' `authorize()`, with officers confined to their own
  house — a foreign `house_id` filter is 403, not a silent narrowing (§7.2
  "scoped reports"). `AuditLogPolicy` is administrator-only.
- ✅ Server-derived actor identity: never trust client `user_id`, `role`,
  `house_id`, or `recorded_by` — Form Request `authorize()` + policies resolve
  the actor from the session; assignment/transfer records `assigned_by` from the
  authenticated user (Phase 3); attendance `house_id` is derived from the
  student's active assignment and manual `recorded_by` from the session, never
  the payload (Phase 4); point awards record `awarded_by`/`voided_by` from the
  session and officers are confined to their own house by the parameter policy
  (Phase 5); announcement `author_id`, audience and notification recipients
  are derived server-side from roles and active assignments — never from the
  payload, and the inbox is hard-scoped to its owner (Phase 6).
- ✅ QR check-in is validated entirely server-side (`QrTokenService`
  + `AttendanceService`, Phase 4): rotating HMAC window tokens keyed by the
  event's `qr_secret` (which never leaves the backend and is never serialized),
  short-lived (10–300 s rotation, one-window skew), single-use enforced
  (per-student window redemption + `UNIQUE(event_id, student_id)`), and
  rate-limited (`throttle:check-in`, 10/min per user+IP). Expired, malformed,
  reused and unauthorized submissions are each covered by tests; every attempt
  is traced in `attendance_attempts` with its `reject_reason` (AC-4).
- ✅ No location is collected or stored for check-in: the geofence was removed, so the app no longer asks for location (constraints.md §5).

## 3. Input validation

- ✅ Foundation: API returns a consistent `{ message, errors }` envelope for
  failures, including 404 handling for `api/*` JSON requests.
- ✅ Form Requests on every write endpoint, only `$request->validated()`
  passed to models: `LoginRequest`, `Store/UpdateStudentRequest`,
  `Store/UpdateHouseRequest`, `AssignHouseRequest` (Phases 2–3),
  `Store/UpdateEventRequest`, `UpdateEventStatusRequest`,
  `RecordAttendanceRequest`, `QrCheckInRequest` (Phase 4),
  `Store/UpdatePointRuleRequest`, `StorePointAwardRequest`,
  `VoidPointAwardRequest` (Phase 5),
  `Store/UpdateAnnouncementRequest`, `MarkNotificationReadRequest` (Phase 6).
  The Phase 7 report endpoints are reads but still route through Form Requests
  (`MembershipReportRequest`, `AttendanceReportRequest`) that carry the
  `viewReports` authorization check and the bounded-window filter rules
  (attendance range ≤ 365 days, default last 30; `house_id` bounded to the
  SMALLINT domain before the `exists` lookup so an out-of-range value is a
  clean 422 rather than a driver error).
- ⬜ Explicit policy for unknown request fields (documented in
  `api-guidelines.md`: ignored, never forwarded to SQL).
- ✅ Mass assignment protection is the Laravel default (`$fillable`); enforced
  in code review.

## 4. Database integrity

- ✅ PostgreSQL 17 running; dev DB `cisc_house_hub` and test DB
  `cisc_house_hub_test` owned by the least-privilege `cisc_app` role rather
  than a superuser.
- ✅ Full approved schema shipped as migrations (Phase 2): native PG enum
  types, foreign keys with declared delete behavior, unique constraints,
  partial unique indexes, CHECK constraints, `updated_at` triggers,
  `house_rankings` view, append-only `audit_logs` trigger.
- ✅ One-active-assignment partial unique index; `UNIQUE(event_id, student_id)`
  attendance constraint — both violated-and-asserted in `SchemaIntegrityTest`.
- ✅ Transactions: house transfer/assign, every attendance write (manual,
  QR check-in, correction), every point ledger write (award, void, rule
  create/update) and the announcement lifecycle (create/update/publish +
  fan-out/archive) run inside `DB::transaction()` with their audit
  entry (Phases 3–6, `HouseAssignmentService`/`AttendanceService`/
  `PointService`/`AnnouncementService`); voids and publish/archive take a
  `FOR UPDATE` row lock so concurrent transitions return 409 instead of
  corrupting history.
- ✅ Append-only `audit_logs` trigger verified (UPDATE **and** DELETE raise
  `audit_logs is append-only`). Writes funnel through one `AuditLogger` service
  (Phases 3–6): `house.assign`/`house.transfer`, `student.*`, `house.*`,
  `event.*`, `attendance.*` (manual, checkin, delete), `point.*`
  (award, void) / `point_rule.*` and `announcement.*`
  (create, update, publish, archive) actions recorded
  inside the same transaction; more actions added per module.
- ⬜ QR token generation is implemented and tested; formal penetration review
  of the replay surface deferred to Phase 8 hardening.

## 5. Secrets and configuration

- ✅ `.env` files are git-ignored (verified with `git check-ignore`); only
  `.env.example` is tracked. No credentials, keys, or tokens committed.
- ✅ `VITE_*` documented as public build-time values; no secrets in the
  frontend bundle path.
- ✅ `APP_KEY` generated locally, never shared or committed.
- ⚠️ **Local dev credentials** (`cisc_app_dev`, test DB password) currently sit
  in `phpunit.xml` and `.env` for convenience on this machine. These are
  throwaway local values and **must be replaced** with environment-provided
  secrets before any shared/production use (Phase 8 follow-up): Docker
  Compose now reads them from `.env` (`env_file`) so no credential is
  baked into an image, but the committed `phpunit.xml` still hardcodes the
  test DB password — read it from an env var/CI secret before UAT.
- ⬜ Rotate any credential that has ever been exposed; keep production secrets
  out of images and source control (Phase 8).

## 6. Transport & headers

- 🟡 HTTPS Nginx config authored (`infra/nginx/default.conf` TLS block,
  HSTS header, redirect from HTTP); **commented-out pending a certificate
  and a running Docker environment to verify live** (Phase 8).
- ✅ CORS restricted to an explicit allow-list with `supports_credentials`
  (not `*`) — `backend/config/cors.php`.
- 🟡 Secure/SameSite cookies in production (`SESSION_SECURE_COOKIE=true`),
  HSTS and security headers (`X-Content-Type-Options`, `X-Frame-Options`,
  `Referrer-Policy`) authored in the Nginx config — not yet exercised
  because Docker is not live on this machine.

## 7. Error handling & information exposure

- ✅ `bootstrap/app.php` returns a generic JSON error and hides internals when
  `APP_DEBUG=false`; verbose traces only in local debug.
- 🟡 `docker-compose.yml` propagates `APP_ENV` and `APP_DEBUG` from the
  host `.env`; Nginx config denies hidden files (`/.env`, `/.htaccess`); a
  boot guard asserting `APP_DEBUG=false` in production remains to be
  scripted (Phase 8 follow-up once Docker is live).

## 8. Privacy & auditing

- ✅ Only non-sensitive metadata exposed by the public `/api/v1/health`.
- ✅ Minimum-visible student data per role: `StudentPolicy` scopes reads so a
  house officer only sees students in their own house and a student account only
  sees its own profile (`StudentResource`); data-exposure review continues per
  module.
- ✅ Audit records for critical admin actions — transfers/assignments,
  student/house writes, event lifecycle changes, manual attendance, QR
  check-ins and corrections (Phases 3–4), point awards/voids plus rule
  maintenance (Phase 5), and announcement create/update/publish/archive
  (Phase 6) are logged; the trail is now readable through the admin-only
  `GET /api/v1/audit-logs` endpoints (Phase 7). No
  passwords or tokens are ever written to `audit_logs`.

## 9. Backup & recovery

- 🟡 Documented backup, restore and migration-rollback procedure authored
  (`infra/backup-restore.md`); live rehearsal deferred until the Docker
  environment runs (or a shared PostgreSQL instance is available for a
  dry-run restore + full test suite pass).

## Open decisions that affect security (need stakeholder confirmation)

1. Permission matrix per role (role names themselves are fixed by
   `constraints.md` §3; exact allowed actions still need adviser confirmation).
   Phase 3 ships student/house writes and house assignment/transfer as
   **administrator-only**; whether house officers may assign into their own
   house is pending this matrix. Phase 4 lets officers create/update only
   events pinned to **their own house** (and only those they created) and
   record manual attendance for their own house — both may widen once the
   matrix is confirmed. Phase 5 applies the same officer scope to points:
   awards and voids are confined to the officer's own house; rules are
   administrator-only. Phase 6 extends it to content: officers may author,
   edit, publish and archive only announcements pinned to their own house
   (general all-house items and every audience list stay admin-only). Phase 7
   applies the report scope of §7.2: administrators see the whole roll, house
   officers only their own house, faculty the approved aggregate views, and
   students no report endpoint at all (they use their own-profile reads).
   Whether officers may also read the audit trail is a separate open decision
   (see #8).
2. Registration policy: self-service vs administrator-managed accounts.
3. Authentication split for desktop/mobile (token lifetimes, refresh, storage).
4. QR workflow specifics — **implemented in Phase 4 with a chosen design**
   (rotating HMAC window tokens, 10–300 s per-event rotation, one-window skew,
   student scans their own check-in, per-student single use + unique
   attendance guard); needs stakeholder sign-off to freeze.
5. Primary-key strategy: the schema uses identity integers; the kickoff prompt
   mentioned UUIDs. Confirm which to standardize on before migrations.
6. Point rules and approval flow — **implemented in Phase 5 with a chosen
   design** (admin-maintained rules; append-only ledger where corrections are
   complete voids, officers scoped to their own house; rankings derived from
   the `house_rankings` view per AC-5); a multi-step award *approval* workflow
   (award pending → second-person sign-off) is not in the approved schema and
   would need stakeholder + adviser confirmation.
7. Notification delivery channels — **in-app only is implemented in Phase 6**
   (`notifications` table + owner-scoped inbox + hourly reminder command);
   email/SMS/push out-of-app channels require stakeholder approval and are
   not in the approved schema.
8. Audit-trail read audience — **administrator-only is implemented in
   Phase 7** (`AuditLogPolicy::viewAny`/`view` return true for admins only).
   The §7.2 matrix allows officers to view audit logs "only if explicitly
   permitted", but no such permission has been granted, so officers, faculty
   and students are denied. Widening officer access requires a documented
   stakeholder decision on which actions/houses an officer may see.
9. Report window bounds — Phase 7 caps the attendance report at a 365-day
   range with a 30-day default (NFR §9 "avoid unbounded reports"). The exact
   maximum and whether membership reports should also carry a date bound are
   **[TO CONFIRM]** with the adviser.
