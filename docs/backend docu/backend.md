# CISC House Management System — Backend Planning Documentation

**Status:** Planning draft  
**Backend:** Laravel (PHP) + PostgreSQL  
**API:** REST/JSON over HTTPS; OpenAPI 3 generated with Scramble  
**Deployment proposal:** Docker + Nginx  
**Target clients:** Web, desktop, and mobile clients share this backend. Desktop/mobile UI implementation is out of scope here.

> This document describes a proposed design, not completed implementation. Details requiring stakeholder confirmation are marked **[TO CONFIRM]**.

# 1. Project Overview

## 1.1 Background

College house systems organize students into groups to encourage
participation, collaboration, healthy competition, and involvement in
academic and extracurricular activities. Manual management can lead to
inconsistent student records, difficult attendance monitoring,
inaccurate point calculations, delayed announcements, and time-consuming
report preparation.

The CISC House Management System is proposed as a centralized
application for managing the college’s house structure and activities.
It will support student records, house assignments, events, attendance,
points, rankings, announcements, reports, user permissions, and
administrative logs. A shared backend will keep data and business rules
consistent across web, desktop, and mobile clients.

## 1.2 General Objective

To develop a secure, centralized, multi-platform College House
Management System that improves the management of student records, house
assignments, events, attendance, points, rankings, and administrative
operations.

## 1.3 Specific Objectives

1.  Maintain accurate and searchable student records.

2.  Manage the Java, Python, and Perl college houses.

3.  Support authorized house assignments and transfers.

4.  Organize house events and track participation.

5.  Record attendance while preventing duplicate entries.

6.  Calculate house points and determine rankings.

7.  Generate reports and performance statistics.

8.  Manage user accounts, authentication, roles, and permissions.

9.  Publish announcements and provide event notifications.

10. Maintain an audit trail of important administrative actions.

11. Provide a shared API for web, desktop, and mobile clients.

12. Protect student information through access controls, validation, and
    secure data handling.

## 1.4 Scope

| **Area**       | **Included**                                                               | **Excluded**                                   |
|----------------|----------------------------------------------------------------------------|------------------------------------------------|
| Backend        | Laravel API, business logic, validation, authorization                     | Desktop/mobile UI implementation               |
| Database       | PostgreSQL schema, relationships, migrations                               | Infrastructure procurement                     |
| Web frontend   | React, TypeScript, routing, UI, API integration                            | Native desktop/mobile interfaces               |
| Authentication | Login, sessions/tokens, permissions, protected endpoints                   | Institutional SSO unless approved              |
| Core modules   | Students, houses, events, attendance, points, reports, announcements, logs | Unapproved extra modules                       |
| Deployment     | Docker, Nginx, environment and CI/CD planning                              | Production deployment before hosting selection |

# 2. Proposed Technology Stack

## 2.1 Backend

| **Concern**        | **Technology**                          | **Purpose**                                              |
|--------------------|-----------------------------------------|----------------------------------------------------------|
| Framework          | Laravel (PHP)                           | API endpoints, business logic, validation, authorization |
| Database           | PostgreSQL                              | Persistent relational data                               |
| ORM                | Eloquent ORM                            | Queries and relationships                                |
| Schema management  | Laravel Migrations                      | Version-controlled database changes                      |
| API style          | RESTful JSON API                        | Shared communication for all clients                     |
| API documentation  | Scramble / OpenAPI 3                    | Generate and publish API specification                   |
| Authentication     | Laravel Sanctum (proposed)              | Authentication for supported web and API clients         |
| Authorization      | Laravel Policies and Gates              | Enforce action and resource permissions                  |
| Validation         | Laravel Form Requests                   | Validate and authorize requests                          |
| Queues / scheduler | Laravel Queues and Scheduler, as needed | Async notifications, reminders, maintenance              |
| Testing            | PHPUnit or Pest                         | Unit, feature, and API tests                             |
| Deployment         | Docker + Nginx                          | Consistent runtime and reverse proxy                     |

## 2.2 Web Frontend (context only)

