# CISC House Hub — Project Constraints

**Status:** Planning draft  
**Applies to:** Backend (Laravel + PostgreSQL), Web frontend (React), Desktop client, Mobile client, and all documentation.  
**Related documents:** `backend.md`, `web.md`, `coding-standards.md`, `workflow.md`, `git-version-control.md`, `logo-branding.md`

> Details requiring stakeholder or adviser confirmation are marked **[TO CONFIRM]**.

# 1. Academic and Project Constraints

| **ID** | **Constraint** |
|--------|----------------|
| AC-1 | The system is developed for ITSD 85 (Special Topics in Software Development) as the CISC House Hub / CISC House Management System. |
| AC-2 | Deliverables include a working backend, web frontend, and planning documentation for desktop and mobile clients; native desktop/mobile UI implementation may be deferred per scope. |
| AC-3 | Database schema must be delivered as a version-controlled migration (PostgreSQL 17), satisfying requirement D1/D2 (keys and constraints). |
| AC-4 | The QR + geofence attendance mechanism is the project's enabling technology and must be exercised end-to-end (requirement T1–T5 traceability, evaluation data collected via `attendance_attempts`). |
| AC-5 | Reports, rankings, and evaluation results must be reproducible from stored records (point ledger, attendance attempts), not from ad-hoc edits. |

# 2. Mandatory Technology Constraints

| **Layer** | **Constraint** | **Reason** |
|-----------|----------------|------------|
| Backend | Laravel (latest stable PHP) with Eloquent ORM | Fixed by project design; no alternative frameworks. |
| Database | PostgreSQL 17 only; no MySQL/SQLite in production | Enum types, partial unique indexes, and triggers are used by the schema. |
| API | RESTful JSON over HTTPS, versioned prefix `/api/v1` | Shared contract for web, desktop, and mobile clients. |
| API docs | OpenAPI 3 generated with Scramble; TypeScript types generated from it | Prevents frontend/backend schema drift. |
| Auth | Laravel Sanctum (cookie/SPA flow for web; token flow for desktop/mobile **[TO CONFIRM]**) | Single consistent authentication strategy. |
| Web frontend | React 19 + Vite + TypeScript, Tailwind CSS, shadcn/ui, TanStack Query | Approved stack; do not introduce competing libraries. |
| Charts | Exactly one charting library (Recharts **or** Chart.js) — pick one and record the choice | Avoid duplicate dependencies. |
| Maps | Leaflet + OpenStreetMap only, optional | No paid map SDKs. |
| Dates | `date-fns` + `Intl` | No moment.js or other date libraries. |
| Deployment | Docker + Nginx; Docker Compose for local development | Environment parity. |
| Testing | PHPUnit or Pest (backend, choose one **[TO CONFIRM]**); Vitest + Testing Library, Playwright (web) | Consistent test tooling. |
| Quality | ESLint + Prettier (web); Laravel Pint (backend) | Automated formatting only; no style debate in review. |

# 3. Scope Constraints

- Included and excluded areas are defined in the Scope table of `backend.md` §1.4 and `web.md` §1.4; those tables are the authoritative scope boundary.
- The three official houses — **Java, Python, Perl** — are fixed. No additional houses without adviser approval.
- Roles are limited to: `admin`, `house_officer`, `faculty`, `student` (PostgreSQL `user_role` enum). New roles require a schema migration and adviser sign-off.
- Optional features (venue maps, CSV/PDF exports, email/SMS/push notifications, institutional SSO, historical ranking snapshots) are **out of scope unless explicitly approved**.
- Scope changes follow the workflow in `workflow.md`; the "Scope expansion" risk in `backend.md` §14 must be honored — prioritize core workflows first.

# 4. Data Integrity Constraints (enforced in the database)

These are non-negotiable rules already encoded in `docs/db setup initial schema.text` and must be mirrored in application logic and tests:

