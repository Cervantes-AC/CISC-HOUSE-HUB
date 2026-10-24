<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

/**
 * Module 3: events with geofence data (the project's enabling technology)
 * and the participating-houses pivot.
 */
return new class extends Migration
{
    public function up(): void
    {
        DB::statement("
            CREATE TABLE events (
              id                 BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
              title              VARCHAR(200) NOT NULL,
              description        TEXT,
              venue_name         VARCHAR(200) NOT NULL,
              venue_latitude     NUMERIC(9,6) CHECK (venue_latitude  BETWEEN -90  AND 90),
              venue_longitude    NUMERIC(9,6) CHECK (venue_longitude BETWEEN -180 AND 180),
              geofence_radius_m  INTEGER      CHECK (geofence_radius_m BETWEEN 10 AND 5000),
              max_gps_accuracy_m INTEGER      NOT NULL DEFAULT 50 CHECK (max_gps_accuracy_m > 0),
              starts_at          TIMESTAMPTZ  NOT NULL,
              ends_at            TIMESTAMPTZ  NOT NULL,
              checkin_opens_at   TIMESTAMPTZ,
              checkin_closes_at  TIMESTAMPTZ,
              status             event_status NOT NULL DEFAULT 'draft',
              qr_secret          VARCHAR(64)  NOT NULL,
              qr_rotation_secs   SMALLINT     NOT NULL DEFAULT 30 CHECK (qr_rotation_secs BETWEEN 10 AND 300),
              created_by         BIGINT       NOT NULL REFERENCES users(id),
              created_at         TIMESTAMPTZ  NOT NULL DEFAULT now(),
              updated_at         TIMESTAMPTZ  NOT NULL DEFAULT now(),
              CONSTRAINT events_time_order CHECK (ends_at > starts_at),
              CONSTRAINT events_checkin_window CHECK (
                checkin_opens_at IS NULL OR checkin_closes_at IS NULL OR checkin_closes_at > checkin_opens_at
              ),
              CONSTRAINT events_geofence_complete CHECK (
                (venue_latitude IS NULL AND venue_longitude IS NULL AND geofence_radius_m IS NULL)
                OR (venue_latitude IS NOT NULL AND venue_longitude IS NOT NULL AND geofence_radius_m IS NOT NULL)
              )
            )
        ");
        DB::statement('CREATE INDEX events_starts_idx ON events (starts_at)');
        DB::statement('CREATE INDEX events_status_idx ON events (status, starts_at)');

        DB::statement('
            CREATE TRIGGER events_updated_at BEFORE UPDATE ON events
            FOR EACH ROW EXECUTE FUNCTION set_updated_at()
        ');

        DB::statement('
            CREATE TABLE event_houses (
              event_id  BIGINT   NOT NULL REFERENCES events(id) ON DELETE CASCADE,
              house_id  SMALLINT NOT NULL REFERENCES houses(id),
              PRIMARY KEY (event_id, house_id)
            )
        ');
    }

    public function down(): void
    {
        DB::statement('DROP TABLE IF EXISTS event_houses CASCADE');
        DB::statement('DROP TABLE IF EXISTS events CASCADE');
    }
};
