<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

/**
 * Module 5: point rules and the point award ledger. Ledger rows are never
 * edited or deleted — only voided with complete void data
 * (constraints.md §4.6).
 */
return new class extends Migration
{
    public function up(): void
    {
        DB::statement('
            CREATE TABLE point_rules (
              id          INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
              name        VARCHAR(120) NOT NULL UNIQUE,
              description TEXT,
              points      INTEGER      NOT NULL CHECK (points <> 0),
              is_active   BOOLEAN      NOT NULL DEFAULT TRUE,
              created_by  BIGINT       NOT NULL REFERENCES users(id),
              created_at  TIMESTAMPTZ  NOT NULL DEFAULT now(),
              updated_at  TIMESTAMPTZ  NOT NULL DEFAULT now()
            )
        ');

        DB::statement('
            CREATE TABLE point_awards (
              id          BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
              house_id    SMALLINT    NOT NULL REFERENCES houses(id),
              event_id    BIGINT      REFERENCES events(id),
              rule_id     INTEGER     REFERENCES point_rules(id),
              points      INTEGER     NOT NULL CHECK (points <> 0),
              remarks     VARCHAR(300),
              awarded_by  BIGINT      NOT NULL REFERENCES users(id),
              awarded_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
              voided_at   TIMESTAMPTZ,
              voided_by   BIGINT      REFERENCES users(id),
              void_reason VARCHAR(300),
              CONSTRAINT point_awards_needs_source CHECK (event_id IS NOT NULL OR rule_id IS NOT NULL),
              CONSTRAINT point_awards_void_complete CHECK (
                (voided_at IS NULL AND voided_by IS NULL AND void_reason IS NULL)
                OR (voided_at IS NOT NULL AND voided_by IS NOT NULL AND void_reason IS NOT NULL)
              )
            )
        ');
        DB::statement('CREATE INDEX point_awards_house_idx ON point_awards (house_id) WHERE voided_at IS NULL');
        DB::statement('CREATE INDEX point_awards_event_idx ON point_awards (event_id)');
    }

    public function down(): void
    {
        DB::statement('DROP TABLE IF EXISTS point_awards CASCADE');
        DB::statement('DROP TABLE IF EXISTS point_rules CASCADE');
    }
};