| **Concern**      | **Technology**                     | **Purpose**                                      |
|------------------|------------------------------------|--------------------------------------------------|
| Framework        | React 19 + Vite + TypeScript       | Web application                                  |
| Routing          | React Router                       | Navigation and protected routes                  |
| Server state     | TanStack Query                     | Caching, pagination, loading and mutation states |
| Forms            | React Hook Form                    | Form state and submission                        |
| Validation       | Zod                                | Client-side validation                           |
| Styling          | Tailwind CSS                       | Responsive layouts                               |
| Components       | shadcn/ui                          | Accessible dialogs, tables, menus, inputs        |
| Maps             | Leaflet + OpenStreetMap (optional) | Venue selection if approved                      |
| QR code          | qrcode.react                       | Display QR codes; server validates attendance    |
| Charts           | Recharts or Chart.js               | Reports and dashboards; choose one initially     |
| API client       | openapi-typescript + openapi-fetch | Typed calls from OpenAPI                         |
| Dates            | date-fns and Intl                  | Formatting and Asia/Manila display               |
| Component tests  | Vitest + Testing Library           | Component/interaction testing                    |
| End-to-end tests | Playwright + @axe-core/playwright  | Main workflows and accessibility                 |
| Code quality     | ESLint + Prettier                  | Linting and formatting                           |
| Web server       | Nginx                              | Serve static build and route /api                |

Technology notes: Maps are optional. QR rendering does not secure
attendance by itself; Laravel validates every submission. Use one
charting library unless a concrete need justifies two. Store timestamps
consistently and display them in Asia/Manila time.

# 3. System Architecture

## 3.1 High-Level Architecture

CISC HOUSE MANAGEMENT SYSTEM  
  
Web Client Desktop Client Mobile Client  
React 19 Separate App Separate App  
\\ \| /  
+---------------+----------------+  
\|  
HTTPS / JSON API  
\|  
Laravel REST API  
\|  
+---------------------+---------------------+  
\| \| \|  
Authentication Business Logic Authorization  
and Sessions and Validation and Permissions  
\| \| \|  
+---------------------+---------------------+  
\|  
Eloquent ORM  
\|  
PostgreSQL  
\|  
Audit Logs / Reports / Queues

## 3.2 Responsibilities

- React web frontend: display screens, collect input, validate forms,
  call the API, and handle loading, empty, success, and error states.

- Laravel backend: authenticate users, enforce permissions, validate
  requests, apply business rules, calculate rankings, generate report
  data, and log important actions.

- PostgreSQL: store user accounts, student records, houses, assignments,
  events, attendance, point awards, announcements, notifications, and
  audit records.

Security rule: Hiding a button in React is not authorization. Laravel
must enforce permissions for every sensitive operation, including
requests sent directly to the API.

# 4. Backend Functional Requirements

## 4.1 Student Records Management

Purpose: Maintain accurate and searchable student information.

**Backend requirements:**

- Create, retrieve, update, and deactivate student records.

- Search by student ID/name; filter by course, year, status, and house.

- Display current house assignment and preserve historical activity.

- Validate student IDs to prevent duplicates.

Proposed fields:

| **Field**               | **Type**              | **Description**                                          |
|-------------------------|-----------------------|----------------------------------------------------------|
| id                      | UUID                  | Internal identifier                                      |
| student_id              | String                | Official student identifier; uniqueness rules to confirm |
| first_name              | String                | First name                                               |
| middle_name             | Nullable string       | Optional middle name                                     |
| last_name               | String                | Last name                                                |
| course                  | String or foreign key | Course; normalized table is an option                    |
| year_level              | Small integer         | Year level                                               |
| status                  | Constrained string    | Active or inactive                                       |
| created_at / updated_at | Timestamps            | Creation and last update                                 |

## 4.2 House Assignment and Management

Purpose: Manage Java, Python, and Perl house memberships.

**Backend requirements:**

- Maintain the three official house records.

- Assign and transfer students with authorization.

- Prevent more than one active assignment per student.

- Record assignment history and provide house lists and counts.

## 4.3 House Event Management

Purpose: Create and manage activities involving one or more houses.

**Backend requirements:**

- Create, view, update, publish, complete, and cancel events according
  to permissions.

- Store title, description, venue, start/end time, status, and creator.

- Link events to participating houses through event_houses.

- Filter by house/date/status and validate event dates.

## 4.4 Event Attendance Management

Purpose: Track student participation in house events.

**Backend requirements:**

- Record attendance for eligible students and prevent duplicates.

