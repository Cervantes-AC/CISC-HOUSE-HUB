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

## 3. Supabase-hosted PostgreSQL

The application already targets PostgreSQL, so moving to Supabase is a
connection-configuration change only — no code, schema, or API changes are
required. The architecture stays `React → Laravel API (/api/v1) → PostgreSQL`;
the browser never talks to Supabase, so **no Supabase API key (publishable or
secret) belongs in `frontend/web/.env` or any bundle**. All authorization keeps
running through Laravel Sanctum + policies.

### 3.1 Where each value comes from (Supabase dashboard)

Project ref: `syiihkqrcyxbczwekzwy`, region `ap-southeast-1`. Open
**Settings → Database → Connection strings → Session pooler** and copy:

| Variable | Supabase source | Verified value for this project |
| --- | --- | --- |
| `DB_HOST` | Session pooler host (IPv4) | `aws-0-ap-southeast-1.pooler.supabase.com` |
| `DB_PORT` | `5432` for the session pooler | `5432` |
| `DB_DATABASE` | `postgres` | `postgres` |
| `DB_USERNAME` | **`postgres.<project-ref>`** — the pooler routes by tenant | `postgres.syiihkqrcyxbczwekzwy` |
| `DB_PASSWORD` | Database password from project creation (resettable there) | *(secret; `backend/.env` only)* |
| `DB_SSLMODE` | `require` | `require` |

Using plain `postgres` as the username fails with
`FATAL: (ENOIDENTIFIER) no tenant identifier provided (external_id or
sni_hostname required)`; the project ref belongs in the username, not the host.

Do **not** use the project URL (`https://<ref>.supabase.co`) as a database host —
it is the HTTP/REST endpoint, not a PostgreSQL wire address. The direct endpoint
`db.<ref>.supabase.co` resolves to IPv6 only, so it cannot be used from this
IPv4 host.

Connection-method choice:

- **Session pooler (port 5432) — in use.** IPv4, persistent connections,
  fully compatible with Laravel's prepared statements, transactions and
  `SELECT ... FOR UPDATE` used by the point ledger and attendance flows.
- **Transaction pooler (port 6543) — avoid.** It drops session state and breaks
  PDO prepared statements, which surfaces as random 500s.
- **Direct connection — IPv6 only.** Unusable unless the host has IPv4/6
  egress; the local dev machine here is IPv4-only.

Set the values in `backend/.env` (never committed; `.gitignore` covers `.env*`).
`backend/.env.example` documents the same keys as commented placeholders.

### 3.2 Preflight, schema, and cutover

Two supported layouts, both driven by the same verified pooler endpoint:

**(a) Staged (current):** the application keeps using the local database, and
Supabase is addressed explicitly through the `supabase` connection defined in
`config/database.php` (fed by `SUPABASE_DB_*` in `backend/.env`). Host and
username have **no localhost fallback**, so a misconfigured deploy can never
silently write to the local database.

```powershell
php artisan db:check-supabase                                  # TLS + tenant probe, no writes
php artisan migrate:status --database=supabase                 # "Migration table not found" on a fresh project
php artisan migrate --force --database=supabase                # 15 migrations: types, tables, triggers, view
php artisan db:seed --force --database=supabase                # houses + bootstrap admin (idempotent)
php artisan db:check-supabase                                  # now: tables present + rolled-back write probe
```

**(b) Full cutover:** move those `SUPABASE_DB_*` values onto the plain `DB_*`
keys in `backend/.env` and the app runs entirely on Supabase:

```powershell
php artisan config:clear
php artisan migrate --force          # no-op if layout (a) already ran
php artisan db:show                  # confirm host = aws-0-ap-southeast-1.pooler.supabase.com
php artisan migrate:status           # all 15 migrations applied
php artisan db:check-supabase        # green
```

Either way, credentials for the preflight may be passed on the command line or
placed in `backend/.env.supabase` (matched by the root `.env.*` ignore rule):

```powershell
php artisan db:check-supabase --host=aws-0-ap-southeast-1.pooler.supabase.com --port=5432 --database=postgres --username=postgres.<project-ref> --password=<db-password> --sslmode=require
```

