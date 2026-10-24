# Deployment

Deployment guidance for CISC House Hub. Phase 1 targets **local development**;
the Docker + Nginx production plan is documented here but implemented in
Phase 8 (Docker is not yet installed on this machine). `constraints.md`
mandates Docker Compose for local development — this native setup is a
documented deviation, see `docs/architecture.md` §9.

## 1. Local development (current, verified)

Requires PHP 8.2+ with `pdo_pgsql`, Composer, Node 20+, and a running
PostgreSQL 17. Full step-by-step commands are in the root `README.md`.

Processes:

| Service | Command | URL |
| --- | --- | --- |
| Laravel API | `php artisan serve` (in `backend/`) | http://127.0.0.1:8000 |
| React web | `npm run dev` (in `frontend/web/`) | http://localhost:5173 |
| PostgreSQL | Windows service `postgresql-x64-17` | localhost:5432 |

The Vite dev server proxies `/api` to Laravel, so the browser sees one origin.
Sanctum stateful domains and CORS origins in `backend/.env` are set for these
dev URLs.

Database setup (once):

```sql
CREATE ROLE cisc_app LOGIN PASSWORD 'cisc_app_dev';
CREATE DATABASE cisc_house_hub OWNER cisc_app;        -- development
CREATE DATABASE cisc_house_hub_test OWNER cisc_app;   -- PHPUnit
```

```powershell
php artisan migrate         # dev DB
# Tests rebuild cisc_house_hub_test schema automatically via RefreshDatabase.
```

## 2. Environment configuration

All environment-specific values come from `.env` (never committed). `.env.example`
documents every required key. Production must set:

| Variable | Purpose | Notes |
| --- | --- | --- |
| `APP_ENV=production`, `APP_DEBUG=false` | Safe error handling | Never ship debug on |
| `APP_KEY` | Encryption | Generate fresh per environment |
| `APP_URL` | Canonical API URL | Used by Sanctum/links |
| `DB_*` | PostgreSQL connection | Least-privilege role, strong password |
| `SANCTUM_STATEFUL_DOMAINS`, `SESSION_DOMAIN` | SPA cookie auth | Match real frontend origin |
| `SESSION_SECURE_COOKIE=true` | Secure cookies | Requires HTTPS |
| `CORS_ALLOWED_ORIGINS` | Explicit frontend origins | No `*` with credentials |
| `QUEUE_CONNECTION`, `CACHE_STORE` | Async + caching | Redis/database as needed |
| `VITE_API_BASE_URL` | Frontend API base | Public build-time value only |

Secrets live in the environment/secret store, not in images or source control.
Rotate any credential that may have been exposed.

## 3. Production architecture (planned, Phase 8)

```
Browser ──HTTPS──> Nginx
                    ├── /        -> React static build (from a Node stage)
                    └── /api     -> Laravel (PHP-FPM)
                                     └── PostgreSQL (persistent volume)
                                     └── Queue worker / Scheduler (if enabled)
```

### Docker Compose (planned services)

- `app` — Laravel on a PHP-FPM image; runs migrations on deploy.
- `web` — Nginx serving the built React app and reverse-proxying `/api`.
- `db`  — PostgreSQL 17 with a **named persistent volume** (data never lives
  only in a disposable container layer).
- `worker` — queue worker (when notifications/jobs are enabled).
- Separate `docker-compose.yml` / `.env` per environment (local, test, prod).

The exact Dockerfiles and Compose file are created in Phase 8; `infra/` is
reserved for them.

## 4. Migrations, backup, restore, rollback

**Migrations**

```powershell
php artisan migrate --force          # apply new migrations
php artisan migrate:status           # verify
```

**Backup** (PostgreSQL custom-format dump on a schedule):

```bash
pg_dump -Fc -U cisc_app cisc_house_hub > backup_$(date +%F).dump
```

**Restore / drill:**

```bash
pg_restore -c -U cisc_app -d cisc_house_hub backup_YYYY-MM-DD.dump
```

A restore drill must be performed and timed before production go-live.

**Rollback:** prefer forward-fix migrations. To revert one:

```powershell
php artisan migrate:rollback --step=1
```

Because `audit_logs` is append-only and point awards are voided (not deleted),
migrations must never destroy history; destructive changes need a data-preserve
plan and stakeholder sign-off.

## 5. Health checks

- `GET /api/v1/health` returns API + database status for liveness probes.
- `GET /up` is Laravel's built-in framework health route.
- Nginx/Compose health checks should poll one of these.

## 6. Release checklist (to complete in Phase 8)

- [ ] `APP_ENV=production`, `APP_DEBUG=false`, fresh `APP_KEY`.
- [ ] HTTPS + secure cookies + real `SANCTUM_STATEFUL_DOMAINS`/CORS.
- [ ] Least-privilege DB role; secrets from the environment store.
- [ ] `php artisan migrate --force` succeeds against a staging copy.
- [ ] Full test suite green; OpenAPI spec regenerated.
- [ ] Backup taken; restore tested; rollback documented.
- [ ] `storage/` and cache writable; permissions correct for the web user.
