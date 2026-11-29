# Database Schema

PostgreSQL. The sections from "Tables" down were generated from the local test database after `migrate:fresh` of the repository migrations. They do not describe any hosted or production database. This audit added no migration.

## Relationships

- `users` 1 to 0..1 `students` (`students.user_id`, unique).
- `students` 1 to many `house_assignments`. At most one open row (`ended_at IS NULL`) per student. A transfer closes one row and opens another.
- `events` many to many `houses` through `event_houses`.
- `attendance` is unique per (`event_id`, `student_id`). `attendance_attempts` records accepted and rejected QR attempts.
- `point_awards` is a ledger: rows are voided, never edited. The `house_rankings` view excludes voided rows.
- `users` cannot be deleted (trigger). `audit_logs` cannot be updated or deleted (trigger).
- `refresh_tokens` is created by a migration. No model for it exists in `app/Models`; API tokens use `personal_access_tokens`.

## Tables

### announcements

| Column | Type | Nullable | Default |
|---|---|---|---|
| id | int8 | no |  |
| title | varchar(200) | no |  |
| body | text | no |  |
| house_id | int2 | yes |  |
| is_pinned | bool | no | false |
| author_id | int8 | no |  |
| published_at | timestamptz | yes |  |
| expires_at | timestamptz | yes |  |
| created_at | timestamptz | no | now() |
| updated_at | timestamptz | no | now() |

Constraints:

- `announcements_expiry`: `CHECK (((expires_at IS NULL) OR (published_at IS NULL) OR (expires_at > published_at)))`
- `announcements_author_id_fkey`: `FOREIGN KEY (author_id) REFERENCES users(id)`
- `announcements_house_id_fkey`: `FOREIGN KEY (house_id) REFERENCES houses(id)`
- `announcements_pkey`: `PRIMARY KEY (id)`

### attendance

| Column | Type | Nullable | Default |
|---|---|---|---|
| id | int8 | no |  |
| event_id | int8 | no |  |
| student_id | int8 | no |  |
| house_id | int2 | no |  |
| method | attendance_method | no |  |
| checked_in_at | timestamptz | no | now() |
| distance_m | numeric | yes |  |
| gps_accuracy_m | numeric | yes |  |
| recorded_by | int8 | yes |  |
| manual_reason | varchar(300) | yes |  |
| created_at | timestamptz | no | now() |

Constraints:

- `attendance_manual_needs_officer`: `CHECK (((method <> 'manual'::attendance_method) OR ((recorded_by IS NOT NULL) AND (manual_reason IS NOT NULL))))`
- `attendance_qr_needs_distance`: `CHECK (((method <> 'qr_geofence'::attendance_method) OR (distance_m IS NOT NULL)))`
- `attendance_event_id_fkey`: `FOREIGN KEY (event_id) REFERENCES events(id)`
- `attendance_house_id_fkey`: `FOREIGN KEY (house_id) REFERENCES houses(id)`
- `attendance_recorded_by_fkey`: `FOREIGN KEY (recorded_by) REFERENCES users(id)`
- `attendance_student_id_fkey`: `FOREIGN KEY (student_id) REFERENCES students(id)`
- `attendance_pkey`: `PRIMARY KEY (id)`
- `attendance_one_per_event`: `UNIQUE (event_id, student_id)`

### attendance_attempts

| Column | Type | Nullable | Default |
|---|---|---|---|
| id | int8 | no |  |
| event_id | int8 | no |  |
| student_id | int8 | no |  |
| user_id | int8 | no |  |
| qr_token_ref | varchar(64) | yes |  |
| result | attempt_result | no |  |
| reject_reason | reject_reason | yes |  |
| distance_m | numeric | yes |  |
| gps_accuracy_m | numeric | yes |  |
| response_ms | int4 | yes |  |
| client_platform | varchar(20) | yes |  |
| model_version | varchar(30) | no | 'geofence-v1'::character varying |
| created_at | timestamptz | no | now() |

Constraints:

- `attempts_reason_matches_result`: `CHECK ((((result = 'accepted'::attempt_result) AND (reject_reason IS NULL)) OR ((result = 'rejected'::attempt_result) AND (reject_reason IS NOT NULL))))`
- `attendance_attempts_response_ms_check`: `CHECK ((response_ms >= 0))`
- `attendance_attempts_event_id_fkey`: `FOREIGN KEY (event_id) REFERENCES events(id)`
- `attendance_attempts_student_id_fkey`: `FOREIGN KEY (student_id) REFERENCES students(id)`
- `attendance_attempts_user_id_fkey`: `FOREIGN KEY (user_id) REFERENCES users(id)`
- `attendance_attempts_pkey`: `PRIMARY KEY (id)`

