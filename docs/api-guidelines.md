# API Guidelines

Rules for the CISC House Hub REST API. Implemented in
`backend/app/Support/ApiResponse.php` and `backend/bootstrap/app.php`;
mirrored in TypeScript in `frontend/web/src/lib/api-types.ts`.

## 1. Versioning and base path

- All API routes live under **`/api/v1`** (set once via `apiPrefix` in
  `bootstrap/app.php`; `routes/api.php` paths are relative to it).
- Breaking changes require a new version prefix (`/api/v2`); additive changes
  do not.
- Route naming: plural nouns, kebab-case segments
  (e.g. `/api/v1/point-awards`) — `coding-standards.md` §2.
- JSON over HTTPS in every non-local environment.

Current endpoints:

| Method | Path | Auth | Purpose |
| --- | --- | --- | --- |
| GET | `/api/health`, `/api/v1/health` | public | Status, version, database + runtime metadata |
| POST | `/api/v1/auth/login` | public (rate-limit 5/min per email+IP) | Start the SPA session from email + password |
| POST | `/api/v1/auth/logout` | session | Invalidate the session (204) |
| GET | `/api/v1/auth/me` | session | The authenticated user for the session |
| GET | `/api/v1/users` | admin | Paginated user directory (`UserPolicy::viewAny`) |
| GET | `/api/v1/students` | admin/officer/faculty | Paginated students, whitelisted filters (`StudentPolicy::viewAny`) |
| GET | `/api/v1/students/{id}` | role-scoped | One student + current house (`StudentPolicy::view`) |
| POST | `/api/v1/students` | admin | Create a student record |
| PUT/PATCH | `/api/v1/students/{id}` | admin | Update / activate / deactivate |
| DELETE | `/api/v1/students/{id}` | admin | Deactivate (soft delete — never hard-deleted) |
| GET | `/api/v1/houses` | any authenticated | Paginated house roster |
| GET | `/api/v1/houses/{id}` | any authenticated | One house |
| POST | `/api/v1/houses` | admin | Create a house |
| PUT/PATCH | `/api/v1/houses/{id}` | admin | Update a house |
| DELETE | `/api/v1/houses/{id}` | admin | Delete a house with no history (else 409) |
| POST | `/api/v1/house-assignments` | admin | Assign or transfer a student (transactional + audited) |
| GET | `/api/v1/house-assignments/{id}` | role-scoped | A single assignment record |
| GET | `/api/v1/students/{id}/house-assignments` | role-scoped | Assignment history, newest first |
| GET | `/api/v1/events` | any authenticated | Paginated events; drafts only for admin/creator (status/house/date filters) |
| GET | `/api/v1/events/{id}` | role-scoped | One event with participating houses |
| POST | `/api/v1/events` | admin, or officer for their own house | Create event (draft; `qr_secret` generated server-side) |
| PUT/PATCH | `/api/v1/events/{id}` | admin or creator | Update event details |
| PATCH | `/api/v1/events/{id}/status` | admin or creator | Publish / start / complete / cancel (illegal edge → 409) |
| GET | `/api/v1/events/{id}/qr-token` | staff display | Current rotating QR value + expiry — never the secret |
| DELETE | `/api/v1/events/{id}` | admin | Delete only while no attendance history exists (else 409) |
| GET | `/api/v1/events/{id}/attendance` | role-scoped | Attendance list (student: own row only; officer: own house) |
| GET | `/api/v1/events/{id}/attendance/summary` | role-scoped | Per-house present counts |
| POST | `/api/v1/events/{id}/attendance` | admin or officer | Manual record — reason mandatory, transactional + audited |
| POST | `/api/v1/attendance/verify` | student (rate-limit 10/min/user+IP) | Server-validated QR check-in; every attempt traced |
| DELETE | `/api/v1/attendance/{id}` | admin or own-house officer | Correction — reason + audited removal of the row |
| GET | `/api/v1/point-rules` | authenticated | Approved point rules (writes are admin-only) |
| POST | `/api/v1/point-rules` | admin | Create rule (signed non-zero points) |
| PATCH | `/api/v1/point-rules/{id}` | admin | Update / deactivate rule (retire, never delete) |
| GET | `/api/v1/point-awards` | authenticated | Ledger with house/event/rule/date/voided filters + pagination |
| POST | `/api/v1/point-awards` | admin, or officer for own house | Award points — event and/or rule required, transactional + audited |
| POST | `/api/v1/point-awards/{id}/void` | admin, or own-house officer | Reversal — reason mandatory; already voided → 409 |
| GET | `/api/v1/houses/{id}/points` | authenticated | One house's history + standing from the view |
| GET | `/api/v1/rankings` | authenticated | Current standings from the derived `house_rankings` view (voided rows excluded, ties share a rank) |
| GET | `/api/v1/announcements` | authenticated | Audience-filtered feed: published and unexpired, general + the caller's house (officer/student), pinned first; admins get `status=draft\|active\|archived\|all` |
| POST | `/api/v1/announcements` | admin (any target), or officer for own house | Creates a draft — `published_at` is set only by publishing; audited |
| GET | `/api/v1/announcements/{id}` | audience members | Drafts only to admin/author; house-pinned items only to that house's members (403 otherwise) |
| PATCH | `/api/v1/announcements/{id}` | admin, or the authoring officer | Edit; re-pointing `house_id` re-runs the create policy (cross-house → 403) |
| POST | `/api/v1/announcements/{id}/publish` | admin, or the authoring officer | Stamps `published_at` and fans out in-app notifications in one transaction; already live → 409 |
| POST | `/api/v1/announcements/{id}/archive` | admin, or the authoring officer | Expires immediately, row and history intact; drafts → 422 |
| GET | `/api/v1/notifications` | authenticated | Own inbox only — `unread`/`type` filters, `meta.unread_count` badge |
| POST | `/api/v1/notifications/mark-all-read` | authenticated | Sweeps the caller's unread rows only |
| PATCH | `/api/v1/notifications/{id}` | owner | Mark read (idempotent); un-reading → 422; someone else's row → 403 |
| GET | `/api/v1/reports/membership` | admin/officer (own house)/faculty | Student counts by house and course/year + paginated roster; `house_id`/`course`/`year_level` filters (foreign-house officer → 403) |
| GET | `/api/v1/reports/attendance` | admin/officer (own house)/faculty | Bounded check-in counts and rates per event and house; `from`/`to` (≤365-day window, default last 30 days), `house_id`/`event_id`/`method` filters |
| GET | `/api/v1/audit-logs` | admin | Newest-first audit trail with `action`/`entity_type`/`entity_id`/`actor_user_id`/`from`/`to` filters |
| GET | `/api/v1/audit-logs/{auditLog}` | admin | One entry with actor and both value snapshots |
| GET | `/api/docs`, `/api/docs.json` | public | Scramble OpenAPI 3 document |