The command opens its own PDO connection, reports the server version, checks
that all 14 application tables/views exist, reads representative tables, and —
once the schema is present — runs an INSERT / READ / UPDATE plus a JSONB audit
write inside a transaction that is **always rolled back**. On an empty project it
reports "Connection verified, but the schema is not applied yet" and still exits
0, because the connection itself is what it was asked to prove. It never modifies
real data and never prints a password, even on failure.

Schema compatibility notes (verified against `ap-southeast-1`, PostgreSQL
17.11): the migrations use only core PostgreSQL features — native `ENUM` types,
`GENERATED ALWAYS AS IDENTITY`, `TIMESTAMPTZ`, `JSONB`, `INET`, partial unique
indexes, a `RANK()` view, and plpgsql trigger functions. No extensions are
required, so nothing has to be enabled in the Supabase dashboard. All 15
migrations applied cleanly through the session pooler as
`postgres.<project-ref>`, including `CREATE TYPE`, `CREATE FUNCTION`
(`set_updated_at()`, `audit_logs_immutable()`) and the `house_rankings` view.
Supabase's own `auth`/`storage` schemas are untouched; the app lives in `public`
(`search_path = public`, the default in `config/database.php`). A `RANK()`-backed
read and an enum violation were both confirmed to behave identically to local:
inserting an invalid `user_role` fails with `SQLSTATE[22P02] invalid input value
for enum user_role`, so the database still enforces the role domain.

### 3.3 Migrating existing data (only when authorized)

**Current state (decided and executed):** the hosted database was seeded fresh
with `php artisan db:seed --force --database=supabase` — 3 official houses and
the local-only bootstrap admin. The local development rows (1 student, 2 house
assignments, 3 audit-log entries, plus a second user) were **not** copied; they
are demo data, so a re-seed was chosen over a dump. The local database is
untouched and still holds them, so nothing was lost.

If real records ever need to move, this is the authorized path:

```powershell
# Backup the source (local PostgreSQL must be reachable)
pg_dump -Fc -U cisc_app -h 127.0.0.1 cisc_house_hub > backup_dev_<date>.dump

# Restore into Supabase (session pooler). Do NOT use -c against a database that
# already holds real records; verify the target is empty or throwaway first.
$env:PGPASSWORD = '<db-password>'
pg_restore -U postgres.syiihkqrcyxbczwekzwy -h aws-0-ap-southeast-1.pooler.supabase.com -p 5432 -d postgres --no-owner --exit-on-error backup_dev_<date>.dump

# Verify record counts match the source before declaring success
php artisan db:check-supabase
```

`--no-owner` is required because role OIDs differ between servers. Sequences
behind `GENERATED ALWAYS AS IDENTITY` are reset by `pg_restore`; if inserts then
fail with a duplicate-key error, compare `SELECT max(id) FROM students` against
the sequence value. Restoring over the Laravel-managed schema also duplicates the
`migrations` table contents — reconcile that before trusting `migrate:status`.

Rollback plan: restore `backend/.env` to the local `DB_*` values and
`php artisan config:clear`. For layout (a) nothing needs reverting at all — the
application never stopped using the local database. To undo the hosted schema
itself, `php artisan migrate:rollback --step=15 --database=supabase` drops the
app tables (destructive on that database; only valid while it holds nothing but
seed data).

### 3.4 Security posture

- Database credentials exist only in `backend/.env` / the deploy secret store.
- All queries go through Eloquent and parameter-bound `DB::statement`, so SQL
  injection surface is unchanged by the move.
- Row Level Security is intentionally **off** for these tables: the only client
  is Laravel, which authorizes every operation through policies, and Supabase
  connections authenticate as a single role that would bypass nothing but also
  gain nothing. If the Supabase Data API or a direct browser client is ever
  introduced, RLS policies and grants must be designed first — hiding a button
  is not a database control.
- The Supabase **secret / service-role key is not used by this project at all**.
  Never place it in `frontend/web/.env`, `VITE_*` variables, source control, or
  logs; the publishable (anon) key is likewise unnecessary because no Supabase
  client SDK is used.
