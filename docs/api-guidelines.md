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
| GET | `/api/v1/health` | public | API/DB liveness + runtime metadata |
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
| GET | `/docs/api`, `/docs/api.json` | dev/local | Scramble OpenAPI 3 document |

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
| 422 | Validation error with `errors` object |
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
