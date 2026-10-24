<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

/**
 * Module 1: students. Deactivated, never hard-deleted (constraints.md §4.8).
 */
return new class extends Migration
{
    public function up(): void
    {
        DB::statement('
            CREATE TABLE students (
              id             BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
              student_number VARCHAR(20)  NOT NULL UNIQUE,
              user_id        BIGINT UNIQUE REFERENCES users(id) ON DELETE SET NULL,
              first_name     VARCHAR(80)  NOT NULL,
              middle_name    VARCHAR(80),
              last_name      VARCHAR(80)  NOT NULL,
              course         VARCHAR(100) NOT NULL,
              year_level     SMALLINT     NOT NULL CHECK (year_level BETWEEN 1 AND 6),
              is_active      BOOLEAN      NOT NULL DEFAULT TRUE,
              deactivated_at TIMESTAMPTZ,
              created_at     TIMESTAMPTZ  NOT NULL DEFAULT now(),
              updated_at     TIMESTAMPTZ  NOT NULL DEFAULT now(),
              CONSTRAINT students_deactivation_consistent CHECK (is_active OR deactivated_at IS NOT NULL)
            )
        ');
        DB::statement('CREATE INDEX students_name_idx   ON students (last_name, first_name)');
        DB::statement('CREATE INDEX students_course_idx ON students (course, year_level)');

        DB::statement('
            CREATE TRIGGER students_updated_at BEFORE UPDATE ON students
            FOR EACH ROW EXECUTE FUNCTION set_updated_at()
        ');
    }

    public function down(): void
    {
        DB::statement('DROP TABLE IF EXISTS students CASCADE');
    }
};