SPA cookie flow: call `GET /sanctum/csrf-cookie` first (the request must carry
an `Origin`/`Referer` matching a stateful domain, otherwise it is treated as
token-only and gets no session). The session id rotates on login, so refresh
the `XSRF-TOKEN` cookie (axios does this automatically) before the next
state-changing request.

Phase 3 adds the `students`, `houses` and `house-assignments` resources under
the same session flow. Reads are policy-scoped by role (a house officer only
sees students in their own house); writes are administrator-only. A house
transfer closes the previous assignment and opens a new one **inside a single
DB transaction that also writes its `audit_logs` entry** — if the audit insert
fails the whole transfer rolls back (`architecture.md` §7; `coding-standards.md`
§3.2.3, §7). Assignment history is immutable: there is no update/delete on
house-assignments.

Phase 4 adds `events`, `attendance` and the QR check-in endpoints. The QR
token is a server-derived rotating value: `HMAC-SHA256("{event}|{window}",
events.qr_secret)` truncated to 16 hex chars, where
`window = epoch / events.qr_rotation_secs` (10–300 s). Clients render the
code; **Laravel decides everything**: the check-in window and status, the
student's active house and event participation, token freshness (current
window + one rotation of skew; older matches are `expired_qr`, unknown ones
`invalid_qr`). Location is no longer checked: the rotating code is the proof
of presence (an optional location sent by old clients is ignored). Every attempt — accepted or
rejected with its `reject_reason` — is written to `attendance_attempts`
(requirement T1–T5 traceability); an accepted check-in commits attendance +
attempt + `audit_logs` entry in one `DB::transaction`, and the
`UNIQUE(event_id, student_id)` constraint plus a pre-check make reuse return
409. The `qr_secret` itself never leaves the backend and is not serialized
by any resource (`constraints.md` §5, AC-4).

