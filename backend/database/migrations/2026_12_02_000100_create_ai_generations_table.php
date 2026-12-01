<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

/**
 * One row per AI report summary request (course requirement T4): who asked,
 * which model answered, what it said, how long it took. Append-only like the
 * audit log: the input is stored as a hash, never the data itself.
 */
return new class extends Migration
{
    public function up(): void
    {
        DB::statement("
            CREATE TABLE ai_generations (
              id          BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
              user_id     BIGINT       NOT NULL REFERENCES users(id),
              kind        VARCHAR(20)  NOT NULL CHECK (kind IN ('attendance', 'membership', 'analytics')),
              model       VARCHAR(80),
              status      VARCHAR(10)  NOT NULL CHECK (status IN ('ok', 'fallback')),
              input_hash  CHAR(64)     NOT NULL,
              output      TEXT,
              error       VARCHAR(300),
              duration_ms INTEGER      NOT NULL CHECK (duration_ms >= 0),
              created_at  TIMESTAMPTZ  NOT NULL DEFAULT now()
            )
        ");
        DB::statement('CREATE INDEX ai_generations_user_idx ON ai_generations (user_id, created_at)');
    }

    public function down(): void
    {
        DB::statement('DROP TABLE IF EXISTS ai_generations');
    }
};
