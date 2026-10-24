# CISC House Hub — Coding Standards

**Status:** Planning draft  
**Applies to:** All code in `backend/`, `frontend/web/`, `frontend/desktop/`, `frontend/mobile/`, and `docs/`.  
**Related documents:** `constraints.md`, `workflow.md`, `git-version-control.md`, `logo-branding.md`

Formatting is enforced by tools (Laravel Pint, ESLint + Prettier) — this document covers conventions tools cannot enforce.

# 1. General Principles

1. **Readability first.** Write code for the next teammate, not for the compiler.
2. **One behavior per place.** Business rules live in Laravel only; clients display and collect, they never calculate rankings, validate house eligibility, or enforce permissions as the source of truth.
3. **Small, explicit changes.** A diff should do one thing (one feature, one fix, one refactor).
4. **No dead code, no commented-out blocks.** Delete it; git remembers.
5. **Comments explain *why*, not *what*.** TODO comments must include an issue/traceability reference (e.g., `// TODO(#12): …`).
6. **Fail loudly in development, safely in production.** Never expose stack traces, SQL, or secrets in API responses.
7. **Consistency beats personal preference.** Match the surrounding code style.

# 2. Naming Conventions

| **Context** | **Convention** | **Example** |
|-------------|----------------|-------------|
| PHP classes / files | `StudlyCaps`, PSR-4, one class per file, file matches class | `app/Http/Controllers/Api/V1/AttendanceController.php` |
| PHP methods / variables | `camelCase`, verbs | `recordAttendance()`, `$checkedInAt` |
| TS/React components | `StudlyCaps`, file named after component | `HouseCard.tsx` |
| TS functions / variables | `camelCase` | `useStudentList()`, `totalPoints` |
| TS types / interfaces | `StudlyCaps`, no `I` prefix | `StudentSummary`, `AttendanceResult` |
| Constants | `UPPER_SNAKE_CASE` | `MAX_PAGE_SIZE` |
| Database (tables/columns) | `snake_case`, tables plural, columns singular | `house_assignments.ended_at` |
| Enum values | `lower_snake_case` | `qr_geofence`, `house_officer` |
| API routes | plural nouns, kebab-case segments | `/api/v1/point-awards` |
| Git branches | see `git-version-control.md` | `feature/t3-qr-attendance` |
| Booleans | `is_/has_/can_` prefix in code; DB uses `is_active`, `voided_at IS NOT NULL` patterns | `isPinned` |

# 3. Backend Standards (PHP / Laravel)

## 3.1 Structure

- Follow the layering in `backend.md` §16: controllers stay thin; validation in **Form Requests**; authorization in **Policies/Gates**; reusable business logic in **Services**; output shaping in **API Resources**.
- Controllers under `app/Http/Controllers/Api/V1/` — version everything.
- Query logic that is shared (rankings, membership counts, report aggregates) belongs in a Service or query builder scope, never copy-pasted.

## 3.2 Rules

1. Every write endpoint uses a Form Request with explicit rules; `$validated` (or `only()`) input is the **only** data passed to models — no mass assignment from `$request->all()`.
2. Every protected endpoint has a Policy check; middleware role checks are coarse gates, Policies are the authority.
3. Multi-step mutations (transfers, attendance recording, point voids) run inside a DB transaction.
4. Enum-like values map to PHP backed enums matching the PostgreSQL enum values exactly.
5. Throw Laravel HTTP exceptions (`NotFoundHttpException`, `AccessDeniedHttpException`, `ConflictHttpException`) so error shape stays consistent; return 409 for conflicts like duplicate attendance, 422 for validation.
6. Audit-logged actions are logged in one place (a service or model event listener), never ad-hoc per controller.
7. Timestamps: store UTC; serialize ISO-8601 with offset. Never convert timezones in the backend.
8. No raw SQL in controllers; if needed, keep it in a Service with bound parameters.
9. Queue anything that delays a response (notifications, reminders, bulk report generation) once enabled; until then keep endpoints synchronous and simple.

# 4. Frontend Standards (React / TypeScript)

## 4.1 Structure

