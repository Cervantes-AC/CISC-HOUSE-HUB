# CISC House Hub Desktop Application

## Status and scope

The desktop application is the administrator-only Electron client for the
College House Management System. It uses the existing Laravel REST API and
database; it does not have a separate database or user store.

Implemented administrator modules:

- Student roster search, filters, pagination, create/update, reactivation, and
  audited soft deactivation.
- House identity management and guarded deletion; student house assignments
  and transfer history.
- Event creation/editing and lifecycle transitions; attendance review,
  audited manual records/corrections, and rotating QR check-in code display.
- Point rules, append-only awards and reasoned voids, and house rankings.
- Read-only membership and bounded attendance reports.
- User account creation, role assignment, approvals, rejection, suspension,
  reactivation, and broker password-reset requests.
- Announcement drafting, house audience targeting, publishing, pinning, and
  archiving.
- Filterable, paginated, read-only audit history with before/after details.
- Dashboard with house standings and live events, a notification inbox with
  mark-read, a profile page (name and password), a QR image of the event check-in
  code, and linking a student record to an account.

The renderer exposes only fixed preload operations. API credentials remain in
the Electron main process, while the Laravel policies and desktop permission
middleware remain authoritative.

Each module is delivered independently so features can be tested, documented,
and committed without coupling unrelated changes.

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

The preload exposes fixed methods for authentication, session-expiry
notifications, and each integrated administrator module. It does not expose
arbitrary HTTP, filesystem, or Node APIs. IPC handlers validate the
sender/frame and arguments. Only the main process handles API credentials and
tokens.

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
| User management | `users.view`, `users.manage` |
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

Protected API routes use `auth:sanctum`. Desktop PATs are checked for the
matching view/manage permission by `EnsureDesktopPermission` on the student,
house, assignment, user, event, attendance, point, report, announcement, and
audit-log routes. Non-desktop web/mobile requests continue into existing policy
behavior. Desktop login/current-user routes also require the dedicated desktop
token middleware.

### Backend module API availability

The Laravel API already defines student, house, assignment, event, attendance,
point-rule/award, ranking, report, user, announcement, and audit-log routes.
Desktop integration must use these existing endpoints, keep bearer tokens in
the main process, and apply the matching `desktop.permission:<permission>`
middleware in addition to the controller's existing policies and validation.
Renderer-side navigation and disabled/hidden actions are UX only, not a
replacement for backend authorization.

## Existing web/mobile compatibility

The existing `/api/v1/auth/login`, `/auth/me`, and `/auth/logout` endpoints
remain separate from the desktop token endpoints. Protected API routes use
Sanctum's guard, which can authenticate a stateful web session as well as a
bearer token. Existing role policies and request authorization remain in place
for non-desktop clients. No files under `frontend/web/` or `frontend/mobile/`
were changed for desktop integration/auth/RBAC work.

## Tests and verification

Desktop validation last completed successfully after all module screens:

- `npm run typecheck`
- `npm test` — 46 tests passed, including module workflows, permission-hidden
  actions, filters, pagination, confirmations, and audited lifecycle behavior.
- `npm run build`
- `npm run dist` — Windows x64 NSIS installer generated at
  `frontend/desktop/release/CISC House Hub Admin Setup 0.1.0.exe`.

The generated installer is unsigned and currently uses Electron's default
application icon. Configure the organization's code-signing certificate and
branded icon before distributing it to users. The installer has been packaged
but not installed and UAT-tested on a clean Windows profile.

Laravel route registration, PHP syntax checks, and Pint formatting checks
completed successfully. `php artisan test --filter=AnnouncementTest` could
not initialize the test database because this PHP CLI cannot load the
`pdo_pgsql` driver. On an earlier temporary driver-enabled attempt, PostgreSQL
rejected the configured `cisc_app` credentials for `cisc_house_hub_test`.
Database credentials were not changed. Backend feature coverage includes
`backend/tests/Feature/Api/Auth/DesktopAuthTest.php` for desktop roles and
permissions and `backend/tests/Feature/Api/Announcements/AnnouncementTest.php`
for announcement lifecycle, including the new general-audience house-change
case. Rerun these and the full suite when the PHP PostgreSQL driver and
dedicated test database are correctly configured.

Run backend validation from `backend/`:

```powershell
php artisan route:list -v
php artisan test
```

The backend test configuration targets a dedicated test database. Configure
the local test credentials in the appropriate local environment; do not use
production credentials or production data for tests.

## Feature steps and commit names

Deliver each coherent feature with focused tests and a corresponding
Conventional Commit. Keep the sequence visible in PR descriptions:

1. `feat(desktop): add student management` — roster, filters, CRUD lifecycle.
2. `feat(desktop): add house management` — house roster and lifecycle.
3. `feat(desktop): add house assignment workflows` — current assignment and
   transfer history.
4. `feat(desktop): add event management` — create/edit and event lifecycle.
5. `feat(desktop): add attendance workflows` — attendance records and QR
   check-in.
6. `feat(desktop): add points and rankings` — rules, awards, voids, standings (implemented).
7. `feat(desktop): add administrative reports` — membership and attendance
   reports (implemented).
8. `feat(desktop): add user management` — review and account lifecycle (implemented).
9. `feat(desktop): add announcement management` — draft, publish, and archive (implemented).
10. `feat(desktop): add audit log viewer` — protected audit history and detail (implemented).
11. `docs(desktop): finalize admin UAT and packaging guidance` — module status,
    installer verification, and release checklist (this documentation step).

Commit only after the step's tests and type checking pass. Do not combine a
failed database setup with application changes; use a dedicated test database
and never run test migrations against development or production data.

## Desktop UAT checklist

- Sign in as an active administrator; confirm an invalid/expired session returns
  to sign-in and no token is exposed to renderer code.
- Confirm each visible navigation item matches the server-returned permissions;
  test a direct IPC/API request with insufficient permission is denied.
- For each module, test initial loading, empty results, API/network errors,
  validation errors, success feedback, and a refresh after a mutation.
- Verify that deactivation/void/archive operations retain history and require
  confirmation where the action is irreversible or consequential.
- Test pagination and filters together, keyboard-only navigation, narrow
  windows, and reduced-motion preferences.
- Build and install the Windows NSIS package on a clean Windows profile; confirm
  API URL configuration and secure token storage behavior before release.

## Current gaps and validation

- All requested administrator module screens and navigation routes are
  implemented. User lifecycle actions use audited backend endpoints; new
  accounts start pending, and passwords remain on the server's broker reset
  flow. Reports are read-only and retain the API's 365-day attendance window
  and server-side house scoping. Announcement publishing and archiving are
  confirmed and retain history. Audit-log review is read-only, supports
  whitelisted filters and pagination, and displays immutable before/after
  values in a detail view.
- QR token generation and verification remain server-side; the desktop
  displays the rotating event code, while the student app performs scan and
  check-in verification.
- A Windows x64 NSIS installer builds successfully. Clean-profile install/UAT,
  application signing, a branded icon, and production API configuration remain
  release-owner tasks.
- Desktop module routes are protected by the matching permission middleware
  and continue through their existing backend policies and validation.
- Rerun Laravel tests after enabling `pdo_pgsql` for the PHP CLI and configuring
  valid credentials for the dedicated PostgreSQL test database. Keep local
  credentials out of version control; do not test against production data.
- The final desktop `npm run typecheck`, `npm test`, `npm run build`, and
  `npm run dist` checks passed; rerun them when making further changes.