- Retrieve attendance by event or house and generate summaries.

- Allow authorized corrections and log who changed a record.

- Validate QR-based submissions on the server.

Proposed fields:

| **Field**   | **Type**           | **Description**                            |
|-------------|--------------------|--------------------------------------------|
| id          | UUID               | Attendance identifier                      |
| event_id    | Foreign key        | Related event                              |
| student_id  | Foreign key        | Attending student                          |
| status      | Constrained string | Present, late, excused, or approved status |
| recorded_by | Foreign key        | User recording attendance                  |
| recorded_at | Timestamp          | Time recorded                              |
| updated_at  | Timestamp          | Last modification                          |

## 4.5 House Points and Rankings

Purpose: Track approved points and calculate house standings.

**Backend requirements:**

- Maintain point rules and record awards with house, amount, reason,
  event if applicable, and awarding user.

- Support authorized correction/reversal records.

- Calculate totals from valid awards and reversals.

- Display current rankings and point history.

## 4.6 Reports and Analytics

Purpose: Summarize membership, participation, and house performance.

**Backend requirements:**

- Generate student lists by house.

- Summarize membership by course and year level.

- Generate attendance reports and attendance rates.

- Show point totals, rankings, and participation statistics.

- Support date-range and house filters.

## 4.7 User and Access Management

Purpose: Control access based on user roles and permissions.

**Backend requirements:**

- Authenticate users and manage accounts.

- Assign/revoke roles and deactivate accounts.

- Protect sensitive endpoints with resource-level policies.

- Record important administrative actions.

## 4.8 Multi-Platform Access

Purpose: Provide consistent access to data across web, desktop, and
mobile.

**Backend requirements:**

- Expose shared JSON endpoints and consistent business rules.

- Use predictable response formats, pagination, filtering, and sorting.

- Apply the same authorization rules to all clients.

- Version API when breaking changes are needed.

## 4.9 Notifications and Announcements

Purpose: Keep students, officers, and faculty informed.

**Backend requirements:**

- Create, edit, publish, and archive announcements.

- Target announcements to a house or broader permitted audience.

- Notify users about upcoming events and reminders.

- Track read status if approved.

## 4.10 Audit Trail and Activity Logs

Purpose: Track important changes and the authorized user who performed
them.

**Backend requirements:**

- Log house transfers, attendance corrections, point awards/reversals,
  role changes, and critical operations.

- Record actor, action, target, timestamp, and change summary.

- Restrict log access to authorized users.

- Prevent ordinary users from editing/deleting audit records.

# 5. Proposed Database Design

## 5.1 Initial Table Inventory

| **Table**              | **Purpose / key relationship**                                                                     |
|------------------------|----------------------------------------------------------------------------------------------------|
| users                  | Login accounts and profiles; linked to role assignments.                                           |
| roles                  | Available roles such as administrator, house officer, faculty, student.                            |
| permissions            | Named actions if a fine-grained permission model is adopted.                                       |
| role_user / user_roles | Many-to-many link between users and roles.                                                         |
| students               | Student academic identity and status; account link may be nullable.                                |
| houses                 | Java, Python, Perl house records.                                                                  |
| house_assignments      | Assignment history; one active assignment per student.                                             |
| events                 | Event details, times, venue, status, creator.                                                      |
| event_houses           | Many-to-many relationship between events and participating houses.                                 |
| attendance             | One attendance record per student per event.                                                       |
| attendance_sessions    | Optional time-limited QR attendance sessions/tokens.                                               |
| point_rules            | Approved rules for awarding points.                                                                |
| point_awards           | Point transactions, reversals, house, event, actor.                                                |
| announcements          | Published information and target audience.                                                         |
| announcement_houses    | Optional house targeting for announcements.                                                        |
| notifications          | User notification content and read state if implemented.                                           |
| audit_logs             | Append-oriented record of important administrative actions.                                        |
| refresh_tokens         | Only if selected authentication requires a custom refresh-token table; not automatic with Sanctum. |

## 5.2 Relationship Summary

- One house has many assignment-history records; a student can have many
  historical assignments but only one active assignment at a time.

- One event can involve many houses and one house can participate in
  many events through event_houses.

- One event has many attendance records; one student can attend many
  events.