### audit_logs

| Column | Type | Nullable | Default |
|---|---|---|---|
| id | int8 | no |  |
| actor_user_id | int8 | yes |  |
| action | varchar(60) | no |  |
| entity_type | varchar(40) | no |  |
| entity_id | int8 | yes |  |
| old_values | jsonb | yes |  |
| new_values | jsonb | yes |  |
| ip_address | inet | yes |  |
| client_platform | varchar(20) | yes |  |
| created_at | timestamptz | no | now() |

Constraints:

- `audit_logs_actor_user_id_fkey`: `FOREIGN KEY (actor_user_id) REFERENCES users(id)`
- `audit_logs_pkey`: `PRIMARY KEY (id)`

### cache

| Column | Type | Nullable | Default |
|---|---|---|---|
| key | varchar(255) | no |  |
| value | text | no |  |
| expiration | int4 | no |  |

Constraints:

- `cache_pkey`: `PRIMARY KEY (key)`

### cache_locks

| Column | Type | Nullable | Default |
|---|---|---|---|
| key | varchar(255) | no |  |
| owner | varchar(255) | no |  |
| expiration | int4 | no |  |

Constraints:

- `cache_locks_pkey`: `PRIMARY KEY (key)`

### event_houses

| Column | Type | Nullable | Default |
|---|---|---|---|
| event_id | int8 | no |  |
| house_id | int2 | no |  |

Constraints:

- `event_houses_event_id_fkey`: `FOREIGN KEY (event_id) REFERENCES events(id) ON DELETE CASCADE`
- `event_houses_house_id_fkey`: `FOREIGN KEY (house_id) REFERENCES houses(id)`
- `event_houses_pkey`: `PRIMARY KEY (event_id, house_id)`

### events

| Column | Type | Nullable | Default |
|---|---|---|---|
| id | int8 | no |  |
| title | varchar(200) | no |  |
| description | text | yes |  |
| venue_name | varchar(200) | no |  |
| venue_latitude | numeric | yes |  |
| venue_longitude | numeric | yes |  |
| geofence_radius_m | int4 | yes |  |
| max_gps_accuracy_m | int4 | no | 50 |
| starts_at | timestamptz | no |  |
| ends_at | timestamptz | no |  |
| checkin_opens_at | timestamptz | yes |  |
| checkin_closes_at | timestamptz | yes |  |
| status | event_status | no | 'draft'::event_status |
| qr_secret | varchar(64) | no |  |
| qr_rotation_secs | int2 | no | 30 |
| created_by | int8 | no |  |
| created_at | timestamptz | no | now() |
| updated_at | timestamptz | no | now() |

Constraints:

- `events_checkin_window`: `CHECK (((checkin_opens_at IS NULL) OR (checkin_closes_at IS NULL) OR (checkin_closes_at > checkin_opens_at)))`
- `events_geofence_complete`: `CHECK ((((venue_latitude IS NULL) AND (venue_longitude IS NULL) AND (geofence_radius_m IS NULL)) OR ((venue_latitude IS NOT NULL) AND (venue_longitude IS NOT NULL) AND (geofence_radius_m IS NOT NULL))))`
- `events_geofence_radius_m_check`: `CHECK (((geofence_radius_m >= 10) AND (geofence_radius_m <= 5000)))`
- `events_max_gps_accuracy_m_check`: `CHECK ((max_gps_accuracy_m > 0))`
- `events_qr_rotation_secs_check`: `CHECK (((qr_rotation_secs >= 10) AND (qr_rotation_secs <= 300)))`
- `events_time_order`: `CHECK ((ends_at > starts_at))`
- `events_venue_latitude_check`: `CHECK (((venue_latitude >= ('-90'::integer)::numeric) AND (venue_latitude <= (90)::numeric)))`
- `events_venue_longitude_check`: `CHECK (((venue_longitude >= ('-180'::integer)::numeric) AND (venue_longitude <= (180)::numeric)))`
- `events_created_by_fkey`: `FOREIGN KEY (created_by) REFERENCES users(id)`
- `events_pkey`: `PRIMARY KEY (id)`

### failed_jobs

