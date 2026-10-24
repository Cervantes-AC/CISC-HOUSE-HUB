<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

/**
 * Module 10: audit trail. Append-only — a DB trigger rejects UPDATE and
 * DELETE so ordinary users can never modify audit records
 * (constraints.md §4.7).
 */
return new class extends Migration
{
    public function up(): void
    {
        DB::statement('
            CREATE TABLE audit_logs (
              id             BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
              actor_user_id  BIGINT REFERENCES users(id),
              action         VARCHAR(60)  NOT NULL,
              entity_type    VARCHAR(40)  NOT NULL,
              entity_id      BIGINT,
              old_values     JSONB,
              new_values     JSONB,
              ip_address     INET,
              client_platform VARCHAR(20),
              created_at     TIMESTAMPTZ  NOT NULL DEFAULT now()
            )
        ');
        DB::statement('CREATE INDEX audit_logs_entity_idx ON audit_logs (entity_type, entity_id)');
        DB::statement('CREATE INDEX audit_logs_actor_idx  ON audit_logs (actor_user_id, created_at DESC)');
        DB::statement('CREATE INDEX audit_logs_time_idx   ON audit_logs (created_at DESC)');

        DB::statement("
            CREATE OR REPLACE FUNCTION audit_logs_immutable() RETURNS trigger AS \$\$
            BEGIN
              RAISE EXCEPTION 'audit_logs is append-only';
            END;
            \$\$ LANGUAGE plpgsql
        ");
        DB::statement('
            CREATE TRIGGER audit_logs_no_update_delete
              BEFORE UPDATE OR DELETE ON audit_logs
              FOR EACH ROW EXECUTE FUNCTION audit_logs_immutable()
        ');
    }

    public function down(): void
    {
        DB::statement('DROP FUNCTION IF EXISTS audit_logs_immutable() CASCADE');
        DB::statement('DROP TABLE IF EXISTS audit_logs CASCADE');
    }
};
