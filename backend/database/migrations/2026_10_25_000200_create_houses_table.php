<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

/**
 * Module 2: houses — the three official houses (Java, Python, Perl).
 * Mirrors docs/db setup initial schema.text exactly.
 */
return new class extends Migration
{
    public function up(): void
    {
        DB::statement("
            CREATE TABLE houses (
              id           SMALLINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
              name         VARCHAR(30)  NOT NULL UNIQUE,
              color_hex    CHAR(7)      NOT NULL CHECK (color_hex ~ '^#[0-9A-Fa-f]{6}\$'),
              motto        VARCHAR(200),
              description  TEXT,
              created_at   TIMESTAMPTZ  NOT NULL DEFAULT now(),
              updated_at   TIMESTAMPTZ  NOT NULL DEFAULT now()
            )
        ");
        DB::statement('
            CREATE TRIGGER houses_updated_at BEFORE UPDATE ON houses
            FOR EACH ROW EXECUTE FUNCTION set_updated_at()
        ');
    }

    public function down(): void
    {
        DB::statement('DROP TABLE IF EXISTS houses CASCADE');
    }
};
