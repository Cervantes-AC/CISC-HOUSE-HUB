<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

/**
 * PostgreSQL enumerated types and shared functions for the approved
 * schema (docs/db setup initial schema.text). Native PG enums are used
 * because constraints.md §2 requires enum types, partial unique indexes,
 * and triggers — features MySQL/SQLite do not provide.
 *
 * Creation is wrapped in DO blocks that swallow duplicate_object so the
 * migration is safe under `migrate:fresh` (which drops tables but leaves
 * custom types and functions in place).
 */
return new class extends Migration
{
    /**
     * @param  list<string>  $values
     */
    private function createType(string $name, array $values): void
    {
        $list = implode(', ', array_map(fn (string $v) => "'{$v}'", $values));

        DB::statement("
            DO \$\$ BEGIN
                CREATE TYPE {$name} AS ENUM ({$list});
            EXCEPTION WHEN duplicate_object THEN NULL;
            END \$\$;
        ");
    }

    public function up(): void
    {
        $this->createType('user_role', ['admin', 'house_officer', 'faculty', 'student']);
        $this->createType('event_status', ['draft', 'scheduled', 'ongoing', 'completed', 'cancelled']);
        $this->createType('attendance_method', ['qr_geofence', 'manual']);
        $this->createType('attempt_result', ['accepted', 'rejected']);
        $this->createType('reject_reason', [
            'invalid_qr', 'expired_qr', 'outside_geofence', 'poor_gps_accuracy',
            'house_not_allowed', 'duplicate', 'event_not_open', 'no_house_assigned', 'no_location',
        ]);
        $this->createType('notification_type', ['announcement', 'event_created', 'event_reminder', 'points_awarded', 'system']);

        // Shared trigger function: keep updated_at current on UPDATE.
        DB::statement('
            CREATE OR REPLACE FUNCTION set_updated_at() RETURNS trigger AS $$
            BEGIN
              NEW.updated_at = now();
              RETURN NEW;
            END;
            $$ LANGUAGE plpgsql
        ');
    }

    public function down(): void
    {
        DB::statement('DROP FUNCTION IF EXISTS set_updated_at() CASCADE');
        foreach ([
            'notification_type', 'reject_reason', 'attempt_result',
            'attendance_method', 'event_status', 'user_role',
        ] as $type) {
            DB::statement("DROP TYPE IF EXISTS {$type} CASCADE");
        }
    }
};
