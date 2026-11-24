# CISC House Management System — Web Frontend Planning Documentation

**Status:** Planning draft  
**Frontend:** React 19 + Vite + TypeScript  
**API integration:** REST/JSON via typed OpenAPI client  
**Deployment proposal:** Multi-stage Node build + Nginx static hosting  
**Scope:** Web frontend only; Laravel backend is documented separately in `backend.md`.

> Sections 1–16 below are the original planning text. The web client has since been built; **the section "Implementation status (verified 2026-11-25)" immediately below describes what actually exists** and takes precedence where the two differ. Details requiring stakeholder confirmation are marked **[TO CONFIRM]**.

# Implementation status (verified 2026-11-25)

Source of truth: `frontend/web/`. Everything here was checked against the running app and the backend route list (`php artisan route:list`), not inferred from the plan.

## Stack as built

React 19, Vite, TypeScript, React Router 7, TanStack Query, React Hook Form + Zod, Tailwind CSS 4 with in-repo components (`src/components/ui/`, **not** shadcn/ui), Recharts, `motion`, `qrcode.react`, `openapi-fetch` typed client (`src/api/client.ts`), Vitest + Testing Library, Playwright + axe. Maps (Leaflet) were not built.

## Routes and access

Route guards (`src/routes/AppRoutes.tsx`) only decide what the UI offers. Laravel policies remain the security boundary.

| Route | Roles allowed by the guard |
| --- | --- |
| `/dashboard`, `/houses`, `/events`, `/attendance`, `/rankings`, `/points`, `/announcements`, `/notifications` | any signed-in user |
| `/students` | admin, house_officer, faculty (mirrors `StudentPolicy::viewAny`; students are redirected to `/access-denied`) |
| `/reports` | admin, house_officer, faculty |
| `/check-in` | student only (mirrors `AttendancePolicy::checkIn`) |
| `/users`, `/audit-logs` | admin |

Public: `/` (landing, live public standings), `/login`, `/register`, `/forgot-password`, `/reset-password`, `/privacy`, `/terms`.

## Authentication

Sanctum **SPA cookie** flow: `GET /sanctum/csrf-cookie`, then `X-XSRF-TOKEN` echoed on writes, one automatic retry on 419. The desktop personal-access-token endpoints (`/desktop/auth/*`) and the mobile `/auth/token` flow are not used by the web client. A 401 on any non-auth request dispatches `cisc:session-expired`; the provider clears the user and query cache, the guard redirects to `/login` with the original path preserved, and the login page shows a one-time "session expired" notice. The browser must be opened on `http://localhost:5173` (not `127.0.0.1`): the backend `.env` sets `SESSION_DOMAIN=localhost`, and a `127.0.0.1` origin fails login with 419.

## API integration

Every module calls the shared backend; there are no mocked records and no client-side ranking, points or attendance math. Endpoints used: auth (`login`, `logout`, `me`, `register`, `forgot/reset-password`), `students` (+ `house-assignments`), `houses` (+ `houses/{id}/points`), `house-assignments`, `events` (+ `status`, `qr-token`, `attendance`, `attendance/summary`), `attendance/verify`, `attendance/{id}`, `point-awards` (+ `void`), `point-rules`, `rankings`, `announcements` (+ `publish`, `archive`), `notifications` (+ `mark-all-read`), `reports/membership`, `reports/attendance`, `audit-logs`, `users` (+ `approve`, `reject`, `suspend`, `reactivate`, `link-student-record`, `send-password-reset`), `public/houses`, `public/rankings`, `health`.

Backend routes the web client deliberately does not call: `DELETE /houses/{id}`, `POST/PATCH /houses` (house identity is fixed to Java/Python/Perl), `GET /house-assignments/{id}`, `DELETE /events/{id}` (cancellation goes through `PATCH /events/{id}/status`), and the desktop/mobile auth endpoints.

Cross-client behavior: all clients read the same database through the same API, so a record written by desktop or mobile appears in the web views after the next fetch (TanStack Query uses `staleTime: 60s`, so cached data is refetched on mount/focus only once it is older than a minute; the refresh button on each page forces an immediate refetch). There is no push/websocket channel, so an open web page does not update until it refetches. After web writes, `invalidateAfterWrite` refreshes the module key plus dependent `reports`/`rankings` keys.

## Houses page (changed 2026-11-25)

