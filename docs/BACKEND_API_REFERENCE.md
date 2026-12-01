# Backend API Reference

The route table was generated from the application (`php artisan route:list`). Laravel serves its own public OpenAPI document at `/api/docs` (Scramble). The health check is also served at `/api/health`. Request rules live in `backend/app/Http/Requests/Api/V1`, and response shapes in `backend/app/Http/Resources`.

## Conventions

- Base path: `/api/v1`. Bodies are JSON.
- Success: `{ "data": ..., "message"?: string }`. Paginated lists add `meta: { current_page, last_page, per_page, total }`. `per_page` is capped at 100.
- Error: `{ "message": string, "errors"?: { field: [string] } }`.

| Status | Meaning |
|---|---|
| 401 | Not signed in, token expired or revoked, account inactive, or wrong credentials |
| 403 | Role, policy, desktop permission or mobile role write rule refused the request |
| 404 | Not found |
| 409 | Conflict: duplicate, invalid status transition, or a lost unique-constraint race |
| 419 | CSRF token mismatch (web session only) |
| 400 | Invalid input: a field rule failed, an array where a filter takes one value, or a value the database cannot parse |
| 422 | A business rule failed, including a rejected check-in (`Check-in rejected: <reason>`) |
| 429 | Rate limited |

Check-in rejection reasons now in use: `invalid_qr`, `expired_qr`, `house_not_allowed`, `duplicate` (409), `event_not_open`, `no_house_assigned`. `outside_geofence`, `poor_gps_accuracy` and `no_location` remain in the schema but are no longer produced. Web and mobile match on this message text, so do not reword it.

## Field notes that clients depend on

- `POST /attendance/verify`: `event_id`, `token` (hex token or 6-digit short code), and optional `latitude`, `longitude`, `gps_accuracy`. The server accepts them for old clients but does not use them.
- Events: `venue_latitude`, `venue_longitude` and `geofence_radius_m` are optional and kept only for older data. Check-in does not read them, so an event without them accepts QR check-in. The clients no longer show them.
- `POST /point-awards/{id}/void` takes `void_reason`. `DELETE /attendance/{id}` takes `reason`.
- `PATCH /notifications/{id}` takes `{ "read": true }`.
- No endpoint uploads or downloads files. CSV export happens in the web browser.

## Routes

The "Desktop permission" column is enforced only for desktop tokens. For every client, policies and Form Requests also apply.

