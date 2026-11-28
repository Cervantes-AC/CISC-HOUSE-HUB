# CISC House Hub Desktop Application

## Status and scope

The desktop application is the administrator-only Electron client for the
College House Management System. It uses the existing Laravel REST API and
database; it does not have a separate database or user store.

Development completed so far:

1. Repository and backend architecture inspection.
2. Electron, React, TypeScript, Vite, and electron-builder initialization.
3. Main-process Laravel API client and health check.
4. Administrator login using Sanctum personal access tokens.
5. Backend desktop permission checks and permission-filtered navigation.

This is not a full administration dashboard. Student, house, event, attendance,
points, reports, announcement, and audit-log screens are not implemented here.

## Technology and layout

- Electron 45, React 19, TypeScript 5.9, Vite 8, electron-vite 6.
- The desktop client is under `frontend/desktop/`.
- Electron main-process sources are under `frontend/desktop/src/main/`.
- The isolated preload bridge is `frontend/desktop/src/preload/index.ts`.
- React renderer sources are under `frontend/desktop/src/renderer/src/`.
- Shared renderer/main-process API types are under
  `frontend/desktop/src/shared/`.
- Backend API routes are in `backend/routes/api.php`; Laravel API files are
  under `backend/app/`.

The desktop communicates directly with the existing Laravel API. The web and
mobile clients remain separate clients of that shared API.

## Local setup and commands

Install desktop dependencies and start the application:

```powershell
cd frontend\desktop
npm install
$env:DESKTOP_API_BASE_URL = "http://127.0.0.1:8000"
npm run dev
```

The development API URL defaults to `http://127.0.0.1:8000` if
`DESKTOP_API_BASE_URL` is unset. Packaged builds require `DESKTOP_API_BASE_URL`
to be supplied in the application's launch environment. The API client
normalizes a configured origin to `/api/v1`.

Optional request timeout:

```powershell
$env:DESKTOP_API_TIMEOUT_MS = "10000"
```

The timeout defaults to 10 seconds and accepts whole milliseconds from 1 to
120,000. Do not put credentials, passwords, or tokens in environment variables
that are embedded in a client build.

Useful desktop commands:

```powershell
npm run typecheck
npm test
npm run build
npm run dev
npm run dist
```

Start the Laravel API separately from `backend/`. A working API and PostgreSQL
database are necessary for real login and permission checks.

## Electron security boundary

The BrowserWindow continues to use:

- `contextIsolation: true`
- `nodeIntegration: false`
- `sandbox: true`

The preload exposes fixed methods for application version, API health,
administrator login, authentication status, logout, and session-expiry
notifications. It does not expose arbitrary HTTP, filesystem, or Node APIs.
IPC handlers validate the sender/frame and arguments. Only the main process
handles API credentials and tokens.

### Sanctum desktop authentication

Desktop authentication uses these dedicated endpoints:

| Method | Endpoint | Purpose |
|---|---|---|
| POST | `/api/v1/desktop/auth/login` | Validate credentials and issue an administrator token |
| GET | `/api/v1/desktop/auth/me` | Restore/check the authenticated administrator and permissions |
| POST | `/api/v1/desktop/auth/logout` | Revoke only the current desktop token |

Desktop sign-in is separate from the existing browser SPA session/cookie flow.
The login endpoint uses the existing login rate limiter. A user must have the
existing `admin` role and be active. Desktop tokens expire after 30 days and
carry the `desktop-admin` ability plus the administrator's current permission
abilities. The `/me` endpoint refreshes those abilities for existing desktop
tokens, so the server remains the source of truth after permission changes.

Passwords are sent over the configured API connection only to perform the
login. They are not persisted by the desktop client. The backend returns a
plain token once on successful login; the desktop main process consumes it and
never returns it through IPC.

### Token persistence

The desktop main process uses Electron `safeStorage` async encryption APIs
(with compatibility fallback where needed). It stores only the encrypted token
bytes in a file under `app.getPath("userData")`; writes use a temporary file
and atomic rename. The token is decrypted only in the main process.