| Column | Type | Nullable | Default |
|---|---|---|---|
| id | int8 | no | nextval('failed_jobs_id_seq'::regclass) |
| uuid | varchar(255) | no |  |
| connection | text | no |  |
| queue | text | no |  |
| payload | text | no |  |
| exception | text | no |  |
| failed_at | timestamp | no | CURRENT_TIMESTAMP |

Constraints:

- `failed_jobs_pkey`: `PRIMARY KEY (id)`
- `failed_jobs_uuid_unique`: `UNIQUE (uuid)`

### house_assignments

| Column | Type | Nullable | Default |
|---|---|---|---|
| id | int8 | no |  |
| student_id | int8 | no |  |
| house_id | int2 | no |  |
| assigned_by | int8 | no |  |
| assigned_at | timestamptz | no | now() |
| ended_at | timestamptz | yes |  |
| reason | varchar(300) | yes |  |

Constraints:

- `house_assignments_period`: `CHECK (((ended_at IS NULL) OR (ended_at >= assigned_at)))`
- `house_assignments_assigned_by_fkey`: `FOREIGN KEY (assigned_by) REFERENCES users(id)`
- `house_assignments_house_id_fkey`: `FOREIGN KEY (house_id) REFERENCES houses(id)`
- `house_assignments_student_id_fkey`: `FOREIGN KEY (student_id) REFERENCES students(id)`
- `house_assignments_pkey`: `PRIMARY KEY (id)`

### house_rankings (view)

| Column | Type | Nullable | Default |
|---|---|---|---|
| house_id | int2 | yes |  |
| name | varchar(30) | yes |  |
| total_points | int4 | yes |  |
| rank | int8 | yes |  |

### houses

| Column | Type | Nullable | Default |
|---|---|---|---|
| id | int2 | no |  |
| name | varchar(30) | no |  |
| color_hex | bpchar(7) | no |  |
| motto | varchar(200) | yes |  |
| description | text | yes |  |
| created_at | timestamptz | no | now() |
| updated_at | timestamptz | no | now() |

Constraints:

- `houses_color_hex_check`: `CHECK ((color_hex ~ '^#[0-9A-Fa-f]{6}$'::text))`
- `houses_pkey`: `PRIMARY KEY (id)`
- `houses_name_key`: `UNIQUE (name)`

### job_batches

| Column | Type | Nullable | Default |
|---|---|---|---|
| id | varchar(255) | no |  |
| name | varchar(255) | no |  |
| total_jobs | int4 | no |  |
| pending_jobs | int4 | no |  |
| failed_jobs | int4 | no |  |
| failed_job_ids | text | no |  |
| options | text | yes |  |
| cancelled_at | int4 | yes |  |
| created_at | int4 | no |  |
| finished_at | int4 | yes |  |

Constraints:

- `job_batches_pkey`: `PRIMARY KEY (id)`

### jobs

| Column | Type | Nullable | Default |
|---|---|---|---|
| id | int8 | no | nextval('jobs_id_seq'::regclass) |
| queue | varchar(255) | no |  |
| payload | text | no |  |
| attempts | int2 | no |  |
| reserved_at | int4 | yes |  |
| available_at | int4 | no |  |
| created_at | int4 | no |  |

Constraints:

- `jobs_pkey`: `PRIMARY KEY (id)`

### migrations

| Column | Type | Nullable | Default |
|---|---|---|---|
| id | int4 | no | nextval('migrations_id_seq'::regclass) |
| migration | varchar(255) | no |  |
| batch | int4 | no |  |

Constraints:

- `migrations_pkey`: `PRIMARY KEY (id)`

### notifications

| Column | Type | Nullable | Default |
|---|---|---|---|
| id | int8 | no |  |
| user_id | int8 | no |  |
| type | notification_type | no |  |
| title | varchar(200) | no |  |
| body | text | yes |  |
| announcement_id | int8 | yes |  |
| event_id | int8 | yes |  |
| scheduled_for | timestamptz | no | now() |
| read_at | timestamptz | yes |  |
| created_at | timestamptz | no | now() |

Constraints:

- `notifications_announcement_id_fkey`: `FOREIGN KEY (announcement_id) REFERENCES announcements(id) ON DELETE CASCADE`
- `notifications_event_id_fkey`: `FOREIGN KEY (event_id) REFERENCES events(id) ON DELETE CASCADE`
- `notifications_user_id_fkey`: `FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE`
- `notifications_pkey`: `PRIMARY KEY (id)`

