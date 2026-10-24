<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

/**
 * Module 4: attendance (accepted check-ins, one per student per event)
 * and attendance_attempts (T4 traceability: every attempt, accepted or
 * rejected — the data source for the T5 evaluation).
 */
return new class extends Migration
{
    public function up(): void
    {
        DB::statement("
            CREATE TABLE attendance (
              id             BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
              event_id       BIGINT      NOT NULL REFERENCES events(id),
              student_id     BIGINT      NOT NULL REFERENCES students(id),
              house_id       SMALLINT    NOT NULL REFERENCES houses(id),
              method         attendance_method NOT NULL,
              checked_in_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
              distance_m     NUMERIC(8,1),
              gps_accuracy_m NUMERIC(8,1),
              recorded_by    BIGINT REFERENCES users(id),
              manual_reason  VARCHAR(300),
              created_at     TIMESTAMPTZ NOT NULL DEFAULT now(),
              CONSTRAINT attendance_one_per_event UNIQUE (event_id, student_id),
              CONSTRAINT attendance_manual_needs_officer CHECK (
                method <> 'manual' OR (recorded_by IS NOT NULL AND manual_reason IS NOT NULL)
              ),
              CONSTRAINT attendance_qr_needs_distance CHECK (
                method <> 'qr_geofence' OR distance_m IS NOT NULL
              )
            )
        ");
        DB::statement('CREATE INDEX attendance_event_house_idx ON attendance (event_id, house_id)');
        DB::statement('CREATE INDEX attendance_student_idx     ON attendance (student_id)');

        DB::statement("
            CREATE TABLE attendance_attempts (
              id              BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
              event_id        BIGINT         NOT NULL REFERENCES events(id),
              student_id      BIGINT         NOT NULL REFERENCES students(id),
              user_id         BIGINT         NOT NULL REFERENCES users(id),
              qr_token_ref    VARCHAR(64),
              result          attempt_result NOT NULL,
              reject_reason   reject_reason,
              distance_m      NUMERIC(8,1),
              gps_accuracy_m  NUMERIC(8,1),
              response_ms     INTEGER CHECK (response_ms >= 0),
              client_platform VARCHAR(20),
              model_version   VARCHAR(30) NOT NULL DEFAULT 'geofence-v1',
              created_at      TIMESTAMPTZ    NOT NULL DEFAULT now(),
              CONSTRAINT attempts_reason_matches_result CHECK (
                (result = 'accepted' AND reject_reason IS NULL)
                OR (result = 'rejected' AND reject_reason IS NOT NULL)
              )
            )
        ");
        DB::statement('CREATE INDEX attendance_attempts_event_idx ON attendance_attempts (event_id, created_at)');
    }

    public function down(): void
    {
        DB::statement('DROP TABLE IF EXISTS attendance_attempts CASCADE');
        DB::statement('DROP TABLE IF EXISTS attendance CASCADE');
    }
};
