<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

/**
 * Stage 1b (audit §8.3): additive account-lifecycle columns on `users`.
 *
 * Everything here is backward compatible. `is_active` stays authoritative for
 * login and is never repurposed or dropped this phase; the new `account_status`
 * column is backfilled to agree with it and then kept consistent by a CHECK and
 * the User model's saving hook. `status_changed_by` records which administrator
 * last drove a lifecycle transition (D-20 audit depth).
 *
 * `archived_at` is reserved for the future `archived` state (audit §8.3 optional)
 * and is intentionally unused this phase.
 */
return new class extends Migration
{
    public function up(): void
    {
        DB::statement('ALTER TABLE users ADD COLUMN account_status user_account_status NULL');
        DB::statement('ALTER TABLE users ADD COLUMN status_changed_by BIGINT NULL REFERENCES users(id) ON DELETE RESTRICT');
        DB::statement('ALTER TABLE users ADD COLUMN status_reason VARCHAR(255) NULL');
        DB::statement('ALTER TABLE users ADD COLUMN archived_at TIMESTAMPTZ NULL');

        // Backfill so the two representations never diverge for existing rows.
        DB::statement("
            UPDATE users SET account_status = CASE
                WHEN is_active THEN 'active'::user_account_status
                WHEN role = 'student' THEN 'pending'::user_account_status
                ELSE 'deactivated'::user_account_status
            END
            WHERE account_status IS NULL
        ");

        // Once populated, `is_active` and `account_status` must agree on "active".
        DB::statement("
            ALTER TABLE users ADD CONSTRAINT users_account_status_is_active_consistent
            CHECK (account_status IS NULL OR ((account_status = 'active') = is_active))
        ");

        // Directory role/status filters were sequential scans (audit §1.3).
        DB::statement('CREATE INDEX users_role_idx ON users (role)');
        DB::statement('CREATE INDEX users_is_active_idx ON users (is_active)');
        DB::statement('CREATE INDEX users_account_status_idx ON users (account_status)');
    }

    public function down(): void
    {
        DB::statement('DROP INDEX IF EXISTS users_account_status_idx');
        DB::statement('DROP INDEX IF EXISTS users_is_active_idx');
        DB::statement('DROP INDEX IF EXISTS users_role_idx');
        DB::statement('ALTER TABLE users DROP CONSTRAINT IF EXISTS users_account_status_is_active_consistent');
        DB::statement('ALTER TABLE users DROP COLUMN IF EXISTS archived_at');
        DB::statement('ALTER TABLE users DROP COLUMN IF EXISTS status_reason');
        DB::statement('ALTER TABLE users DROP COLUMN IF EXISTS status_changed_by');
        DB::statement('ALTER TABLE users DROP COLUMN IF EXISTS account_status');
    }
};
