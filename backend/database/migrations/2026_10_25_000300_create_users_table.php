<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

/**
 * Module 7: users and access. Custom users table per the approved schema
 * (identity BIGINT, native user_role enum, password_hash only, officer
 * house CHECK) plus the refresh_tokens table for future token clients.
 */
return new class extends Migration
{
    public function up(): void
    {
        DB::statement("
            CREATE TABLE users (
              id             BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
              email          VARCHAR(255) NOT NULL,
              password_hash  VARCHAR(255) NOT NULL,
              full_name      VARCHAR(150) NOT NULL,
              role           user_role    NOT NULL,
              officer_house_id SMALLINT REFERENCES houses(id),
              is_active      BOOLEAN      NOT NULL DEFAULT TRUE,
              failed_logins  SMALLINT     NOT NULL DEFAULT 0,
              last_login_at  TIMESTAMPTZ,
              created_at     TIMESTAMPTZ  NOT NULL DEFAULT now(),
              updated_at     TIMESTAMPTZ  NOT NULL DEFAULT now(),
              CONSTRAINT users_email_format CHECK (email ~* '^[^@\s]+@[^@\s]+\\.[^@\s]+\$'),
              CONSTRAINT users_officer_has_house CHECK (role <> 'house_officer' OR officer_house_id IS NOT NULL)
            )
        ");
        DB::statement('CREATE UNIQUE INDEX users_email_lower_uq ON users (lower(email))');

        DB::statement('
            CREATE TABLE refresh_tokens (
              id          BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
              user_id     BIGINT      NOT NULL REFERENCES users(id) ON DELETE CASCADE,
              token_hash  CHAR(64)    NOT NULL UNIQUE,
              device      VARCHAR(100),
              expires_at  TIMESTAMPTZ NOT NULL,
              revoked_at  TIMESTAMPTZ,
              created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
            )
        ');
        DB::statement('CREATE INDEX refresh_tokens_user_idx ON refresh_tokens (user_id)');

        DB::statement('
            CREATE TRIGGER users_updated_at BEFORE UPDATE ON users
            FOR EACH ROW EXECUTE FUNCTION set_updated_at()
        ');
    }

    public function down(): void
    {
        DB::statement('DROP TABLE IF EXISTS refresh_tokens CASCADE');
        DB::statement('DROP TABLE IF EXISTS users CASCADE');
    }
};