Phase 5 adds the `point-rules`, `point-awards` and `rankings` resources.
`point_awards` is an **append-only ledger** (`constraints.md` §4.6): the only
writes are an award row or a complete void (reason + actor + timestamp), and
both commit atomically with their `audit_logs` entry inside
`DB::transaction` — voids take a `FOR UPDATE` row lock so a concurrent
double-void gets 409 instead of corrupting history. Awards must reference an
event and/or an active rule (mirroring `point_awards_needs_source`), and an
event-referencing award is only accepted for a participating house.
Rankings are never stored ad hoc: `GET /rankings` reads the
`house_rankings` view, which sums only non-voided rows with `RANK()` so
ties share a rank — standings are reproducible from the ledger
(`constraints.md` AC-5). Officers act only within their own house
(`backend.md` §7.2); rules are admin-maintained and read-open.

Phase 6 adds the `announcements` and `notifications` resources
(`backend.md` §4.9). The lifecycle is draft → publish → archive with no
delete path: archiving sets `expires_at` to the archive instant so the row
leaves the active feed while history stays intact, and every transition
commits with its `audit_logs` entry inside `DB::transaction` (actions
`announcement.create/update/publish/archive`). Publishing also fans out
in-app notification rows to the server-derived audience — general items to
everyone, house-pinned items to that house's admins, officer and actively
assigned students — in the same transaction, so a live announcement and its
deliveries can never diverge. Audiences are never taken from the payload.
The inbox is hard-scoped to the caller ("only own notifications",
§6.2): even admins cannot list or patch another user's rows. Fan-out also
happens where triggers originate: scheduling an event (draft → scheduled)
and awarding points each produce notifications inside their existing
transactions. Out-of-app channels (email/SMS/push) remain an open decision;
upcoming-event reminders run hourly via `php artisan
notifications:event-reminders` (idempotent per event, scheduled in
`bootstrap/app.php`).

Phase 7 adds the read-only `reports` and `audit-logs` resources
(`backend.md` §4.6/§6.2). Report access is a single Gate, `viewReports`
(administrator, house officer, faculty — students are denied and use their
own-profile endpoints), enforced in the Form Request `authorize()`. Officers
are confined to their own house: a foreign `house_id` filter is a clean 403
rather than a silent narrowing (§7.2 "scoped reports"), and no filter still
scopes to their house server-side. Aggregates are derived at query time from
the source rows — never cached or stored — so a report always matches the
ledger (§9 "reports match source records"). Per the non-functional bound
against unbounded reports (§9), the attendance window defaults to the last
30 days and an explicit range may not exceed 365 days (`from > to` or an
overlong range → 422); the attendance-rate denominator is house membership
**as of each event's own start instant** (history-aware), not today's
roster. `GET /audit-logs` is the read side of the trail every prior phase
has been writing; it stays administrator-only until a stakeholder
explicitly permits officers (security-checklist open decision).

## 2. Response envelope

**Single record / value — 200 or 201**

```json
{ "data": { "id": 1, "name": "Java" } }
```

**Paginated collection — 200**

```json
{
  "data": [ /* items */ ],
  "meta": { "current_page": 1, "last_page": 5, "per_page": 25, "total": 118 }
}
```

**Success with no body — 204**: empty response.

**Error — 4xx / 5xx**