- Production should pin TLS verification (`DB_SSLMODE=verify-full` with
  `DB_SSLROOTCERT` pointing at the Supabase root CA) rather than plain `require`.
- The PHPUnit suite keeps running against the **local** `cisc_house_hub_test`
  database (`phpunit.xml` pins `127.0.0.1`). That is deliberate: `RefreshDatabase`
  rebuilds the schema on every run, which would wipe real records and burn round
  trips against a hosted database. Repointing tests at Supabase is not a
  supported configuration.

## 4. Production architecture (planned, Phase 8)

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

## 5. Migrations, backup, restore, rollback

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

## 6. Health checks

- `GET /api/health` returns status, version (commit ID) and database status. `/api/v1/health` returns the same.
- It answers HTTP 200 even when the database is down, so check `data.database`.
- `GET /up` is Laravel's built-in framework health route.
- Nginx/Compose health checks should poll one of these.

## 7. Server deployment with GitHub Actions

`.github/workflows/ci-cd.yml` lints and tests every pull request to `main`. A push to
`main` also deploys, once the steps below are done.

1. On an Ubuntu server with Docker Compose, register a GitHub self-hosted runner with
   the labels `self-hosted`, `linux`, `deploy`. Its user must be able to run Docker.
2. Copy `infra/.env.example` to `/home/deploy/secrets/finalproject.env`, replace every
   dummy value, make it readable only by the runner user, and set permission 600.
3. Install Tailscale on the machine that publishes the Docker port (with Docker Desktop
   and a WSL2 runner, that is Windows), sign in, and run `tailscale funnel --bg 8090`,
   using your `APP_PORT`. Approve HTTPS and Funnel if it asks. It prints a stable
   `https://<device>.<tailnet>.ts.net` address and needs no domain. Use that address in
   `APP_URL`, `FRONTEND_URL` and `CORS_ALLOWED_ORIGINS`, and its host name alone in
   `SANCTUM_STATEFUL_DOMAINS`. Keep `APP_BIND=127.0.0.1`: Nginx trusts the visitor
   address that Funnel sends. `tailscale funnel reset` takes the site offline.
4. In the GitHub repository, add the Actions variable `DEPLOY_ENABLED` = `true`.
5. In repository settings, require approval before workflows from outside contributors
   run. A self-hosted runner executes whatever code a job gives it.
6. Add a ruleset on `main`: pull request required, checks `backend` and `frontend`
   required, force pushes blocked.
7. Merge to `main`. The deploy job passes only when `/api/health` reports the new commit
   ID and a connected database.
8. First deployment only, seed the houses and one administrator. In production,
   `db:seed` creates the houses only. Add `ADMIN_EMAIL` and a strong `ADMIN_PASSWORD`
   to the settings file before the deployment, because `AdminSeeder` falls back to a
   well-known password without them. Then run both commands from the runner's checkout:
   `docker compose -p finalproject -f infra/docker-compose.yml exec app php artisan db:seed --force`
   and the same command with `--class=AdminSeeder` added.

The `scheduler` service runs the scheduled commands (event reminders and token pruning), so
no host cron entry is needed. The `backup` service dumps the database daily; see
[infra/backup-restore.md](../infra/backup-restore.md). Check both after the first deployment:
`docker compose -p finalproject logs scheduler backup`.

## 8. Release checklist (to complete in Phase 8)

- [ ] `APP_ENV=production`, `APP_DEBUG=false`, fresh `APP_KEY`.
- [ ] HTTPS + secure cookies + real `SANCTUM_STATEFUL_DOMAINS`/CORS.
- [ ] Least-privilege DB role; secrets from the environment store.
- [ ] Supabase: session pooler (5432) + `DB_SSLMODE=require`; `php artisan db:check-supabase` green.
- [ ] `php artisan migrate --force` succeeds against a staging copy.
- [ ] Full test suite green; OpenAPI spec regenerated.
- [ ] Backup taken; restore tested; rollback documented.
- [ ] `storage/` and cache writable; permissions correct for the web user.
