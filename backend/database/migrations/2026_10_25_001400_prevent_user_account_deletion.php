<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

/**
 * Makes "accounts are never deleted" a database guarantee instead of a code
 * convention (audit §6 rule 4, D-05/D-08).
 *
 * Eight RESTRICT foreign keys already reference `users` (audit logs, attendance
 * attempts, point awards, events, assignments...), so a delete that carries any
 * history fails at the FK level anyway — and one that does not would silently
 * erase the identity those records point at. The lifecycle endpoints (approve /
 * reject / suspend / deactivate) are the supported path; there is no delete
 * route, policy ability, or UI action, and this trigger closes the last door.
 *
 * Mirrors the append-only guard already used on `audit_logs`
 * (2026_10_25_001100_create_audit_logs_table.php).
 *
 * Additive and independently revertible; TRUNCATE and DROP TABLE are not
 * affected, so test refreshes and migrations keep working.
 */
return new class extends Migration
{
    public function up(): void
    {
        DB::statement("
            CREATE OR REPLACE FUNCTION users_no_delete() RETURNS trigger AS \$\$
            BEGIN
              RAISE EXCEPTION 'User accounts cannot be deleted (actor %). Deactivate, suspend, or reject the account instead.', session_user;
            END;
            \$\$ LANGUAGE plpgsql
        ");

        DB::statement("
            CREATE TRIGGER users_no_delete_before_delete
              BEFORE DELETE ON users
              FOR EACH ROW EXECUTE FUNCTION users_no_delete()
        ");
    }

    public function down(): void
    {
        DB::statement('DROP TRIGGER IF EXISTS users_no_delete_before_delete ON users');
        DB::statement('DROP FUNCTION IF EXISTS users_no_delete()');
    }
};