```json
{
  "message": "The given data was invalid.",
  "errors": { "student_number": ["This student number is already taken."] }
}
```

`errors` is present only for field-level validation failures. Clients should
key form errors off it (`ApiError.errors` in the web client).

Use `ApiResponse::ok/created/noContent/paginated/error/validation/conflict/
notFound/forbidden/unauthorized` — never hand-build envelopes in controllers.
Returning an API Resource from a controller already produces the `data`
envelope.

## 3. Status codes

| Code | Meaning in this system |
| --- | --- |
| 200 | Successful read or update |
| 201 | Resource created |
| 204 | Success with no body (e.g. logout, deletes without payload) |
| 400 | Malformed request |
| 401 | Not authenticated |
| 403 | Authenticated but not authorized (policy/Gate denied) |
| 404 | Missing, or inaccessible in a way that must not confirm existence |
| 409 | Business conflict (duplicate attendance, second active assignment, reused QR token) |
| 400 | Invalid input, with an `errors` object |
| 422 | Broken business rule |
| 500 | Unexpected server error (generic message in production) |

## 4. Lists: pagination, filtering, sorting

- Every index endpoint **must paginate**; default 25 per page, hard cap 100.
  (`coding-standards.md` §6 requires default ≤ 50; exact cap is **[TO
  CONFIRM]**.)
- Query params: `page`, `per_page`, plus whitelisted `sort`, `search`, and
  filter fields per resource. Unknown parameters are ignored, not passed to SQL.
- Sortable columns are explicitly whitelisted in the controller/Form Request;
  never `request()->all()` into a query.
- Reports are bounded by date ranges — no unbounded full-table aggregations.

## 5. Validation

- All writes go through **Form Requests** (`app/Http/Requests`), which also
  carry the `authorize()` check.
- Never trust client-supplied `user_id`, `role`, `house_id`, or `recorded_by`;
  derive actor identity from the authenticated user and verify relationships.
- Mass assignment is prevented by using only `$request->validated()` values.

## 6. Errors and security

- Authentication: Laravel Sanctum — SPA cookie flow (`statefulApi()`, CSRF via
  `/sanctum/csrf-cookie`) for the web client; bearer tokens for desktop/mobile.
- Authorization is enforced server-side on every protected route; frontend
  guards are UX only.
- Production must run with `APP_DEBUG=false`: the exception handler in
  `bootstrap/app.php` then returns `{ "message": "Internal server error." }`
  for unhandled failures and never leaks stack traces, SQL, or file paths.
- Login, password reset, QR verification, and other abuse-prone endpoints get
  explicit rate limits when implemented (Phase 2+).

## 7. Dates

- Transport: ISO-8601 UTC strings (`2026-10-24T19:15:32+00:00`).
- Display: the client renders Asia/Manila; the API does not localize.

## 8. OpenAPI workflow

1. Document endpoints implicitly via Form Requests + API Resources (Scramble
   infers schemas); add `@throws`/descriptions where nuance matters.
2. `php artisan scramble:export` regenerates the spec for client codegen.
3. Frontend regenerates types with openapi-typescript and calls the API with
   openapi-fetch (Phase 7). CI should fail on drift between spec and client.

## Conventions added 2 December 2026

These fields were added beside the existing ones, so current clients keep working.

- **Errors:** every JSON error also has `error: {code, message, details[{field, message}]}`.
- **Paging:** `meta` also has `page`, `limit`, `total_pages`. `limit` works like `per_page` (1 to 100).
- **Sorting:** `sort=column` or `sort=-column`. An unlisted column returns 400. Columns are listed in each controller's `ListQuery::sort` call.
- **Search:** `q` works like `search` on students, users and events.
- **Created:** events, houses, students, users, announcements and house assignments return a `Location` header.
- **Logging:** each API request logs method, path, status, duration and user id. Query strings, headers and bodies are not logged.

**Status codes for failed validation:** 400 invalid input, 409 duplicate value, 422 a broken business rule. Clients accept 422 as well as 400 for invalid input, for servers released earlier.
