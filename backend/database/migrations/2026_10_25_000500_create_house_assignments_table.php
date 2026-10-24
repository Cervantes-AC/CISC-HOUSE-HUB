<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

/**
 * Module 2: house assignment history. A student has at most one OPEN
 * assignment (partial unique index, constraints.md §4.2); transfers close
 * the previous row instead of deleting history.
 */
return new class extends Migration
{
    public function up(): void
    {
        DB::statement('
            CREATE TABLE house_assignments (
              id           BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
              student_id   BIGINT      NOT NULL REFERENCES students(id),
              house_id     SMALLINT    NOT NULL REFERENCES houses(id),
              assigned_by  BIGINT      NOT NULL REFERENCES users(id),
              assigned_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
              ended_at     TIMESTAMPTZ,
              reason       VARCHAR(300),
              CONSTRAINT house_assignments_period CHECK (ended_at IS NULL OR ended_at >= assigned_at)
            )
        ');
        DB::statement('
            CREATE UNIQUE INDEX house_assignments_one_active_uq
              ON house_assignments (student_id) WHERE ended_at IS NULL
        ');
        DB::statement('
            CREATE INDEX house_assignments_house_active_idx
              ON house_assignments (house_id) WHERE ended_at IS NULL
        ');
    }

    public function down(): void
    {
        DB::statement('DROP TABLE IF EXISTS house_assignments CASCADE');
    }
};