Each house card now shows live **rank and total points** (from `GET /rankings`) and **active member count** (from `GET /reports/membership`, `meta.houses`), plus a **Members** link to `/students?house=<id>`. Roster counts are fetched only for admin/officer/faculty; for a house officer the API scopes the report to their own house, so other houses show "—" rather than a guessed number. The Students page reads `?house=` to preselect its house filter.

## Design system

Shared primitives live in `src/components/ui/` (Table/TableShell, PageHeader, FilterBar, Segmented, Pagination, DataState with loading/empty/error, Banner, Dialog/ConfirmDialog, Skeleton, Surface, HouseMark/HouseBadge/HouseRibbon, ExportButton, StatValue). House colour comes from the house record / `src/lib/branding.ts`. `TableShell` is `position: relative` so `sr-only` cells cannot escape its horizontal scroll container and widen the page. Times render in Asia/Manila via `src/lib/format.ts`; storage is untouched.

## Tests actually run (2026-11-25)

| Check | Result |
| --- | --- |
| `npm run typecheck` | pass |
| `npm run lint` | pass |
| `npm test` (Vitest) | 11 files, 39 tests pass |
| `npm run build` | pass |
| `npx playwright test` against live backend + Vite | 9/9 pass (login, guards, audit/users filters, axe scans, 390px overflow) |
| 360px sweep, all 13 routes × admin / officer / faculty / student | no horizontal overflow, no console errors, no unexpected 4xx |
| Session expiry (cookie cleared, in-app navigation) | redirects to `/login` with notice |

The default Playwright test timeout was raised to 90 s (`playwright.config.ts`); `admin.spec.ts` needs ~40 s against the single-threaded `php artisan serve` and failed on the old 30 s default before any code change.

## Known limitations and open items

- Point awards/voids, event publishing, attendance writes and user-management writes were verified by unit/component tests and existing E2E coverage, **not** by new live mutations against the development database (to avoid adding rows to the append-only ledger and audit log).
- Real-device QR scanning (camera) and geolocation were not exercised; check-in is tested with mocked responses.
- No realtime updates across clients (see above).
- Reports expose membership and attendance only; there is no points report endpoint, so rankings/points are read from `/rankings` and `/point-awards`.
- `GET /houses` does not return member counts; the Houses page joins them from the reports endpoint as described above.
- This file's sections 1–16 below remain the original plan (including the shadcn/ui and `date-fns` choices that were not adopted).

# 1. Project Overview

## 1.1 Background

College house systems organize students into groups to encourage
participation, collaboration, healthy competition, and involvement in
academic and extracurricular activities. Manual management can lead to
inconsistent student records, difficult attendance monitoring,
inaccurate point calculations, delayed announcements, and time-consuming
report preparation.

The CISC House Management System is proposed as a centralized
application for managing the college’s house structure and activities.
It will support student records, house assignments, events, attendance,
points, rankings, announcements, reports, user permissions, and
administrative logs. A shared backend will keep data and business rules
consistent across web, desktop, and mobile clients.

## 1.2 General Objective

To develop a secure, centralized, multi-platform College House
Management System that improves the management of student records, house
assignments, events, attendance, points, rankings, and administrative
operations.

## 1.3 Specific Objectives

1.  Maintain accurate and searchable student records.

2.  Manage the Java, Python, and Perl college houses.

3.  Support authorized house assignments and transfers.

4.  Organize house events and track participation.

5.  Record attendance while preventing duplicate entries.

6.  Calculate house points and determine rankings.

7.  Generate reports and performance statistics.

8.  Manage user accounts, authentication, roles, and permissions.

9.  Publish announcements and provide event notifications.

10. Maintain an audit trail of important administrative actions.

11. Provide a shared API for web, desktop, and mobile clients.

12. Protect student information through access controls, validation, and
    secure data handling.

## 1.4 Scope

| **Area**       | **Included**                                                               | **Excluded**                                   |
|----------------|----------------------------------------------------------------------------|------------------------------------------------|
| Backend        | Laravel API, business logic, validation, authorization                     | Desktop/mobile UI implementation               |
| Database       | PostgreSQL schema, relationships, migrations                               | Infrastructure procurement                     |
| Web frontend   | React, TypeScript, routing, UI, API integration                            | Native desktop/mobile interfaces               |
| Authentication | Login, sessions/tokens, permissions, protected endpoints                   | Institutional SSO unless approved              |
| Core modules   | Students, houses, events, attendance, points, reports, announcements, logs | Unapproved extra modules                       |
| Deployment     | Docker, Nginx, environment and CI/CD planning                              | Production deployment before hosting selection |

