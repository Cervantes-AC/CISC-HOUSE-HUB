# Backup, Restore & Migration Rollback

Phase 8 deliverable (`security-checklist.md` §9, `backend.md` §11/§14).

## 1. Database backup

The application database (`cisc_house_hub`) and its test counterpart are
managed by PostgreSQL 17.

### Manual snapshot (local dev)

```bash
pg_dump -U cisc_app -d cisc_house_hub -F c -f backup_$(date +%Y%m%d_%H%M).dump
```

`-F c` produces a custom-format archive restorable with `pg_restore` and
selective enough to restore a single table if needed.

### Docker Compose environment

```bash
docker compose exec db pg_dump -U cisc_app -d cisc_house_hub -F c > backup.dump
```

### Scheduled backup (production)

Use `pg_dump` via cron or a managed database provider. Store dumps
**off-host** (institutional NAS or object storage) with at least 7 daily
and 4 monthly retention (confirm with adviser).

### Automatic daily backup (Docker Compose)

The `backup` service dumps the database when it starts and then every 24 hours into
the `backups` volume. It deletes dumps older than `BACKUP_KEEP_DAYS` (14) only after a
new dump succeeds.

```bash
docker compose logs backup                         # check the last result
docker compose exec backup sh /backup.sh once      # back up now
docker compose exec backup ls -l /backups
docker compose cp backup:/backups/<file>.dump .    # copy one off the server
```

The volume is on the same machine as the database. It does not protect against losing
that machine, so copy dumps elsewhere regularly. `docker compose down -v` deletes the volume.

## 2. Restore procedure

```bash
# Drop and recreate the database (destructive — confirm twice).
psql -U postgres -c "DROP DATABASE IF EXISTS cisc_house_hub;"
psql -U postgres -c "CREATE DATABASE cisc_house_hub OWNER cisc_app;"

# Restore the custom-format dump.
pg_restore -U cisc_app -d cisc_house_hub --no-owner backup_YYYYMMDD_HHMM.dump
```

For the Docker Compose setup:

```bash
docker compose exec -T db psql -U postgres -c "DROP DATABASE IF EXISTS cisc_house_hub;"
docker compose exec -T db psql -U postgres -c "CREATE DATABASE cisc_house_hub OWNER cisc_app;"
docker compose exec -T db pg_restore -U cisc_app -d cisc_house_hub --no-owner < backup.dump
```

**Verify restore:** `php artisan migrate --force` should report
`Nothing to migrate` (schema matches), and
`php artisan test` should pass against the restored data.

## 3. Migration rollback

Laravel migrations are reversible by design.

| Scope | Command |
|-------|---------|
| Last batch | `php artisan migrate:rollback` |
| N batches | `php artisan migrate:rollback --step=N` |
| Everything (DESTRUCTIVE) | `php artisan migrate:fresh` |
| Specific migration | `php artisan migrate:refresh --path=database/migrations/2026_10_01_000000_create_houses_table.php` |

The `audit_logs` append-only trigger and `house_rankings` view are recreated
by their respective migration files, so `migrate:fresh` restores them.

**Production rule:** never run `migrate:fresh` — use forward-only migrations
with `--force`. Rollbacks in production are only for the most recent batch;
older migrations that have live data require a targeted data migration to
undo.

## 4. What to back up beyond the database

- `backend/.env` (or the orchestrator secret store) — never committed.
- `storage/` (uploaded files, if any; currently unused but reserved).
- The `api.json` Scramble export is regenerable (`php artisan scramble:export`)
  and does not need separate backup.

## 5. DR rehearsal checklist

- [ ] Restore from the latest dump into a scratch database.
- [ ] `php artisan migrate --force` reports no pending migrations.
- [ ] `php artisan test` (full suite) passes against the restored data.
- [ ] Confirm `audit_logs` trigger is active (UPDATE/DELETE raise).
- [ ] Confirm `house_rankings` view returns current standings.
- [ ] Document restore elapsed time.

## 6. Restore test record

| Item | Result |
|---|---|
| Date | 2 December 2026 (Asia/Manila) |
| Source | Local test database `cisc_house_hub_test` with sample data, PostgreSQL 17 |
| Backup | `pg_dump -F c`, 267,546 bytes |
| Restore target | Empty database in a temporary `postgres:17-alpine` container |
| Command | `pg_restore --no-owner --exit-on-error` |
| Outcome | Exit code 0 in about 1 second |

Row counts matched between source and restored database:

| Checked | Count |
|---|---|
| users | 749 |
| students | 737 |
| house_assignments | 738 |
| events | 19 |
| attendance | 1,911 |
| point_awards | 36 |
| audit_logs | 212 |
| database triggers | 7 |
| total points in `house_rankings` | 560 |

This tested the dump and restore commands on sample data. It was not run against the deployed server's database, and trigger behaviour was not exercised after restoring.