| Method | Path | Authentication | Desktop permission | Rate limit |
|---|---|---|---|---|
| GET | `/api/v1/announcements` | session or token | announcements.view |  |
| POST | `/api/v1/announcements` | session or token | announcements.manage |  |
| GET | `/api/v1/announcements/{announcement}` | session or token | announcements.view |  |
| PUT|PATCH | `/api/v1/announcements/{announcement}` | session or token | announcements.manage |  |
| POST | `/api/v1/announcements/{announcement}/archive` | session or token | announcements.manage |  |
| POST | `/api/v1/announcements/{announcement}/publish` | session or token | announcements.manage |  |
| POST | `/api/v1/attendance/verify` | session or token | attendance.manage | check-in |
| DELETE | `/api/v1/attendance/{attendance}` | session or token | attendance.manage |  |
| GET | `/api/v1/audit-logs` | session or token | audit_logs.view |  |
| GET | `/api/v1/audit-logs/{auditLog}` | session or token | audit_logs.view |  |
| POST | `/api/v1/auth/forgot-password` | public |  | password-reset |
| POST | `/api/v1/auth/login` | public |  | login |
| POST | `/api/v1/auth/logout` | session or token |  |  |
| GET | `/api/v1/auth/me` | session or token |  |  |
| POST | `/api/v1/auth/register` | public |  | register |
| POST | `/api/v1/auth/reset-password` | public |  | password-reset |
| POST | `/api/v1/auth/token` | public |  | login |
| DELETE | `/api/v1/auth/token` | session or token |  |  |
| POST | `/api/v1/desktop/auth/login` | public |  | login |
| POST | `/api/v1/desktop/auth/logout` | desktop token |  |  |
| GET | `/api/v1/desktop/auth/me` | desktop token |  |  |
| GET | `/api/v1/events` | session or token | events.view |  |
| POST | `/api/v1/events` | session or token | events.manage |  |
| GET | `/api/v1/events/{event}` | session or token | events.view |  |
| PUT|PATCH | `/api/v1/events/{event}` | session or token | events.manage |  |
| DELETE | `/api/v1/events/{event}` | session or token | events.manage |  |
| GET | `/api/v1/events/{event}/attendance` | session or token | attendance.view |  |
| POST | `/api/v1/events/{event}/attendance` | session or token | attendance.manage |  |
| GET | `/api/v1/events/{event}/attendance/summary` | session or token | attendance.view |  |
| GET | `/api/v1/events/{event}/qr-token` | session or token | events.manage |  |
| PATCH | `/api/v1/events/{event}/status` | session or token | events.manage |  |
| GET | `/api/v1/health` | public |  |  |
| POST | `/api/v1/house-assignments` | session or token | assignments.create |  |
| GET | `/api/v1/house-assignments/{houseAssignment}` | session or token | assignments.view |  |
| GET | `/api/v1/houses` | session or token | houses.view |  |
| POST | `/api/v1/houses` | session or token | houses.create |  |
| GET | `/api/v1/houses/{house}` | session or token | houses.view |  |
| PUT|PATCH | `/api/v1/houses/{house}` | session or token | houses.update |  |
| DELETE | `/api/v1/houses/{house}` | session or token | houses.delete |  |
| GET | `/api/v1/houses/{house}/points` | session or token | points.view |  |
| GET | `/api/v1/notifications` | session or token |  |  |
| POST | `/api/v1/notifications/mark-all-read` | session or token |  |  |
| GET | `/api/v1/notifications/{notification}` | session or token |  |  |
| PATCH | `/api/v1/notifications/{notification}` | session or token |  |  |
| GET | `/api/v1/point-awards` | session or token | points.view |  |
| POST | `/api/v1/point-awards` | session or token | points.manage |  |
| POST | `/api/v1/point-awards/{pointAward}/void` | session or token | points.manage |  |
| GET | `/api/v1/point-rules` | session or token | points.view |  |
| POST | `/api/v1/point-rules` | session or token | points.manage |  |
| PATCH | `/api/v1/point-rules/{pointRule}` | session or token | points.manage |  |
| GET | `/api/v1/public/houses` | public |  |  |
| GET | `/api/v1/public/rankings` | public |  |  |
| GET | `/api/v1/rankings` | session or token | points.view |  |
| GET | `/api/v1/reports/attendance` | session or token | reports.view |  |
| GET | `/api/v1/analytics?days=30` | session or token, administrators only | reports.view | House comparison, weekly check-ins, top events, rejected check-in reasons. `days` is 7 to 365. |
| POST | `/api/v1/reports/summary` | session or token, administrators only | reports.view | Body `{kind: attendance\|membership\|analytics, days}`. AI summary plus findings calculated from the data. Limited to 6 a minute. |
| GET | `/api/v1/reports/membership` | session or token | reports.view |  |
| GET | `/api/v1/students` | session or token | students.view |  |
| POST | `/api/v1/students` | session or token | students.create |  |
| GET | `/api/v1/students/{student}` | session or token | students.view |  |
| PUT|PATCH | `/api/v1/students/{student}` | session or token | students.update |  |
| DELETE | `/api/v1/students/{student}` | session or token | students.delete |  |
| GET | `/api/v1/students/{student}/house-assignments` | session or token | assignments.view |  |
| GET | `/api/v1/users` | session or token | users.view |  |
| POST | `/api/v1/users` | session or token | users.manage | user-admin |
| GET | `/api/v1/users/{user}` | session or token | users.view |  |
| PATCH | `/api/v1/users/{user}` | session or token | users.manage |  |
| POST | `/api/v1/users/{user}/approve` | session or token | users.manage | user-admin |
| POST | `/api/v1/users/{user}/link-student-record` | session or token | users.manage | user-admin |
| POST | `/api/v1/users/{user}/reactivate` | session or token | users.manage | user-admin |
| POST | `/api/v1/users/{user}/reject` | session or token | users.manage | user-admin |
| POST | `/api/v1/users/{user}/send-password-reset` | session or token | users.manage | user-admin |
| POST | `/api/v1/users/{user}/suspend` | session or token | users.manage | user-admin |