## Proposed Web Frontend Stack

## 2.2 Web Frontend

| **Concern**      | **Technology**                     | **Purpose**                                      |
|------------------|------------------------------------|--------------------------------------------------|
| Framework        | React 19 + Vite + TypeScript       | Web application                                  |
| Routing          | React Router                       | Navigation and protected routes                  |
| Server state     | TanStack Query                     | Caching, pagination, loading and mutation states |
| Forms            | React Hook Form                    | Form state and submission                        |
| Validation       | Zod                                | Client-side validation                           |
| Styling          | Tailwind CSS                       | Responsive layouts                               |
| Components       | shadcn/ui                          | Accessible dialogs, tables, menus, inputs        |
| Maps             | Leaflet + OpenStreetMap (optional) | Venue selection if approved                      |
| QR code          | qrcode.react                       | Display QR codes; server validates attendance    |
| Charts           | Recharts or Chart.js               | Reports and dashboards; choose one initially     |
| API client       | openapi-typescript + openapi-fetch | Typed calls from OpenAPI                         |
| Dates            | date-fns and Intl                  | Formatting and Asia/Manila display               |
| Component tests  | Vitest + Testing Library           | Component/interaction testing                    |
| End-to-end tests | Playwright + @axe-core/playwright  | Main workflows and accessibility                 |
| Code quality     | ESLint + Prettier                  | Linting and formatting                           |
| Web server       | Nginx                              | Serve static build and route /api                |

Technology notes: Maps are optional. QR rendering does not secure
attendance by itself; Laravel validates every submission. Use one
charting library unless a concrete need justifies two. Store timestamps
consistently and display them in Asia/Manila time.

# 3. System Architecture

## 3.1 High-Level Architecture

CISC HOUSE MANAGEMENT SYSTEM  
  
Web Client Desktop Client Mobile Client  
React 19 Separate App Separate App  
\\ \| /  
+---------------+----------------+  
\|  
HTTPS / JSON API  
\|  
Laravel REST API  
\|  
+---------------------+---------------------+  
\| \| \|  
Authentication Business Logic Authorization  
and Sessions and Validation and Permissions  
\| \| \|  
+---------------------+---------------------+  
\|  
Eloquent ORM  
\|  
PostgreSQL  
\|  
Audit Logs / Reports / Queues

## 3.2 Responsibilities

- React web frontend: display screens, collect input, validate forms,
  call the API, and handle loading, empty, success, and error states.

- Laravel backend: authenticate users, enforce permissions, validate
  requests, apply business rules, calculate rankings, generate report
  data, and log important actions.

- PostgreSQL: store user accounts, student records, houses, assignments,
  events, attendance, point awards, announcements, notifications, and
  audit records.

Security rule: Hiding a button in React is not authorization. Laravel
must enforce permissions for every sensitive operation, including
requests sent directly to the API.

# 4. Web Frontend Functional Requirements

## 4.1 Student Records Management

Purpose: Maintain accurate and searchable student information.

**Web frontend requirements:**

- Searchable, paginated student table.

- Filters for course, year, house, and status.

- Details page/panel and add/edit forms.

- Confirmation before deactivation; show house assignment.

## 4.2 House Assignment and Management

Purpose: Manage Java, Python, and Perl house memberships.

**Web frontend requirements:**

- House cards, membership counts, and member lists.

- Assignment/transfer workflow and history.

- Confirmation before completing a transfer.

## 4.3 House Event Management

Purpose: Create and manage activities involving one or more houses.

**Web frontend requirements:**

- Calendar and list views, event forms, filters, and details.

- Show upcoming, completed, draft, and cancelled states.

- Confirm event cancellation.

## 4.4 Event Attendance Management

Purpose: Track student participation in house events.

**Web frontend requirements:**

- Attendance list and summary by event/house.

- Status indicators, filters, and correction workflow.

- QR result feedback and duplicate/expired-token errors.

## 4.5 House Points and Rankings

Purpose: Track approved points and calculate house standings.

**Web frontend requirements:**

- House standings, totals, and ranking table.

- Point-awarding form, history, and filters.

- Confirmation and authorization for corrections.

## 4.6 Reports and Analytics

Purpose: Summarize membership, participation, and house performance.

**Web frontend requirements:**

- Summary cards, membership/attendance charts, rankings, report filters.

- Clear empty states and approved export options.

## 4.7 User and Access Management

Purpose: Control access based on user roles and permissions.