1. `students.student_number` is UNIQUE.
2. A student has **at most one active house assignment** (partial unique index on `house_assignments(student_id) WHERE ended_at IS NULL`); transfers close the previous record, never delete it.
3. Attendance is **one record per student per event**: `UNIQUE(event_id, student_id)`.
4. Manual attendance requires `recorded_by` (officer) **and** `manual_reason`.
5. QR-geofence attendance requires `distance_m`.
6. `point_awards` is a ledger: rows are never edited or deleted — only voided, with complete void data (`voided_at`, `voided_by`, `void_reason`).
7. `audit_logs` is append-only; a DB trigger rejects UPDATE/DELETE. Ordinary users can never modify audit records.
8. Students and users are **deactivated, never hard-deleted** (`is_active`, `deactivated_at`).
9. Event geofence data is all-or-nothing: latitude, longitude, and radius must all be present or all absent.
10. `events.ends_at > events.starts_at`; check-in window ordering is enforced.
11. Passwords stored only as bcrypt/Argon2 hashes (`users.password_hash`); refresh tokens stored only as SHA-256 hashes, never raw.
12. `houses.color_hex` must match `^#[0-9A-Fa-f]{6}$` (brand colors — see `logo-branding.md`).
13. `house_officer` users must have an `officer_house_id` (CHECK constraint).

# 5. Security and Privacy Constraints

- **Server-side authorization is mandatory.** Hiding a button in React is not authorization; Laravel policies/gates must enforce every sensitive operation for every client.
- Never trust client-supplied `user_id`, `role`, `house_id`, or `recorded_by`; derive identity from the authenticated session/token.
- No mass assignment: only validated Form Request input is persisted.
- Rate-limit login, password reset, and QR verification endpoints.
- QR tokens are short-lived, server-generated, and validated on the server; the event `qr_secret` never leaves the backend.
- Secrets (DB credentials, `APP_KEY`, tokens) live only in environment configuration — never in source control, never in the client bundle. `VITE_*` variables are public by definition.
- HTTPS in every environment that transmits real data; safe CORS allow-list.
- Privacy: show only the student information each role legitimately needs; do not log passwords, tokens, or unnecessary personal data; do not store location trails — only derived `distance_m`/accuracy results.
- Backups must exist and restoration must be tested before acceptance (Reliability requirement).

# 6. Platform and Environment Constraints

- **Timezone:** all timestamps stored as UTC `timestamptz`; all display in **Asia/Manila** (client-side conversion). Event-window boundary tests required.
- **Responsiveness:** web UI must be usable from 360 px through desktop widths.
- **Accessibility:** keyboard access, labels, contrast, focus states, meaningful errors; automated axe checks plus manual keyboard verification.
- **Target environment:** Philippine college campus context; mobile GPS accuracy is treated as constrained (configurable `max_gps_accuracy_m`, default 50 m).
- **Hosting:** provider not yet selected **[TO CONFIRM]**; the design must remain portable across Docker-capable hosts, and free-tier terms must be checked before committing (risk §14 in `backend.md`).
- Development OS is not restricted, but local environments run through Docker Compose so behavior is consistent across Windows/macOS/Linux.

# 7. Integration and API Constraints

- One shared backend serves all clients; business rules must not be duplicated in any client.
- All collections are paginated with a capped page size; no unbounded list endpoints.
- Breaking API changes require a version increment (`/api/v2`) and client coordination — never silently break v1.
- The TypeScript API client is **generated** from OpenAPI and must not be hand-edited.
- Response/error shape follows `backend.md` §6.3 (consistent status codes; no stack traces or SQL in production responses).

# 8. Branding Constraints

- The **CISC logo** (`assets/images/cisc logo.png`) is the only official system brand mark; it may not be recolored, distorted, or replaced by generated imagery.
- The **Java, Python, and Perl logos** represent the three houses exclusively and may not be used for system-level branding or mixed between houses.
- Full rules are specified in `logo-branding.md`; implementations must reference the shared asset paths, not per-client duplicates.

# 9. Open Constraints Requiring Confirmation

| **Item** | **Current position** | **Who confirms** |
|----------|----------------------|------------------|
| Desktop/mobile UI implementation depth this term | Planning docs required; implementation optional | Adviser |
| Sanctum flow for desktop/mobile (token vs. web login) | Token flow proposed | Adviser / team |
| PHPUnit vs. Pest | Either accepted, pick one | Team |
| Recharts vs. Chart.js | Pick one | Team |
| Hosting provider and budget | Docker + Nginx assumed | Adviser / institution |
| Data retention policy for student records | Minimal-data principle | Institution |
| Export formats (CSV/PDF) | Deferred unless approved | Adviser |