- Feature-first folders per `web.md` §8.1 (`features/students/`, `features/attendance/`, …). A feature owns its screens, forms, hooks, and Zod schemas.
- `src/api/generated/` is machine-generated — **never edit by hand**; regenerate from OpenAPI in CI.
- Shared UI primitives live in `components/ui/` (shadcn/ui); cross-feature pieces in `components/shared/`.

## 4.2 Rules

1. `strict: true` in `tsconfig`; no `any` without an inline justifying comment; prefer generated types over handwritten ones.
2. Function components with hooks only; no class components.
3. Server state via TanStack Query; do not mirror server data into local `useState`. Define query keys in `api/query-keys.ts`.
4. After a successful mutation, invalidate the related queries (lists, counters, rankings) — stale numbers on a dashboard are a defect.
5. Forms use React Hook Form + Zod resolvers; client validation mirrors backend rules but never replaces them.
6. Every remote screen handles four states explicitly: **loading, empty, error, success**.
7. Route guards are UX only; assume the API can always respond 401/403 and handle it.
8. Dates are displayed via the shared `lib/dates.ts` helper in Asia/Manila; no ad-hoc `toLocaleString` scattered in components.
9. Accessibility: use shadcn/ui primitives; every interactive element is keyboard reachable with a visible focus state; images carry meaningful `alt` text (logo rules in `logo-branding.md` §7).
10. House colors and logos are referenced through the central branding module (see `logo-branding.md`), never hardcoded hex or image URLs inline.

# 5. Database Standards

- Schema changes ship only as Laravel migrations (and mirrored notes into `docs/db setup initial schema.text` lineage); never edit production schema by hand.
- Every table gets timestamps except pure append-only log/join tables where the doc schema intentionally omits them.
- Constraints first: uniqueness, CHECK, and FK rules live in PostgreSQL; application checks are the friendly layer, not the guarantee.
- Delete behavior is declared explicitly on every FK (`ON DELETE CASCADE` / `RESTRICT` / `SET NULL`) — no implicit defaults.
- Index the documented filter columns (event dates/status, student name/number, house assignments); drop unused indexes introduced by experiments.
- Seed data (the three houses with their brand colors) is idempotent.

# 6. API Design Standards

- JSON only; resource names plural; verbs are HTTP methods, not URLs (`PATCH /students/{id}`, not `/updateStudent`).
- Pagination metadata on every collection (`page`, `per_page`, `total`); default `per_page` ≤ 50 **[TO CONFIRM exact cap]**.
- Filtering/sorting parameters documented in OpenAPI before a client consumes them.
- Errors return the shared envelope: `message` + `errors` map for 422; no duplicate ad-hoc shapes.
- Adding fields is non-breaking; renaming/removing requires a version bump and migration plan.

# 7. Logging and Audit Standards

- Log levels: `error` for failures needing action, `warning` for anomalies, `info` for lifecycle events; never log credentials, tokens, or full request bodies containing personal data.
- Critical administrative actions (transfers, attendance corrections, point voids, role changes) must produce `audit_logs` entries with actor, action, entity, old/new values, timestamp, IP, and client platform.
- Audit writes are mandatory-path code: if the audit insert fails, the transaction fails.

# 8. Testing Standards

- New backend logic ships with tests in the same PR: unit for calculations/rules, feature for endpoints, negative authorization tests per role.
- Naming: `test_<behavior>` (PHPUnit) or `it("<behavior>")` (Pest); feature tests named for the endpoint/scenario, e.g. `AttendanceDuplicateRejectionTest`.
- Frontend: component tests for forms/filters/error states with Testing Library (query by role/text, not by test-id everywhere); Playwright for the six minimum E2E workflows in `web.md` §10.
- Tests never hit the public internet; factories/seeders provide data; each test cleans up its state.
- A failing CI pipeline blocks merge — no `--no-verify`, no flaky-test re-run-and-forget (retries must be fixed or documented).

# 9. Documentation and Comment Standards

- Markdown docs live in `docs/`; one topic per file; planning status and **[TO CONFIRM]** markers kept current.
- Code doc blocks: PHPDoc on non-trivial public methods/classes; TS uses types as documentation — JSDoc only for hooks/util contracts and caveats.
- Every requirement ID (B3, D1/D2, T1–T5, etc.) touched by a feature must appear in the PR description and, where practical, in a test name or comment for traceability.