**Web frontend requirements:**

- Login/logout, user search/details, role assignment and status
  controls.

- Permission-aware navigation and access-denied screens.

## 4.8 Multi-Platform Access

Purpose: Provide consistent access to data across web, desktop, and
mobile.

**Web frontend requirements:**

- Use shared API client and handle auth/loading/errors.

- Invalidate or refetch cached data after mutations.

- Support responsive browser layouts.

## 4.9 Notifications and Announcements

Purpose: Keep students, officers, and faculty informed.

**Web frontend requirements:**

- Announcement list/details, audience indicators, publish controls.

- Display relevant announcements and reminders.

## 4.10 Audit Trail and Activity Logs

Purpose: Track important changes and the authorized user who performed
them.

**Web frontend requirements:**

- Searchable logs filtered by actor, action, target, and date.

- Detail view for permitted users; avoid exposing secrets or unnecessary
  personal data.

# 8. Web Frontend Structure

## 8.1 Proposed Folder Structure

src/  
app/ (router/, providers/, layouts/)  
api/ (client.ts, generated/, query-keys.ts)  
components/ (ui/, shared/)  
features/  
auth/ dashboard/ students/ houses/ assignments/  
events/ attendance/ points/ rankings/ reports/  
users/ announcements/ notifications/ audit-logs/ settings/  
hooks/  
lib/ (dates.ts, permissions.ts, validation.ts)  
types/  
styles/  
tests/  
main.tsx

Keep business rules in Laravel. Frontend feature folders should group
screens, forms, API hooks, schemas, and feature-specific components.
Generated API types should not be manually edited.

## 8.2 Routing and Data Flow

13. User opens a route; React Router checks authentication state and
    route visibility.

14. TanStack Query requests data through the typed API client.

15. Laravel authenticates the request, validates inputs, and authorizes
    access.

16. Laravel applies business rules and queries PostgreSQL through
    Eloquent or query services.

17. The API returns data or a structured error.

18. TanStack Query updates cache state; the screen renders success,
    loading, empty, or error UI.

19. After mutations, invalidate relevant queries so tables, counters,
    and rankings refresh.

Route guards improve navigation but are not security boundaries. Backend
authorization remains mandatory.

# 9. Non-Functional Requirements

| **Category**    | **Planning requirement**                                                     | **Verification**                         |
|-----------------|------------------------------------------------------------------------------|------------------------------------------|
| Security        | Every sensitive endpoint has server-side authorization and validated inputs. | Negative authorization tests and review. |
| Performance     | Paginate lists, index common filters, avoid unbounded reports.               | Measure with representative data.        |
| Usability       | Consistent labels, feedback, confirmations, recoverable errors.              | Task-based user acceptance testing.      |
| Responsiveness  | Web UI usable from 360 px through desktop layouts.                           | Viewport tests and manual review.        |
| Accessibility   | Keyboard access, labels, contrast, focus states, meaningful errors.          | axe checks plus manual keyboard testing. |
| Maintainability | Feature-oriented frontend, Laravel boundaries, migrations and tests.         | Code review and CI.                      |
| Consistency     | All clients use same backend business rules.                                 | Cross-client API contract tests.         |
| Reliability     | Backups, restore procedure, transaction-safe operations.                     | Restore drill and failure tests.         |
| Privacy         | Only necessary student information shown to authorized roles.                | Permission and data exposure review.     |
| Time handling   | Store timestamps consistently and display Asia/Manila local time.            | Boundary tests for event windows.        |

# 10. Frontend Testing Strategy

## Component and interaction tests

- Use Vitest and Testing Library for forms, dialogs, filters, loading/error states, and permission-aware UI.
- Use Playwright for login and main end-to-end workflows.
- Run accessibility checks with `@axe-core/playwright`, supplemented by manual keyboard and focus checks.
- Test responsive layouts at mobile, tablet, and desktop widths.
- Test API error handling for 401, 403, 409, and 422 responses.

## Minimum end-to-end workflows

1. Administrator logs in and creates a student record.
2. Administrator assigns a student to Java and transfers the student to Perl; history remains and only one active assignment exists.
3. Officer creates an event and records attendance; duplicate attendance is rejected.
4. Authorized user awards points; house total and ranking update correctly.
5. Unauthorized user attempts to read or modify a restricted record; access is denied.
6. An administrative change appears in the audit log, visible only to permitted roles.

## CI quality gates

