# CISC House Hub

A college house management system with web, desktop and mobile apps, and attendance verified by rotating QR codes and a venue geofence.

- **Live URL:** https://cervantes-ac.tailea7e18.ts.net
- **API docs:** https://cervantes-ac.tailea7e18.ts.net/api/docs
- **Health check:** https://cervantes-ac.tailea7e18.ts.net/api/health
- **Team:** Aaron Clyde C. Cervantes (Leader, Project Manager), Gabriel Francis Araneta (Documentation Lead), John Rio Pinatacan (Frontend Developer)
- **Section:** _to be filled in by the team_
- **Instructor:** Rinante M. Buntod

## Features (by role)

| Role | Main features |
|---|---|
| Administrator | Students, houses, house assignments and transfers, events, attendance, points and rules, announcements, reports, user approval and suspension, audit log |
| House officer | Own-house events, check-in QR and 6-digit code, manual attendance, points, announcements and reports for their house |
| Faculty | Read access to students and events, reports |
| Student | House standings, events, QR and geofence check-in, announcements, notifications |

## Architecture

![CISC House Hub entity relationship diagram](docs/CISC%20House%20Hub%20ER%20Diagram.png)

The three clients call one Laravel REST API (`/api/v1`), and only the API reaches PostgreSQL. In deployment, Nginx serves the web app and forwards `/api` to PHP-FPM. See [docs/SYSTEM_ARCHITECTURE.md](docs/SYSTEM_ARCHITECTURE.md).

## Tech stack

| Layer | Choice |
|---|---|
| Backend | PHP 8.2, Laravel 12, Sanctum, Scramble (OpenAPI 3), PHPUnit |
| Database | PostgreSQL 17 |
| Web | React 19, Vite, TypeScript, TanStack Query, React Router, Tailwind CSS, Vitest, Playwright |
| Desktop | Electron, electron-vite, React 19 |
| Mobile | Expo, React Native, TypeScript |
| Deployment | Docker Compose, Nginx, GitHub Actions, Tailscale Funnel |

## Run locally

With Docker:

```bash
git clone https://github.com/Cervantes-AC/CISC-HOUSE-HUB.git
cd CISC-HOUSE-HUB/infra
cp .env.example .env      # replace every dummy value; see docs/deployment.md
docker compose up -d --build
docker compose exec app php artisan migrate --force
docker compose exec app php artisan db:seed --force
```

Without Docker, follow "First-time setup" below.

## Test

| Part | Command, run in its folder |
|---|---|
| Backend (`backend/`) | `php artisan test` and `vendor/bin/pint --test` |
| Web (`frontend/web/`) | `npm run lint`, `npm run typecheck`, `npm test`, `npm run build` |
| Web end-to-end | `npm run test:e2e` (API on port 8000 with sample data) |
| Desktop (`frontend/desktop/`) | `npm run typecheck`, `npm test`, `npm run build` |
| Mobile (`frontend/mobile/`) | `npm run typecheck`, `npm test` |

## Deployment

`.github/workflows/ci-cd.yml` tests every pull request to `main`. A push to `main` deploys through the self-hosted runner when the `DEPLOY_ENABLED` variable is `true`, then checks `/api/health` for the new commit ID. The public HTTPS address comes from Tailscale Funnel. Setup, rollback, backup and restore steps are in [docs/deployment.md](docs/deployment.md) and [infra/backup-restore.md](infra/backup-restore.md).

## Demo accounts

These exist only after loading the sample data on a local, non-production database (`php artisan db:seed --class=DemoSeeder`). The shared sample password is written in [DemoSeeder.php](backend/database/seeders/DemoSeeder.php). The production seeder refuses to create them.

| Role | Email |
|---|---|
| Administrator | `admin@cischouse.test` |
| House officer | `officer.java@cisc.test` |
| Faculty | `faculty.cabrera@cisc.test` |
| Student | `sophia.aguilar@java.cisc.test` |

## Documentation

- [System Documentation](docs/01-system-documentation/System_Documentation.pdf) (draft)
- [User Manual](docs/02-user-manual/User_Manual.pdf) (draft)
- [Defense slides](docs/presentation/Defense_Slides.pdf) (draft)
- [User testing and field trial kit](docs/evaluation/UAT_Kit.pdf)
- [Individual contribution reports](docs/contributions/) (drafts)
- [API reference (OpenAPI 3)](docs/03-api/openapi.yaml)
- [Research paper draft](docs/04-paper/)
- Engineering notes: [architecture](docs/architecture.md), [API guidelines](docs/api-guidelines.md), [security checklist](docs/security-checklist.md), [deployment](docs/deployment.md), [testing report](docs/TESTING_REPORT.md), [known issues](docs/KNOWN_ISSUES.md)
- Project standards: `docs/project docu/`

