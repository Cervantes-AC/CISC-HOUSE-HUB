-- Check-in attempts without names or account ids, for the field trial (run with psql --csv).
SELECT id AS attempt, event_id, result, reject_reason, distance_m, gps_accuracy_m,
       response_ms, client_platform, model_version, created_at
FROM attendance_attempts
ORDER BY created_at;