- Frontend type-check, lint, unit tests, and production build.
- API schema generation and frontend type-generation check.
- Playwright smoke test when CI supports it.
- Dependency/security checks appropriate to the environment.

# 11. Deployment Plan

## 11.1 Proposed Deployment

Browser  
\|  
\| HTTPS  
v  
Nginx  
\|-- / -\> React production build (static files)  
\|-- /api -\> Laravel application  
\|  
+--\> PostgreSQL (persistent volume)  
+--\> Queue worker (if enabled)  
+--\> Scheduler (if enabled)

## 11.2 Container Plan

- Build React in a Node stage and copy static output into an Nginx
  image.

- Run Laravel in an appropriate PHP runtime/container; define
  reverse-proxy routing for /api.

- Run PostgreSQL with a named persistent volume; do not keep data only
  in a disposable container layer.

- Use Docker Compose for local development and integration tests.

- Keep production secrets out of images and source control.

- Use separate environment configuration for local, test, and
  production.

- Define backup, restore, migration, rollback, and health-check
  procedures.

## 11.3 Environment Variable Plan

| **Variable example**                      | **Purpose**                             | **Exposure**                                    |
|-------------------------------------------|-----------------------------------------|-------------------------------------------------|
| APP_ENV                                   | Laravel environment                     | Server only                                     |
| APP_KEY                                   | Laravel encryption key                  | Secret; server only                             |
| APP_URL                                   | Backend canonical URL                   | Server configuration                            |
| DB_HOST / DB_PORT                         | Database connection                     | Server only                                     |
| DB_DATABASE / DB_USERNAME                 | Database identity                       | Server only                                     |
| DB_PASSWORD                               | Database credential                     | Secret; server only                             |
| SESSION_DOMAIN / SANCTUM_STATEFUL_DOMAINS | Cookie-auth configuration if applicable | Server configuration                            |
| CORS_ALLOWED_ORIGINS                      | Allowed browser origins                 | Server configuration                            |
| VITE_API_BASE_URL                         | Frontend API base URL                   | Public build-time value; never put secrets here |

Exact variable names depend on deployment. Variables prefixed with
VITE\_ are embedded in the client build and must be treated as public.

# 12. Implementation Phases

| **Phase**                       | **Work items**                                                                              | **Exit criteria**                              |
|---------------------------------|---------------------------------------------------------------------------------------------|------------------------------------------------|
| 1\. Confirm requirements        | Approve roles, student fields, transfer rules, statuses, point policy, hosting constraints. | Decisions documented.                          |
| 2\. Repository and environments | Set up backend/frontend repos or monorepo, Docker, code quality tools.                      | Both apps run locally.                         |
| 3\. Database and API foundation | Migrations, models, seed houses, auth, API conventions, OpenAPI.                            | Schema and auth tests pass.                    |
| 4\. Students and houses         | CRUD, house records, assignments and transfer history.                                      | Uniqueness and authorization tests pass.       |
| 5\. Events and attendance       | Event lifecycle, participating houses, attendance and QR design.                            | Duplicate and invalid attendance rejected.     |
| 6\. Points and rankings         | Rules, awards/reversals, totals and ranking endpoints.                                      | Totals verified with fixtures.                 |
| 7\. Announcements and audit     | Publishing, targeting, notifications if approved, audit logging.                            | Critical actions traceable.                    |
| 8\. Reports and dashboard       | Membership, attendance, points, rankings and filters.                                       | Reports match source records.                  |
| 9\. Frontend integration        | Responsive React screens, typed API, caching and error handling.                            | Main workflows pass end to end.                |
| 10\. Hardening and release      | Security, accessibility, backups, CI, deployment and UAT.                                   | Release checklist and known issues documented. |

# 13. Decisions Requiring Confirmation

| **Decision**        | **Current proposal**                                     | **Why confirm**                               |
|---------------------|----------------------------------------------------------|-----------------------------------------------|
| Course data         | Free text or normalized courses table                    | Affects validation and reports.               |
| Student login       | Student can exist without account                        | Determines identity linking and self-service. |
| Role permissions    | Administrator, House Officer, Faculty, Student           | Must match real authority.                    |
| Transfer policy     | Authorized transfers with history                        | Who may transfer and when.                    |
| Attendance statuses | Present, late, excused; final set to confirm             | Needed for reports/rules.                     |
| QR workflow         | Time-limited server-generated token/session              | Who scans, token lifetime and checks.         |
| Point rules         | Approved rules and transaction history                   | Scoring and approval flow unspecified.        |
| Ranking history     | Compute current rankings from point records              | Historical snapshots may be needed.           |
| Announcements       | Global or house-targeted audiences                       | Audience and moderation rules.                |
| Notifications       | In-app first; other channels optional                    | Email/SMS/push may add dependencies.          |
| Authentication      | Sanctum; SPA/mobile split to confirm                     | Depends on domains and client implementation. |
| Hosting             | Docker + Nginx; provider not selected                    | Confirm cost, availability and persistence.   |
| Exports             | CSV/PDF optional                                         | Confirm required formats.                     |
| Retention/privacy   | Minimal data, restricted access, backup/retention policy | Needs institutional approval.                 |
| Maps                | Optional Leaflet venue map                               | Not required for core event management.       |

