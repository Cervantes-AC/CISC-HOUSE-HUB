-- PostgreSQL initialization for the CISC House Hub Docker Compose environment.
-- Runs once on first volume creation (docker-entrypoint-initdb.d).
-- The compose db service already creates the database + user via
-- POSTGRES_DB/POSTGRES_USER/POSTGRES_PASSWORD; this script adds the
-- test database and any server-level settings the app requires.

-- Test database (used by php artisan test with RefreshDatabase).
CREATE DATABASE cisc_house_hub_test OWNER cisc_app;

-- Pin the session timezone per-database so timestamptz comparisons are
-- consistent with Laravel's APP_TIMEZONE=UTC (architecture.md §5).
-- ALTER SYSTEM requires a server restart, so we use per-DB settings.
ALTER DATABASE cisc_house_hub SET timezone = 'UTC';
ALTER DATABASE cisc_house_hub_test SET timezone = 'UTC';