## License and credits

The team has not chosen a license for this repository yet. Main open-source components and their licenses:

| Component | License |
|---|---|
| Laravel, Sanctum, Scramble, React, React Native, Expo, Electron, Vite, TanStack Query, Tailwind CSS | MIT |
| PostgreSQL | PostgreSQL License |
| Nginx | BSD-2-Clause |
| qrcode.react | ISC |
| react-native-qrcode-svg | MIT |
| Lucide icons | ISC |
| Bricolage Grotesque and Source Sans 3 fonts | SIL Open Font License 1.1 |

Check each package's own license file before redistribution.

---

## Repository layout

```
CISC HOUSE HUB/
├── backend/          Laravel REST API (/api/v1)
├── frontend/
│   ├── web/          React + Vite + TypeScript web client
│   ├── desktop/      Electron administrator client
│   └── mobile/       (future) mobile client
├── infra/            (future) Docker Compose + Nginx
├── docs/             Planning + architecture/API/security/deployment docs
└── assets/images/    House branding (Java, Python, Perl)
```

Desktop setup, security boundaries, feature delivery order, and UAT guidance
are maintained in [`docs/desktop docu/desktop.md`](docs/desktop%20docu/desktop.md).

## Prerequisites (verified on this machine)

| Tool | Required | Notes |
| --- | --- | --- |
| PHP | 8.2+ (8.2.12 installed) | XAMPP `C:\xampp\php`. `pdo_pgsql` + `pgsql` extensions must be enabled in `php.ini`. |
| Composer | 2.x | |
| Node.js | 20+ (v22 installed) | npm ships with it. |
| PostgreSQL | 16/17 (17 installed & running) | Local service `postgresql-x64-17`. |
| Git | any recent | |
| Docker | required by `constraints.md` (local dev via Compose), not installed yet | Phase 1 runs natively; deviation documented in `docs/architecture.md` §9. |

## First-time setup

### 1. Database

Create a least-privilege role and the dev + test databases (run as a superuser
via `psql` or pgAdmin):

```sql
CREATE ROLE cisc_app LOGIN PASSWORD 'cisc_app_dev';
CREATE DATABASE cisc_house_hub OWNER cisc_app;
CREATE DATABASE cisc_house_hub_test OWNER cisc_app;
```

`cisc_house_hub` is the dev database; `cisc_house_hub_test` is used by PHPUnit.
Change these names/credentials to suit your environment and keep them in `.env`.

**Using Supabase-hosted PostgreSQL:** the app is already PostgreSQL, so no code
changes are involved — only connection values. Use the Supabase **session
pooler** (`aws-0-<region>.pooler.supabase.com`, port `5432`) with
`DB_SSLMODE=require`, `DB_DATABASE=postgres` and the **tenant-qualified**
username `postgres.<project-ref>` (plain `postgres` is rejected by the pooler).
This project is wired in the staged layout: the local database stays active and
Supabase is reached through a dedicated `supabase` connection fed by
`SUPABASE_DB_*` in `backend/.env`:

```powershell
php artisan db:check-supabase                        # TLS + tenant preflight, writes nothing
php artisan migrate --force --database=supabase      # 15 migrations
php artisan db:seed --force --database=supabase      # houses + bootstrap admin
```

To make Supabase the application database instead, copy those values onto the
plain `DB_*` keys and run `php artisan config:clear`. Full walkthrough —
dashboard locations, data-migration/rollback steps and the RLS/secret-key
rationale — is in [`docs/deployment.md` §3](docs/deployment.md). No Supabase API
key is used or needed: the browser only ever talks to the Laravel API.

### 2. Backend (Laravel)

```powershell
cd backend
copy .env.example .env       # then set DB_* values and run key:generate
composer install
php artisan key:generate
php artisan migrate --seed   # full approved schema + the three houses (+ local admin)
php artisan serve            # http://127.0.0.1:8000
```

Key endpoints already available:

- `GET http://127.0.0.1:8000/api/v1/health` — API + DB connection status
- `POST http://127.0.0.1:8000/api/v1/auth/login` — SPA session login (rate-limited)
- `GET http://127.0.0.1:8000/api/v1/auth/me` — authenticated user
- `GET http://127.0.0.1:8000/api/v1/users` — admin-only user directory
- `http://127.0.0.1:8000/api/v1/students` · `/houses` · `/house-assignments` —
  student & house CRUD and assign/transfer (writes admin-only; reads scoped by
  `StudentPolicy`/`HousePolicy`; transfers are transactional + audited)