- One house can receive many point awards; an award may reference an
  event and point rule.

- One user can perform many actions recorded in audit_logs.

- Users can have one or more roles if the approved permission model
  allows it.

- Announcements can target all permitted users or selected houses.

## 5.3 Constraints and Indexes

- Use primary and foreign keys for relational integrity.

- Enforce unique student IDs according to institutional rules.

- Enforce UNIQUE(event_id, student_id) on attendance.

- Enforce one active house assignment per student using a PostgreSQL
  partial unique index on student_id where ended_at IS NULL, if adopted.

- Index common filters such as event dates/status, student name/ID,
  house assignments, and attendance event_id.

- Use transactions for transfers, attendance recording, and point
  corrections.

- Define deletion behavior deliberately; prefer restricted deletion for
  records referenced by attendance, points, or audit logs.

# 6. API Design Plan

## 6.1 API Conventions

- Use a versioned prefix such as /api/v1.

- Use JSON over HTTPS.

- Use consistent HTTP status codes and validation errors.

- Paginate large collections and cap page size.

- Support approved filtering, sorting, and search parameters.

- Publish OpenAPI from Laravel and generate TypeScript client types.

- Never expose database credentials or privileged secrets in the React
  bundle.

## 6.2 Proposed Endpoint Inventory

| **Area**       | **Example endpoints**                                                         | **Notes**                                         |
|----------------|-------------------------------------------------------------------------------|---------------------------------------------------|
| Authentication | POST /api/v1/login; POST /api/v1/logout; GET /api/v1/me                       | Exact flow depends on Sanctum/session deployment. |
| Users          | GET/POST /api/v1/users; GET/PATCH /api/v1/users/{id}                          | Admin-only as appropriate.                        |
| Students       | GET/POST /api/v1/students; GET/PATCH /api/v1/students/{id}                    | Search and pagination.                            |
| Houses         | GET /api/v1/houses; GET /api/v1/houses/{id}                                   | Three official houses.                            |
| Assignments    | POST /api/v1/students/{id}/assignments; GET /api/v1/students/{id}/assignments | Transaction and history.                          |
| Events         | GET/POST /api/v1/events; GET/PATCH /api/v1/events/{id}                        | Participating-house relationships.                |
| Attendance     | GET /api/v1/events/{id}/attendance; POST /api/v1/events/{id}/attendance       | Unique constraint prevents duplicates.            |
| QR sessions    | POST /api/v1/events/{id}/attendance-sessions; POST /api/v1/attendance/verify  | Proposed; token rules require design.             |
| Points         | GET/POST /api/v1/point-awards; GET /api/v1/houses/{id}/points                 | Prefer reversals over destructive edits.          |
| Rankings       | GET /api/v1/rankings                                                          | Calculate from valid point transactions.          |
| Reports        | GET /api/v1/reports/membership; GET /api/v1/reports/attendance                | Date/house/course filters as permitted.           |
| Announcements  | GET/POST /api/v1/announcements; PATCH /api/v1/announcements/{id}              | Audience and publication rules.                   |
| Notifications  | GET /api/v1/notifications; PATCH /api/v1/notifications/{id}                   | Only own notifications.                           |
| Audit logs     | GET /api/v1/audit-logs                                                        | Restricted to authorized roles.                   |

## 6.3 Response and Error Handling

Use a consistent response shape. Successful single-record responses can
return a data object; collections should include pagination metadata.
Validation errors should identify affected fields. Do not expose stack
traces, SQL statements, secrets, or internal exception details in
production.

Suggested status behavior: 200 successful reads/updates; 201 creation;
204 success without body; 401 unauthenticated; 403 authenticated but
unauthorized; 404 missing or inaccessible resource where appropriate;
409 conflicts such as duplicate attendance; 422 validation errors.

# 7. Authentication, Authorization, and Security

## 7.1 Authentication Plan

- Confirm whether React and Laravel are served on the same site or
  separate origins.

- For a first-party React web client, evaluate Sanctum SPA
  cookie/session authentication and CSRF protection.

- If desktop/mobile clients need token authentication, define a
  supported client flow separately.

- Use HTTPS, safe CORS configuration, session expiration, logout
  invalidation, and secure cookies where applicable.

- Never put privileged API keys or database credentials in frontend
  environment variables.