If operating-system-backed encryption is unavailable, the user may sign in for
the current process, but the token is not persisted and the app explains that
the session will not survive application close. If secure persistence fails,
the app attempts to revoke the just-issued token and does not finish login.
Logout clears local encrypted data and attempts to revoke only that device's
current token.

Authenticated API calls attach a bearer Authorization header only in the main
process. On HTTP 401, the active and saved authentication state is cleared and
the renderer is notified to return to the sign-in screen. A 403 does not
silently grant access: the endpoint is denied, and a failed admin session
restore causes sign-out.

## Roles, permissions, and backend enforcement

The backend already has a `User` model, the `UserRole` enum, and policies for
students, houses, assignments, and users. It does not have a separate
Permission model or permission tables. Desktop permissions are defined in
`backend/app/Enums/DesktopPermission.php`; the existing admin role receives the
current set, while non-admin and inactive users receive none.

The desktop permissions currently defined are:

| Area | Permissions |
|---|---|
| Students | `students.view`, `students.create`, `students.update`, `students.delete` |
| Houses | `houses.view`, `houses.create`, `houses.update`, `houses.delete` |
| Assignments | `assignments.view`, `assignments.create` |
| User management | `users.view` |
| Events | `events.view`, `events.manage` |
| Attendance | `attendance.view`, `attendance.manage` |
| Points | `points.view`, `points.manage` |
| Reports | `reports.view` |
| Announcements | `announcements.view`, `announcements.manage` |
| Audit logs | `audit_logs.view` |

The desktop's authenticated user response carries the permission list.
`frontend/desktop/src/renderer/src/components/adminNavigation.ts` filters the
authorized-section list using that response. Renderer visibility is only a UX
measure; backend middleware and existing policy/FormRequest checks enforce
access.

Protected API routes use `auth:sanctum`. On the existing student, house,
assignment, and user routes, desktop PATs are checked for the matching
permission ability by `EnsureDesktopPermission`, while non-desktop web/mobile
requests continue into the existing policy behavior. Desktop login/current-user
routes also require the dedicated desktop token middleware.

### Backend modules not yet routed

Current `backend/routes/api.php` has routes for health, authentication, users,
students, houses, and house assignments. There are currently no event,
attendance, points, reports, announcements, or audit-log API routes/controllers
to protect. The permission names are defined for those areas, but each future
endpoint must add its matching `desktop.permission:<permission>` middleware
and its normal authorization checks.

## Existing web/mobile compatibility

The existing `/api/v1/auth/login`, `/auth/me`, and `/auth/logout` endpoints
remain separate from the desktop token endpoints. Protected API routes use
Sanctum's guard, which can authenticate a stateful web session as well as a
bearer token. Existing role policies and request authorization remain in place
for non-desktop clients. No files under `frontend/web/` or `frontend/mobile/`
were changed for desktop integration/auth/RBAC work.

## Tests and verification

Desktop validation last completed successfully:

- `npm run typecheck`
- `npm test` — 21 tests passed, including login validation/loading, navigation
  filtering, secure storage, token non-exposure, session restore/logout,
  HTTP 401 cleanup, and common API error responses.
- `npm run build`
- `npm run dev` — Electron started and the renderer returned HTTP 200.

Laravel route registration, PHP syntax checks, and Pint formatting checks
completed successfully. `php artisan test` could not execute its assertions:
the configured `cisc_house_hub_test` PostgreSQL connection rejected the
`cisc_app` credentials. The backend feature tests are present in
`backend/tests/Feature/Api/Auth/DesktopAuthTest.php`, including desktop role
and permission checks and existing session behavior; rerun them when the
dedicated test database is correctly configured.

Run backend validation from `backend/`:

```powershell
php artisan route:list -v
php artisan test
```

The backend test configuration targets a dedicated test database. Configure
the local test credentials in the appropriate local environment; do not use
production credentials or production data for tests.

## Current gaps and next work

- No full dashboard or feature-module screens are implemented.
- Event, attendance, points, reports, announcement, and audit-log endpoints
  are not present yet.
- The backend test suite must be rerun with a working dedicated PostgreSQL
  test database before treating backend behavior as fully validated.
- Re-run desktop tests, type checking, and build after changes to auth,
  permission definitions, token lifecycle, or navigation.
