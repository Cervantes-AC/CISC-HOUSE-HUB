<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

/**
 * Module 9: announcements and notifications.
 */
return new class extends Migration
{
    public function up(): void
    {
        DB::statement('
            CREATE TABLE announcements (
              id            BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
              title         VARCHAR(200) NOT NULL,
              body          TEXT         NOT NULL,
              house_id      SMALLINT     REFERENCES houses(id),
              is_pinned     BOOLEAN      NOT NULL DEFAULT FALSE,
              author_id     BIGINT       NOT NULL REFERENCES users(id),
              published_at  TIMESTAMPTZ,
              expires_at    TIMESTAMPTZ,
              created_at    TIMESTAMPTZ  NOT NULL DEFAULT now(),
              updated_at    TIMESTAMPTZ  NOT NULL DEFAULT now(),
              CONSTRAINT announcements_expiry CHECK (expires_at IS NULL OR published_at IS NULL OR expires_at > published_at)
            )
        ');
        DB::statement('CREATE INDEX announcements_feed_idx ON announcements (published_at DESC) WHERE published_at IS NOT NULL');
        DB::statement('
            CREATE TRIGGER announcements_updated_at BEFORE UPDATE ON announcements
            FOR EACH ROW EXECUTE FUNCTION set_updated_at()
        ');

        DB::statement('
            CREATE TABLE notifications (
              id               BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
              user_id          BIGINT            NOT NULL REFERENCES users(id) ON DELETE CASCADE,
              type             notification_type NOT NULL,
              title            VARCHAR(200)      NOT NULL,
              body             TEXT,
              announcement_id  BIGINT REFERENCES announcements(id) ON DELETE CASCADE,
              event_id         BIGINT REFERENCES events(id) ON DELETE CASCADE,
              scheduled_for    TIMESTAMPTZ NOT NULL DEFAULT now(),
              read_at          TIMESTAMPTZ,
              created_at       TIMESTAMPTZ NOT NULL DEFAULT now()
            )
        ');
        DB::statement('CREATE INDEX notifications_inbox_idx  ON notifications (user_id, scheduled_for DESC)');
        DB::statement('CREATE INDEX notifications_unread_idx ON notifications (user_id) WHERE read_at IS NULL');
    }

    public function down(): void
    {
        DB::statement('DROP TABLE IF EXISTS notifications CASCADE');
        DB::statement('DROP TABLE IF EXISTS announcements CASCADE');
    }
};