## 7.2 Proposed Permissions Matrix

| **Action**               | **Administrator** | **House Officer**            | **Faculty**          | **Student**                   |
|--------------------------|-------------------|------------------------------|----------------------|-------------------------------|
| Manage roles/permissions | Allow             | Deny by default              | Deny by default      | Deny                          |
| Manage student records   | Allow             | Scoped/approved              | Read or scoped       | Own permitted profile only    |
| Transfer assignments     | Allow             | Only if authorized           | Deny unless approved | Deny                          |
| Create/update events     | Allow             | Authorized houses/events     | Optional             | Deny                          |
| Record attendance        | Allow             | Authorized events            | If assigned          | Self-service only if approved |
| Award/reverse points     | Allow             | Only if authorized           | Deny unless approved | Deny                          |
| View reports             | Allow             | Scoped reports               | Approved reports     | Own permitted information     |
| View audit logs          | Allow             | Only if explicitly permitted | Deny by default      | Deny                          |

This is an initial matrix, not final institutional policy. Confirm role
scopes with stakeholders.

## 7.3 Required Security Controls

- Validate and authorize every API request on the server.

- Use Laravel Policies/Gates for resource ownership and role
  permissions.

- Use explicit Form Request rules; reject or handle unknown fields
  according to a documented policy.

- Do not trust user_id, role, house_id, or recorded_by supplied by a
  client without authorization and relationship checks.

- Prevent mass assignment by using validated input only.

- Rate-limit login, password reset, QR verification, and abuse-prone
  endpoints.

- Keep secrets in environment configuration and rotate exposed
  credentials.

- Use least-privilege database credentials and safe production error
  handling.

- Review database privileges and constraints; test row-level security if
  it is adopted.

- Log security-relevant changes without logging passwords, tokens, or
  unnecessary sensitive data.

- Back up the database and periodically test restoration.

# 9. Non-Functional Requirements

| **Category**    | **Planning requirement**                                                     | **Verification**                         |
|-----------------|------------------------------------------------------------------------------|------------------------------------------|
| Security        | Every sensitive endpoint has server-side authorization and validated inputs. | Negative authorization tests and review. |
| Performance     | Paginate lists, index common filters, avoid unbounded reports.               | Measure with representative data.        |
| Usability       | Consistent labels, feedback, confirmations, recoverable errors.              | Task-based user acceptance testing.      |
| Responsiveness  | Web UI usable from 360 px through desktop layouts.                           | Viewport tests and manual review.        |
| Accessibility   | Keyboard access, labels, contrast, focus states, meaningful errors.          | axe checks plus manual keyboard testing. |
| Maintainability | Feature-oriented frontend, Laravel boundaries, migrations and tests.         | Code review and CI.                      |
| Consistency     | All clients use same backend business rules.                                 | Cross-client API contract tests.         |
| Reliability     | Backups, restore procedure, transaction-safe operations.                     | Restore drill and failure tests.         |
| Privacy         | Only necessary student information shown to authorized roles.                | Permission and data exposure review.     |
| Time handling   | Store timestamps consistently and display Asia/Manila local time.            | Boundary tests for event windows.        |

# 10. Backend Testing Strategy

## Backend tests

- Unit tests for point calculations, rankings, assignment rules, and event status rules.
- API tests for authentication, validation, CRUD operations, and report filters.
- Authorization tests for each role and sensitive endpoint.
- Database tests for duplicate attendance and one-active-assignment constraints.
- Transaction tests for transfers and point reversals.
- QR tests for expired, malformed, reused, and unauthorized tokens.
- Audit tests proving critical changes create an audit record.

# 11. Deployment Plan

## 11.1 Proposed Deployment

Browser  
\|  
\| HTTPS  
v  
Nginx  
\|-- / -\> React production build (static files)  
\|-- /api -\> Laravel application  
\|  
+--\> PostgreSQL (persistent volume)  
+--\> Queue worker (if enabled)  
+--\> Scheduler (if enabled)

## 11.2 Container Plan

- Build React in a Node stage and copy static output into an Nginx
  image.

- Run Laravel in an appropriate PHP runtime/container; define
  reverse-proxy routing for /api.

- Run PostgreSQL with a named persistent volume; do not keep data only
  in a disposable container layer.

- Use Docker Compose for local development and integration tests.