# 14. Risks and Mitigation

| **Risk**                         | **Impact**                       | **Mitigation**                                                  |
|----------------------------------|----------------------------------|-----------------------------------------------------------------|
| Frontend-only permission checks  | Unauthorized access              | Enforce Laravel policies and test negative cases.               |
| Duplicate attendance/assignments | Incorrect reports and membership | Database constraints and transaction-safe logic.                |
| Unclear point rules              | Disputed rankings                | Approve scoring policy; preserve award/reversal history.        |
| QR token sharing/replay          | Fraudulent attendance            | Short-lived tokens, server checks, rate limits, audit records.  |
| Overly broad student access      | Privacy exposure                 | Least privilege, scoped queries, authorization tests.           |
| API/client schema drift          | Runtime errors                   | OpenAPI generation and typed-client CI checks.                  |
| Free-tier hosting changes        | Downtime or unexpected cost      | Confirm provider terms; maintain backups and migration options. |
| Scope expansion                  | Delayed delivery                 | Prioritize core workflows; defer optional features.             |

# 15. Acceptance Criteria

- Authorized users can create, search, update, and deactivate student
  records.

- Each student has at most one active house assignment; transfers
  preserve history.

- Events can be created and associated with one or more houses.

- Attendance is recorded once per student per event, and authorized
  corrections are traceable.

- Point awards/reversals produce correct totals and rankings.

- Reports reconcile with student, attendance, and point records.

- Laravel enforces role-based access independently of the frontend.

- Announcements are visible only to intended audiences.

- Critical administrative actions create protected audit records.

- Web application works at agreed viewport sizes and handles loading,
  empty, and error states.

- API documentation is available and frontend types can be generated.

- Automated tests pass and deployment/backup/restore procedures are
  documented.

# 16. Proposed Repository Layout

cisc-house-management-system/  
backend/  
app/Http/Controllers/Api/V1/  
app/Http/Requests/  
app/Http/Resources/  
app/Models/  
app/Policies/  
app/Services/  
app/Jobs/  
app/Notifications/  
database/migrations/ seeders/ factories/  
routes/api.php  
tests/Feature/ Unit/  
Dockerfile  
web/  
src/ public/ tests/  
Dockerfile  
infra/  
nginx/  
docker-compose.yml  
docs/  
architecture.md  
api-guidelines.md  
security-checklist.md  
deployment.md  
.env.example  
README.md

Adjust repository organization to the team’s workflow. Never commit real
.env files, database passwords, production keys, or access tokens.

# Appendix A. Initial Requirement-to-Test Traceability

| **Requirement**                 | **API area**                | **Web screen**             | **Example test**                                                        |
|---------------------------------|-----------------------------|----------------------------|-------------------------------------------------------------------------|
| Student search/management       | /students                   | Student list/details/form  | Search returns matches; unauthorized update denied.                     |
| One active assignment           | /students/{id}/assignments  | Assignment panel           | Second active assignment rejected; transfer closes previous assignment. |
| House events                    | /events                     | Calendar/event detail/form | Invalid time range rejected; unauthorized edit denied.                  |
| Duplicate attendance prevention | /events/{id}/attendance     | Attendance list/QR result  | Second record for same event/student rejected.                          |
| Correct rankings                | /point-awards and /rankings | Points/rankings            | Awards and reversals produce expected totals.                           |
| Role-based access               | All protected endpoints     | Role-aware navigation      | Unauthorized user receives 403 or appropriate inaccessible response.    |
| Announcement targeting          | /announcements              | Announcements page         | User outside audience cannot retrieve restricted announcement.          |
| Audit history                   | /audit-logs                 | Audit log screen           | Critical operation creates log; ordinary user cannot alter it.          |