### password_reset_tokens

| Column | Type | Nullable | Default |
|---|---|---|---|
| email | varchar(255) | no |  |
| token | varchar(255) | no |  |
| created_at | timestamp | yes |  |

Constraints:

- `password_reset_tokens_pkey`: `PRIMARY KEY (email)`

### personal_access_tokens

| Column | Type | Nullable | Default |
|---|---|---|---|
| id | int8 | no | nextval('personal_access_tokens_id_seq'::regclass) |
| tokenable_type | varchar(255) | no |  |
| tokenable_id | int8 | no |  |
| name | text | no |  |
| token | varchar(64) | no |  |
| abilities | text | yes |  |
| last_used_at | timestamp | yes |  |
| expires_at | timestamp | yes |  |
| created_at | timestamp | yes |  |
| updated_at | timestamp | yes |  |

Constraints:

- `personal_access_tokens_pkey`: `PRIMARY KEY (id)`
- `personal_access_tokens_token_unique`: `UNIQUE (token)`

### point_awards

| Column | Type | Nullable | Default |
|---|---|---|---|
| id | int8 | no |  |
| house_id | int2 | no |  |
| event_id | int8 | yes |  |
| rule_id | int4 | yes |  |
| points | int4 | no |  |
| remarks | varchar(300) | yes |  |
| awarded_by | int8 | no |  |
| awarded_at | timestamptz | no | now() |
| voided_at | timestamptz | yes |  |
| voided_by | int8 | yes |  |
| void_reason | varchar(300) | yes |  |

Constraints:

- `point_awards_needs_source`: `CHECK (((event_id IS NOT NULL) OR (rule_id IS NOT NULL)))`
- `point_awards_points_check`: `CHECK ((points <> 0))`
- `point_awards_void_complete`: `CHECK ((((voided_at IS NULL) AND (voided_by IS NULL) AND (void_reason IS NULL)) OR ((voided_at IS NOT NULL) AND (voided_by IS NOT NULL) AND (void_reason IS NOT NULL))))`
- `point_awards_awarded_by_fkey`: `FOREIGN KEY (awarded_by) REFERENCES users(id)`
- `point_awards_event_id_fkey`: `FOREIGN KEY (event_id) REFERENCES events(id)`
- `point_awards_house_id_fkey`: `FOREIGN KEY (house_id) REFERENCES houses(id)`
- `point_awards_rule_id_fkey`: `FOREIGN KEY (rule_id) REFERENCES point_rules(id)`
- `point_awards_voided_by_fkey`: `FOREIGN KEY (voided_by) REFERENCES users(id)`
- `point_awards_pkey`: `PRIMARY KEY (id)`

### point_rules

| Column | Type | Nullable | Default |
|---|---|---|---|
| id | int4 | no |  |
| name | varchar(120) | no |  |
| description | text | yes |  |
| points | int4 | no |  |
| is_active | bool | no | true |
| created_by | int8 | no |  |
| created_at | timestamptz | no | now() |
| updated_at | timestamptz | no | now() |

Constraints:

- `point_rules_points_check`: `CHECK ((points <> 0))`
- `point_rules_created_by_fkey`: `FOREIGN KEY (created_by) REFERENCES users(id)`
- `point_rules_pkey`: `PRIMARY KEY (id)`
- `point_rules_name_key`: `UNIQUE (name)`

### refresh_tokens

| Column | Type | Nullable | Default |
|---|---|---|---|
| id | int8 | no |  |
| user_id | int8 | no |  |
| token_hash | bpchar(64) | no |  |
| device | varchar(100) | yes |  |
| expires_at | timestamptz | no |  |
| revoked_at | timestamptz | yes |  |
| created_at | timestamptz | no | now() |

Constraints:

- `refresh_tokens_user_id_fkey`: `FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE`
- `refresh_tokens_pkey`: `PRIMARY KEY (id)`
- `refresh_tokens_token_hash_key`: `UNIQUE (token_hash)`

### sessions

| Column | Type | Nullable | Default |
|---|---|---|---|
| id | varchar(255) | no |  |
| user_id | int8 | yes |  |
| ip_address | varchar(45) | yes |  |
| user_agent | text | yes |  |
| payload | text | no |  |
| last_activity | int4 | no |  |

Constraints:

- `sessions_pkey`: `PRIMARY KEY (id)`

### students