- Keep production secrets out of images and source control.

- Use separate environment configuration for local, test, and
  production.

- Define backup, restore, migration, rollback, and health-check
  procedures.

## 11.3 Environment Variable Plan

| **Variable example**                      | **Purpose**                             | **Exposure**                                    |
|-------------------------------------------|-----------------------------------------|-------------------------------------------------|
| APP_ENV                                   | Laravel environment                     | Server only                                     |
| APP_KEY                                   | Laravel encryption key                  | Secret; server only                             |
| APP_URL                                   | Backend canonical URL                   | Server configuration                            |
| DB_HOST / DB_PORT                         | Database connection                     | Server only                                     |
| DB_DATABASE / DB_USERNAME                 | Database identity                       | Server only                                     |
| DB_PASSWORD                               | Database credential                     | Secret; server only                             |
| SESSION_DOMAIN / SANCTUM_STATEFUL_DOMAINS | Cookie-auth configuration if applicable | Server configuration                            |
| CORS_ALLOWED_ORIGINS                      | Allowed browser origins                 | Server configuration                            |
| VITE_API_BASE_URL                         | Frontend API base URL                   | Public build-time value; never put secrets here |

Exact variable names depend on deployment. Variables prefixed with
VITE\_ are embedded in the client build and must be treated as public.

# 12. Implementation Phases

| **Phase**                       | **Work items**                                                                              | **Exit criteria**                              |
|---------------------------------|---------------------------------------------------------------------------------------------|------------------------------------------------|
| 1\. Confirm requirements        | Approve roles, student fields, transfer rules, statuses, point policy, hosting constraints. | Decisions documented.                          |
| 2\. Repository and environments | Set up backend/frontend repos or monorepo, Docker, code quality tools.                      | Both apps run locally.                         |
| 3\. Database and API foundation | Migrations, models, seed houses, auth, API conventions, OpenAPI.                            | Schema and auth tests pass.                    |
| 4\. Students and houses         | CRUD, house records, assignments and transfer history.                                      | Uniqueness and authorization tests pass.       |
| 5\. Events and attendance       | Event lifecycle, participating houses, attendance and QR design.                            | Duplicate and invalid attendance rejected.     |
| 6\. Points and rankings         | Rules, awards/reversals, totals and ranking endpoints.                                      | Totals verified with fixtures.                 |
| 7\. Announcements and audit     | Publishing, targeting, notifications if approved, audit logging.                            | Critical actions traceable.                    |
| 8\. Reports and dashboard       | Membership, attendance, points, rankings and filters.                                       | Reports match source records.                  |
| 9\. Frontend integration        | Responsive React screens, typed API, caching and error handling.                            | Main workflows pass end to end.                |
| 10\. Hardening and release      | Security, accessibility, backups, CI, deployment and UAT.                                   | Release checklist and known issues documented. |

# 13. Decisions Requiring Confirmation

| **Decision**        | **Current proposal**                                     | **Why confirm**                               |
|---------------------|----------------------------------------------------------|-----------------------------------------------|
| Course data         | Free text or normalized courses table                    | Affects validation and reports.               |
| Student login       | Student can exist without account                        | Determines identity linking and self-service. |
| Role permissions    | Administrator, House Officer, Faculty, Student           | Must match real authority.                    |
| Transfer policy     | Authorized transfers with history                        | Who may transfer and when.                    |
| Attendance statuses | Present, late, excused; final set to confirm             | Needed for reports/rules.                     |
| QR workflow         | Time-limited server-generated token/session              | Who scans, token lifetime and checks.         |
| Point rules         | Approved rules and transaction history                   | Scoring and approval flow unspecified.        |
| Ranking history     | Compute current rankings from point records              | Historical snapshots may be needed.           |
| Announcements       | Global or house-targeted audiences                       | Audience and moderation rules.                |
| Notifications       | In-app first; other channels optional                    | Email/SMS/push may add dependencies.          |
| Authentication      | Sanctum; SPA/mobile split to confirm                     | Depends on domains and client implementation. |
| Hosting             | Docker + Nginx; provider not selected                    | Confirm cost, availability and persistence.   |
| Exports             | CSV/PDF optional                                         | Confirm required formats.                     |
| Retention/privacy   | Minimal data, restricted access, backup/retention policy | Needs institutional approval.                 |
| Maps                | Optional Leaflet venue map                               | Not required for core event management.       |