- `http://127.0.0.1:8000/api/v1/events` — event CRUD + `PATCH /events/{id}/status`
  lifecycle transitions + `GET /events/{id}/qr-token` (display-only; the QR secret
  never leaves the backend)
- `http://127.0.0.1:8000/api/v1/events/{id}/attendance` (record, list, summary) ·
  `POST /api/v1/attendance/verify` (student QR + geofence check-in, rate-limited)
  · `DELETE /api/v1/attendance/{id}` (audited correction) — all writes
  transactional + audited
- `http://127.0.0.1:8000/api/v1/point-rules` · `/point-awards` (+
  `POST /point-awards/{id}/void`) · `/houses/{id}/points` · `/rankings` —
  append-only point ledger (admin-maintained rules; awards/voids are the only
  writes, transactional + audited) and standings derived from the
  `house_rankings` view
- `http://127.0.0.1:8000/api/v1/announcements` (+ `POST /announcements/{id}/publish`
  and `/archive`) · `/notifications` (+ `PATCH /notifications/{id}` to mark read,
  `POST /notifications/mark-all-read`) — audience-filtered feed, transactional
  publish with in-app notification fan-out, owner-only inbox; reminders via
  `php artisan notifications:event-reminders` (scheduled hourly)
- `GET http://127.0.0.1:8000/api/docs` — OpenAPI 3 UI (Scramble); JSON at `/api/docs.json`
- `GET http://127.0.0.1:8000/api/health` — status, version (commit ID), database
- `http://127.0.0.1:8000/api/v1/reports/membership` · `/reports/attendance` —
  role-scoped read-only reports (`viewReports` Gate: admin/officer/faculty,
  officers confined to their own house); attendance windows are bounded
  (≤365 days, default last 30) with history-aware rates derived at query time
- `http://127.0.0.1:8000/api/v1/audit-logs` (+ `/{auditLog}`) — admin-only read
  side of the append-only audit trail, with action/entity/actor/date filters

> `db:seed` creates a **local-only** bootstrap admin (`admin@cischouse.test` /
> `password`, overridable via `ADMIN_EMAIL`/`ADMIN_PASSWORD`). It is never
> seeded in production; rotate or remove before any shared use.

### 3. Frontend (React web)

```powershell
cd frontend\web
npm install
npm run dev                  # http://localhost:5173
```

The dev server proxies `/api` to Laravel (`http://127.0.0.1:8000`), so the two
apps talk same-origin during development. Open the home page to see the live
"Backend API connection" panel read from `/api/v1/health`.

## Common commands

Backend:

```powershell
php artisan migrate
php artisan db:seed                                    # idempotent houses (+ local admin)
php artisan test                                   # PHPUnit (uses cisc_house_hub_test)
php artisan config:clear; php artisan cache:clear
php artisan route:list --path=api
php artisan scramble:export                        # generate OpenAPI document
vendor\bin\pint                                    # Laravel Pint formatting (mandatory)
```

Frontend (from `frontend/web`):

```powershell
npm run dev        # Vite dev server
npm run build      # type-check (tsc) + production build
npm run preview    # preview the production build
npm run lint       # ESLint
npm run format     # Prettier
npm run test       # Vitest (unit/component)
```

## Configuration & safety rules

- Never commit real `.env` files, `APP_KEY`, DB passwords, or tokens. Only
  `.env.example` is tracked.
- `VITE_*` variables are embedded in the public browser bundle — treat them as
  public; never put secrets there.
- Timestamps are stored in UTC; the UI displays **Asia/Manila**.
- Authorization is enforced in Laravel for every sensitive operation. React
  route guards and hidden buttons are UX only, never the security boundary.

## Engineering references

- `docs/project docu/` — **binding project-wide standards**: `constraints.md`,
  `coding-standards.md`, `workflow.md`, `git-version-control.md`,
  `logo-branding.md`
- `docs/backend docu/backend.md` — backend planning (source of truth)
- `docs/web docu/web.md` — web frontend planning
- `docs/architecture.md` — implemented architecture
- `docs/api-guidelines.md` — API conventions, envelope, status codes
- `docs/security-checklist.md` — security controls and their status
- `docs/deployment.md` — local, Docker, and production deployment

## Development phases

1. ✅ Project foundation
2. ✅ Database + authentication (roles, policies)
3. ✅ Students + houses + assignments
4. ✅ Events + attendance (+ QR)
5. ✅ Points + rankings
6. ✅ Announcements + notifications
7. ✅ Reports + audit-log reads
8. ✅ Deployment infrastructure (Docker Compose, Nginx, backup)
9. ✅ Frontend integration + dashboards + module pages
10. ✅ Hardening, accessibility, E2E + release checklist

See `docs/backend docu/backend.md` §12 for the full phase plan and open
decisions requiring stakeholder confirmation.