| Column | Type | Nullable | Default |
|---|---|---|---|
| id | int8 | no |  |
| student_number | varchar(20) | no |  |
| user_id | int8 | yes |  |
| first_name | varchar(80) | no |  |
| middle_name | varchar(80) | yes |  |
| last_name | varchar(80) | no |  |
| course | varchar(100) | no |  |
| year_level | int2 | no |  |
| is_active | bool | no | true |
| deactivated_at | timestamptz | yes |  |
| created_at | timestamptz | no | now() |
| updated_at | timestamptz | no | now() |

Constraints:

- `students_deactivation_consistent`: `CHECK ((is_active OR (deactivated_at IS NOT NULL)))`
- `students_year_level_check`: `CHECK (((year_level >= 1) AND (year_level <= 6)))`
- `students_user_id_fkey`: `FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE SET NULL`
- `students_pkey`: `PRIMARY KEY (id)`
- `students_student_number_key`: `UNIQUE (student_number)`
- `students_user_id_key`: `UNIQUE (user_id)`

### users

| Column | Type | Nullable | Default |
|---|---|---|---|
| id | int8 | no |  |
| email | varchar(255) | no |  |
| password_hash | varchar(255) | no |  |
| full_name | varchar(150) | no |  |
| role | user_role | no |  |
| officer_house_id | int2 | yes |  |
| is_active | bool | no | true |
| failed_logins | int2 | no | 0 |
| last_login_at | timestamptz | yes |  |
| created_at | timestamptz | no | now() |
| updated_at | timestamptz | no | now() |
| account_status | user_account_status | yes |  |
| status_changed_by | int8 | yes |  |
| status_reason | varchar(255) | yes |  |
| archived_at | timestamptz | yes |  |

Constraints:

- `users_account_status_is_active_consistent`: `CHECK (((account_status IS NULL) OR ((account_status = 'active'::user_account_status) = is_active)))`
- `users_email_format`: `CHECK (((email)::text ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$'::text))`
- `users_officer_has_house`: `CHECK (((role <> 'house_officer'::user_role) OR (officer_house_id IS NOT NULL)))`
- `users_officer_house_id_fkey`: `FOREIGN KEY (officer_house_id) REFERENCES houses(id)`
- `users_status_changed_by_fkey`: `FOREIGN KEY (status_changed_by) REFERENCES users(id) ON DELETE RESTRICT`
- `users_pkey`: `PRIMARY KEY (id)`

## Enum types

- `attempt_result`: accepted, rejected
- `attendance_method`: qr_geofence, manual
- `event_status`: draft, scheduled, ongoing, completed, cancelled
- `notification_type`: announcement, event_created, event_reminder, points_awarded, system
- `reject_reason`: invalid_qr, expired_qr, outside_geofence, poor_gps_accuracy, house_not_allowed, duplicate, event_not_open, no_house_assigned, no_location
- `user_account_status`: pending, active, suspended, deactivated, invited
- `user_role`: admin, house_officer, faculty, student

## Triggers

- `announcements_updated_at` on `announcements`
- `audit_logs_no_update_delete` on `audit_logs`
- `events_updated_at` on `events`
- `houses_updated_at` on `houses`
- `students_updated_at` on `students`
- `users_no_delete_before_delete` on `users`
- `users_updated_at` on `users`

## Unique and partial indexes

- `CREATE UNIQUE INDEX attendance_one_per_event ON public.attendance USING btree (event_id, student_id)`
- `CREATE UNIQUE INDEX failed_jobs_uuid_unique ON public.failed_jobs USING btree (uuid)`
- `CREATE UNIQUE INDEX house_assignments_one_active_uq ON public.house_assignments USING btree (student_id) WHERE (ended_at IS NULL)`
- `CREATE UNIQUE INDEX houses_name_key ON public.houses USING btree (name)`
- `CREATE UNIQUE INDEX personal_access_tokens_token_unique ON public.personal_access_tokens USING btree (token)`
- `CREATE UNIQUE INDEX point_rules_name_key ON public.point_rules USING btree (name)`
- `CREATE UNIQUE INDEX refresh_tokens_token_hash_key ON public.refresh_tokens USING btree (token_hash)`
- `CREATE UNIQUE INDEX students_student_number_key ON public.students USING btree (student_number)`
- `CREATE UNIQUE INDEX students_user_id_key ON public.students USING btree (user_id)`
- `CREATE UNIQUE INDEX users_email_lower_uq ON public.users USING btree (lower((email)::text))`