# 14. Risks and Mitigation

| **Risk**                         | **Impact**                       | **Mitigation**                                                  |
|----------------------------------|----------------------------------|-----------------------------------------------------------------|
| Frontend-only permission checks  | Unauthorized access              | Enforce Laravel policies and test negative cases.               |
| Duplicate attendance/assignments | Incorrect reports and membership | Database constraints and transaction-safe logic.                |
| Unclear point rules              | Disputed rankings                | Approve scoring policy; preserve award/reversal history.        |
| QR token sharing/replay          | Fraudulent attendance            | Short-lived tokens, server checks, rate limits, audit records.  |
| Overly broad student access      | Privacy exposure                 | Least privilege, scoped queries, authorization tests.           |
| API/client schema drift          | Runtime errors                   | OpenAPI generation and typed-client CI checks.                  |
| Free-tier hosting changes        | Downtime or unexpected cost      | Confirm provider terms; maintain backups and migration options. |
| Scope expansion                  | Delayed delivery                 | Prioritize core workflows; defer optional features.             |

# 15. Acceptance Criteria

- Authorized users can create, search, update, and deactivate student
  records.

- Each student has at most one active house assignment; transfers
  preserve history.

- Events can be created and associated with one or more houses.

- Attendance is recorded once per student per event, and authorized
  corrections are traceable.

- Point awards/reversals produce correct totals and rankings.

- Reports reconcile with student, attendance, and point records.

- Laravel enforces role-based access independently of the frontend.

- Announcements are visible only to intended audiences.

- Critical administrative actions create protected audit records.

- Web application works at agreed viewport sizes and handles loading,
  empty, and error states.

- API documentation is available and frontend types can be generated.

- Automated tests pass and deployment/backup/restore procedures are
  documented.

# 16. Proposed Repository Layout

cisc-house-management-system/  
backend/  
app/Http/Controllers/Api/V1/  
app/Http/Requests/  
app/Http/Resources/  
app/Models/  
app/Policies/  
app/Services/  
app/Jobs/  
app/Notifications/  
database/migrations/ seeders/ factories/  
routes/api.php  
tests/Feature/ Unit/  
Dockerfile  
web/  
src/ public/ tests/  
Dockerfile  
infra/  
nginx/  
docker-compose.yml  
docs/  
architecture.md  
api-guidelines.md  
security-checklist.md  
deployment.md  
.env.example  
README.md

Adjust repository organization to the team’s workflow. Never commit real
.env files, database passwords, production keys, or access tokens.

# 17. Conclusion

The proposed architecture separates the React web interface from Laravel
business logic and PostgreSQL persistence. This allows web, desktop, and
mobile clients to share consistent data and authorization rules while
being developed independently.

Confirm open business decisions first, then establish database
constraints and authentication, implement student/house/event/attendance
workflows, and add points, reports, announcements, and audit trails.
Develop security controls, tests, and deployment procedures alongside
each module.

# Appendix A. Initial Requirement-to-Test Traceability

| **Requirement**                 | **API area**                | **Web screen**             | **Example test**                                                        |
|---------------------------------|-----------------------------|----------------------------|-------------------------------------------------------------------------|
| Student search/management       | /students                   | Student list/details/form  | Search returns matches; unauthorized update denied.                     |
| One active assignment           | /students/{id}/assignments  | Assignment panel           | Second active assignment rejected; transfer closes previous assignment. |
| House events                    | /events                     | Calendar/event detail/form | Invalid time range rejected; unauthorized edit denied.                  |
| Duplicate attendance prevention | /events/{id}/attendance     | Attendance list/QR result  | Second record for same event/student rejected.                          |
| Correct rankings                | /point-awards and /rankings | Points/rankings            | Awards and reversals produce expected totals.                           |
| Role-based access               | All protected endpoints     | Role-aware navigation      | Unauthorized user receives 403 or appropriate inaccessible response.    |
| Announcement targeting          | /announcements              | Announcements page         | User outside audience cannot retrieve restricted announcement.          |
| Audit history                   | /audit-logs                 | Audit log screen           | Critical operation creates log; ordinary user cannot alter it.          |
