# System Architecture

CISC House Hub has one Laravel API with one PostgreSQL database, and three clients. This file describes what is in the repository. [architecture.md](architecture.md) holds the earlier design notes.

```
Web (React SPA)        ── session cookie + CSRF ──┐
Mobile (Expo)          ── Bearer token "mobile" ──┼──> Laravel API /api/v1 ──> PostgreSQL
Desktop (Electron)     ── Bearer token "desktop-admin" + permissions ──┘
```

| Part | Path | Stack |
|---|---|---|
| API | `backend/` | Laravel, PHP 8.2, Sanctum, PostgreSQL |
| Web | `frontend/web/` | React 19, Vite 6, TypeScript, TanStack Query, openapi-fetch, React Router, Tailwind 4 |
| Mobile | `frontend/mobile/` | Expo / React Native, TypeScript. Navigation is local state in `App.tsx`, with no router library |
| Desktop | `frontend/desktop/` | Electron, electron-vite, React 19. Sandboxed renderer; all API calls go through the main process over IPC |
| Deployment | `infra/`, `backend/Dockerfile` | Docker Compose, Nginx, PHP-FPM, PostgreSQL 17 |

## Backend layers

- `routes/api.php`: routing and middleware (`auth:sanctum`, `active`, `mobile.access`, `desktop.token`, `desktop.permission`, throttles).
- `app/Http/Requests`: authorization and validation. `app/Policies`: per-model rules.
- `app/Http/Controllers/Api/V1` and `app/Services`: business rules, transactions and audit logging.
- `app/Http/Resources` and `app/Support/ApiResponse`: response shapes.
- Scheduled job: `notifications:event-reminders`, hourly. It needs the `schedule:run` cron entry in deployment.

Business rules (check-in validation, point ledger, assignment transfer, account lifecycle) live only in the backend. The clients repeat only display and pre-check logic.

## Client structure

| | Web | Mobile | Desktop |
|---|---|---|---|
| API access | `src/api/client.ts` (typed). `src/lib/api.ts` is used only by the health check on `HomePage` | `src/api.ts` | `src/main/api/ApiClient.ts`, with response validators in `src/main/index.ts` |
| Session | HttpOnly cookie, restored with `GET /auth/me` | Token in SecureStore | Token encrypted with Electron `safeStorage`, kept in memory only if that is unavailable |
| State | TanStack Query | `useLoad` hook | Component state |
| API address | `VITE_API_BASE_URL` (empty means same origin) | `EXPO_PUBLIC_API_URL` | `DESKTOP_API_BASE_URL` (required when packaged), `DESKTOP_API_TIMEOUT_MS` |

## Testing tools

PHPUnit on a dedicated PostgreSQL database (`cisc_house_hub_test`), Vitest and Testing Library (web), Playwright (web end-to-end, in `frontend/web/e2e`), and `node --test` (desktop and mobile).
