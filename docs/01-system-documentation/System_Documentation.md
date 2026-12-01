
::: {custom-style="Front"}
Abstract
:::

College house programs need dependable records of membership, event attendance and points. Paper sign-in sheets can be filled in for absent students, and separate files make standings hard to audit. This document describes CISC House Hub, a system for the three houses of the College of Information Sciences and Computing: Java, Python and Perl. A Laravel REST API with a PostgreSQL database serves a React web application, an Expo mobile application and an Electron desktop application. The enabling technology is server-validated check-in. A short code derived with HMAC-SHA256 rotates at a set interval, and the server accepts it only from an eligible student, once per event. Location is not checked. Business rules are enforced by server-side policies, transactions and database constraints, and points are voided rather than edited. In local testing, the backend suite ran 349 tests with 0 failures and 93.2 percent line coverage, and the web, desktop and mobile suites also passed. The system is deployed with Docker Compose behind a public HTTPS address. User acceptance testing and field accuracy of the geofence check have not yet been measured. [TEAM: after evaluation, add the System Usability Scale score and check-in accuracy, and keep this abstract between 200 and 300 words.]

::: {custom-style="Front"}
Acknowledgment
:::

The authors thank their instructor, Mr. Rinante Buntod of the College of Information Sciences and Computing, Central Mindanao University, for guidance throughout the project. [TEAM: thank the user testers and anyone else who helped.]

**Declaration of AI tools.** Claude Code (Anthropic) was used for parts of the project. Git history shows commits with a Claude co-author line. It was used to review and fix code, add automated tests, configure Docker and continuous integration, and draft this document, the user manual and the research paper from the project's source code. Results quoted here come from commands that were run on the project. The research paper states that Claude Code was used for the same kinds of work and also to set up the CI/CD pipeline and deployment. [TEAM: list every other AI tool, what each member used AI for, and how the team checked the output. Each member must be able to explain the submitted code and text.]

::: {custom-style="Front"}
Approval Sheet
:::

This System Documentation of **CISC House Hub**, prepared by Aaron Clyde C. Cervantes, Gabriel Francis Araneta and John Rio Pinatacan for ITSD 85, Special Topics in Software Development, is approved.

\

________________________________

**Rinante M. Buntod**, Subject Instructor

Date: ______________

# Introduction

## Background

The College of Information Sciences and Computing groups its students into three houses named Java, Python and Perl. The program has to answer who belongs to each house, who attended each event, how many points each house has and who changed a record. At present, the officer of each house writes down every attendance record by hand and calculates the points of each house for their own records. [TEAM: add evidence from the intended users, such as interviews, sample sheets or examples of errors.]

## Problem Statement

Attendance and points affect house standings, so both must be hard to falsify and easy to explain. A signature sheet can be signed for another person, and a printed QR code can be photographed and forwarded. Records kept in separate files can disagree, and a changed total leaves no trace of who changed it or why.

## Objectives

**General objective.** To develop a secure multi-platform system for managing a college house program.

**Specific objectives.**

1. Keep student records, house membership and transfers with a preserved history.
2. Record attendance with rotating QR codes checked by the server, with an accountable manual fallback.
3. Compute house standings from an auditable point ledger.
4. Enforce role-based access on the server for the web, mobile and desktop clients.
5. Evaluate the system with automated tests, a check-in field trial and user acceptance testing.

## Scope and Limitations

The system covers accounts, students, houses, assignments, events, attendance, points, announcements, notifications, reports and an audit log. It does not include biometric identification, continuous location tracking, payments or messaging between users. The mobile application serves students and house officers and has no registration or password recovery. The desktop application serves administrators and has no notification inbox. There are no push notifications or live updates. Check-in relies on the position reported by the phone, so a falsified position with a code relayed at the same time could pass.

## Significance

Students can see how their house stands and why. House officers record activity once and see it on every client. Administrators and faculty can trace each change to a person and a time. The college keeps one consistent record in place of separate sheets.

## Definition of Terms

| Term | Meaning in this system |
|---|---|
| House | One of the three student groups: Java, Python or Perl. |
| House officer | A user who manages activity for one house. |
| Assignment | A student's membership of a house for a period of time. |
| Rotating code | A check-in code that changes every rotation period. |
| Check-in attempt | A logged try at self check-in, accepted or rejected. |
| Point ledger | The list of point awards. Entries are voided, never edited. |
| Audit log | An append-only record of administrative actions. |


# Review of Related Literature and Systems

## Web Interfaces and API Design

The system follows the resource-oriented style described as REST, in which clients act on resources through a uniform interface [1]. HTTP semantics, including the meaning of methods and status codes, are defined in RFC 9110 [2]. RFC 9457 defines a standard format for error details in HTTP APIs [3]. CISC House Hub uses its own JSON error object, which carries a code, a message and field details. The interface is described with OpenAPI 3.1 [4], generated from the source code so that it stays close to the implementation.

## Security and Access Control

Role-based access control assigns permissions to roles instead of individuals [5], and a NIST standard model was proposed for it [6]. The OWASP Top 10 places broken access control first among web application risks [7], and the Application Security Verification Standard lists testable requirements [8]. NIST SP 800-63B-4 gives guidance on authentication and authenticator management [9]. Current OAuth security practice recommends limiting the privileges of access tokens [10]; the system applies the same idea with token abilities.

## Time-Based Codes and Location

HMAC authenticates a message with a hash function and a secret key [11]. TOTP applies HMAC to a time counter to make one-time passwords [12]. The check-in codes use a similar time window but are not an implementation of TOTP. Distance between two points on a sphere is computed with the haversine formula [13]. Positions from phones carry error; a study of assisted GPS on high-sensitivity phones found them less accurate than regular GPS units, with larger errors indoors [14]. QR codes are a standardized symbology that phone cameras can read [15]. Masalha and Hirzallah described a student attendance system based on scanning QR codes with phones [16].

## Quality and Usability

ISO/IEC 25010 defines a model of product quality [17]. The System Usability Scale is a ten-item measure of perceived usability [18]. WCAG 2.2 gives success criteria for accessible web content [19]. The application stack is documented by Laravel [20], PostgreSQL [21] and React [22].

## Existing Systems

The team compared CISC House Hub with six systems, using their published descriptions. A table entry states only what the source reports. NR means not reported by the source, and a dash means not applicable. This comparison is the one in the team's research paper, and the entries have not been checked again for this document.

Four research prototypes [16], [23]-[25] verify presence with a QR code and a location check. Two of them limit the life of the code and bind each account to a registered phone [23], [24], which CISC House Hub does not do. These prototypes treat attendance as a stand-alone function and do not report role-based access, an audit trail or house points. Anthology Engage [26] is a commercial platform that manages student organizations and records event attendance by scanning a personal event pass that each student carries, so it needs no venue code or geofence. LiveSchool House Points [27] keeps house standings and lets staff award points, but it does not record event attendance.

| System | Rotating code | Geofence | House points | Roles | Audit trail | Cost |
|---|---|---|---|---|---|---|
| Masalha and Hirzallah [16] | Per session | Yes | No | NR | NR | Prototype |
| Nwabuwe et al. [23] | 20 s | Polygon | No | NR | NR | Prototype |
| AttendEase [24] | Time-limited | 50 m | No | NR | NR | Prototype |
| Ayop et al. [25] | NR | GPS | No | NR | NR | Prototype |
| Anthology Engage [26] | No (pass) | NR | NR | Yes | NR | Subscription |
| LiveSchool House Points [27] | - | - | Yes | Yes | NR | Commercial |
| CISC House Hub | 10-300 s | No (removed) | Ledger | 4 roles | Append-only | No license fee |


## Synthesis

The literature supports combining a time-limited code with a location check, while showing that location alone is imprecise and that neither proves who holds the phone. The design therefore limits the accepted time window, requires a reported accuracy limit, logs every attempt for evaluation, and keeps a manual path that records who acted and why. Compared with the systems above, CISC House Hub treats attendance not as an isolated tool but as one transaction in a house program that also manages membership, points, announcements and reports, with server-side roles and an append-only audit trail.

# Requirements Specification

## Users and Roles

Four roles use the system: administrator, house officer, faculty and student.

![Use case diagram](../diagrams/use-case.png){width=5.6in}


## Functional Requirements

| ID | User story | Acceptance criteria |
|---|---|---|
| FR-01 | As a user, I want to sign in so that I can use my role's functions. | Correct credentials of an active account succeed; others get the same refusal. |
| FR-02 | As a student, I want to register so that I can join. | The account stays inactive until an administrator approves it. |
| FR-03 | As a user, I want to reset my password. | The reply is the same whether or not the account exists. |
| FR-04 | As an administrator, I want to manage students. | Student numbers are unique; deactivation keeps history. |
| FR-05 | As an administrator, I want to manage houses. | A house that other records use cannot be deleted. |
| FR-06 | As an administrator, I want to assign and transfer students. | A student has at most one open assignment. |
| FR-07 | As an officer, I want to run events for my house. | Status changes follow the allowed transitions. |
| FR-08 | As a student, I want to check in at a venue. | Only a current code from an eligible student is accepted, once per event. |
| FR-09 | As an officer, I want to record attendance by hand. | A reason is required and audited. |
| FR-10 | As an officer, I want to award points. | Each award names an event or rule; mistakes are voided. |
| FR-11 | As an officer, I want to publish announcements. | Only the intended audience sees and is notified. |
| FR-12 | As staff, I want reports. | Officers see their own house; ranges are at most 365 days. |
| FR-13 | As an administrator, I want to control accounts. | Suspension ends access; accounts are never deleted. |
| FR-14 | As a visitor, I want to see house standings. | No student data is public. |


## Roles and Permissions Matrix

| Area | Admin | House officer | Faculty | Student |
|---|---|---|---|---|
| Users | Manage | Own record | Own record | Own record |
| Students | Read, write | Read own house | Read | Own record |
| Events | All | Create for own house, edit own | Read | Read non-draft |
| Show check-in code | All | Own or participating | Own or participating | No |
| QR self check-in | No | No | No | Yes |
| Manual attendance | Yes | Own-house students | No | No |
| Point awards | Grant, void | Own house; void own | No | No |
| Announcements | All | Own house, own posts | Read | General and own house |
| Reports | All | Own house | Yes | No |
| Audit log | Yes | No | No | No |


## Non-Functional Requirements

| ID | Area | Requirement and how it is met |
|---|---|---|
| NFR-01 | Security | Hashed passwords, server-side policies, validation on writes, rate limits on sign-in, check-in and account actions. |
| NFR-02 | Privacy | Only the computed distance and reported accuracy of a check-in are stored, not coordinates. |
| NFR-03 | Performance | List endpoints are paged, at most 100 rows. Attendance reports need optimization for many events. Load has not been measured. |
| NFR-04 | Usability | Responsive web layout; automated accessibility scans on selected web pages. Usability with users is not yet measured. |
| NFR-05 | Availability | Containers restart unless stopped; database data is kept in a volume and dumped daily. |
| NFR-06 | Maintainability | One API for all clients, versioned migrations, automated tests and lint in continuous integration. |


## Requirements Traceability Matrix

Each functional requirement is linked to its endpoints, screens and backend test classes. The build fails if a named test class is absent from the test results.

| Requirement | API | Screen | Test classes |
|---|---|---|---|
| FR-01 Sign in and sign out | POST /api/v1/auth/login, /auth/token, /desktop/auth/login | Sign in | LoginTest, TokenLoginTest, DesktopAuthTest |
| FR-02 Register and be approved | POST /auth/register, /users/{user}/approve | Create account, User Accounts | RegistrationTest, UserAccountLifecycleTest |
| FR-03 Reset a password | POST /auth/forgot-password, /reset-password | Forgot password | PasswordResetTest |
| FR-04 Manage students | /students | Students | StudentCrudTest |
| FR-05 Manage houses | /houses | Houses | HouseManagementTest, DeleteWithHistoryTest |
| FR-06 Assign and transfer | POST /house-assignments | Students, House assignments | HouseAssignmentTest |
| FR-07 Manage events | /events, /events/{event}/status | Events | EventManagementTest |
| FR-08 QR check-in | GET /events/{event}/qr-token, POST /attendance/verify | Venue QR, Check in | QrCheckInTest, ShortCodeCheckInTest |
| FR-09 Manual attendance | /events/{event}/attendance | Attendance | AttendanceManualTest |
| FR-10 Points and rankings | /point-awards, /point-rules, /rankings | Points, Rankings | PointAwardTest, PointRuleTest |
| FR-11 Announcements and notices | /announcements, /notifications | Announcements, Notifications | AnnouncementTest, NotificationTest |
| FR-12 Reports | /reports/membership, /reports/attendance | Reports | MembershipReportTest, AttendanceReportTest |
| FR-13 Account administration | /users and its actions | User Accounts | UsersManagementTest, UsersAccessTest |
| FR-14 Public standings | /public/houses, /public/rankings | Landing page | PublicInfoTest |


# System Design

## Architecture

![System architecture](../diagrams/architecture.png){width=5.6in}


Controllers are thin. Form requests validate input, policies authorize access, and services hold transactional business rules and audit logging. A helper shapes responses. The clients repeat only display logic and pre-checks; the server decides.

## Deployment View

![Deployment diagram](../diagrams/deployment.png){width=5.6in}


## Database Design

PostgreSQL holds the data. Constraints enforce key rules: one open house assignment per student, one attendance record per student and event, a required officer and reason for manual attendance, and a required distance for QR attendance. Triggers prevent deleting users and changing audit rows. House standings come from a view that ignores voided awards.

![Entity relationship diagram](../CISC%20House%20Hub%20ER%20Diagram.png){width=5.6in}

## Data Dictionary

The tables below were generated from the project's migrations on a local test database.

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


## API Design

Resources are under `/api/v1` with plural names. Successful responses wrap results in `data`; lists add `meta` with the current page, page size, total and total pages. Lists accept `page`, `limit` or `per_page`, `sort`, and resource filters. Errors carry `message`, optional field `errors`, and an `error` object with a code, message and details.

| Status | Meaning |
|---|---|
| 200 | Success |
| 201 | Created, with a Location header where the resource has its own address |
| 204 | Success with no body |
| 400 | Invalid input |
| 401 | Not signed in or wrong credentials |
| 403 | Not allowed |
| 404 | Not found |
| 409 | Duplicate or conflict |
| 422 | Business rule failed |
| 429 | Too many requests |
| 500 | Unexpected error without a stack trace in production |


## User Interface Design

The three clients share a visual system called House Standards: common colours, house crests and wording for standings. [TEAM: add the wireframes beside the final screens.]

![Web landing page](../screenshots/web/public/01-landing.png){width=5.4in}


![Web administrator dashboard](../screenshots/web/admin/01-dashboard.png){width=5.4in}


![Web student check-in](../screenshots/web/student/04-check-in.png){width=5.4in}


![Desktop event management](../screenshots/desktop/07-events.png){width=5.4in}


![Mobile student home](../screenshots/mobile/02-student-home.png){width=2.3in}


![Mobile officer check-in code](../screenshots/mobile/09-officer-qr-code.png){width=2.3in}


## Security Design

![Sequence diagram of web sign-in](../diagrams/login-sequence.png){width=5.6in}


The web client uses a session cookie with a CSRF token. Mobile tokens last 14 days and carry the mobile ability. On mobile, every user may sign out, mark notifications read, change their own name and change their password; a student may also check in; a house officer may also create and change events, record or remove attendance, award or void points and publish announcements, only for their own house. Faculty and administrators cannot use mobile; desktop tokens last 30 days and carry named permissions. Suspension, rejection, deactivation and password reset delete the account's tokens and sessions. Requests pass authentication, an active-account check, client-specific limits and resource policies. The request log records method, path, status, duration and user id, without query strings, headers or bodies.

## Design of the Technology Integration

For each event the server keeps a secret and a rotation period of 10 to 300 seconds, 30 by default. For Unix time t and period r, the window is the whole part of t divided by r. The code is the first 16 hexadecimal characters of HMAC-SHA256, keyed by the secret, over the event id and window. A six-digit alternative is derived with a separate input. The current and previous windows are accepted; matches up to five windows old are reported as expired.

The server checks, in order: the event is open; the student has a participating house; no attendance exists yet; the code is current and not already used by the student. The phone's location is not checked: an earlier version compared it with a geofence around the venue, and that check was removed. Accepted check-ins write attendance, attempt and audit rows in one transaction. Rejected attempts are logged with a reason. The log keeps the user, window reference, result, reason, distance, accuracy, response time, platform, version label and time. If automated check-in cannot be used, an authorized person records attendance with a reason. Screens say that the server makes the check-in decision.

# Implementation

## Technology Stack

| Layer | Technology | Reason |
|---|---|---|
| API | Laravel 12 on PHP 8.2 | Validation, policies, migrations and testing are built in. |
| Authentication | Laravel Sanctum | Cookie sessions for the web and tokens for apps. |
| API description | Scramble | Generates OpenAPI from the code. |
| Database | PostgreSQL 17 | Constraints, triggers, views and transactions. |
| Web | React 19, Vite, TypeScript | Typed components and fast builds. |
| Mobile | Expo, React Native | One TypeScript code base with camera and location access. |
| Desktop | Electron | Installable administrator client. |
| Delivery | Docker Compose, Nginx, GitHub Actions | Repeatable builds and automated checks. |


## Project Structure

| Folder | Contents |
|---|---|
| backend/ | API, migrations, seeders and tests |
| frontend/web/ | Web client, unit and end-to-end tests |
| frontend/desktop/ | Desktop client and tests |
| frontend/mobile/ | Mobile client and tests |
| infra/ | Compose file, Nginx, database scripts |
| .github/workflows/ | CI/CD workflow |
| docs/ | Project documents |


## Key Modules

| Module | Responsibility |
|---|---|
| AttendanceService | Check-in validation, attempt log and manual attendance |
| QrTokenService | Rotating codes, short codes and distance |
| HouseAssignmentService | Locked, transactional assignment and transfer |
| PointService | Awards, voids and rules |
| AnnouncementService | Draft, publish and archive |
| NotificationService | Audiences and in-app notices |
| ReportService | Membership and attendance summaries |
| AuditLogger | Append-only audit entries |


The center of the distance calculation is:

```php
$a = sin($dLat / 2) ** 2
    + cos(deg2rad($lat1)) * cos(deg2rad($lat2)) * sin($dLon / 2) ** 2;

return $earthRadiusM * 2 * atan2(sqrt($a), sqrt(1 - $a));
```

## Coding Standards and Git Workflow

Project standards are in `docs/project docu/`. PHP is formatted and checked with Laravel Pint, and the web client with ESLint and TypeScript. Work is done on branches and merged through pull requests. [TEAM: confirm that the branch ruleset on main requires a pull request and passing checks, and describe how members reviewed each other's work.]

## Open-Source Credits

Laravel, Sanctum, Scramble, React, React Native, Expo, Electron, Vite, TanStack Query, Tailwind CSS and react-native-qrcode-svg are used under the MIT License; qrcode.react and Lucide under the ISC License; PostgreSQL under the PostgreSQL License; Nginx under a two-clause BSD license; and the Bricolage Grotesque and Source Sans 3 fonts under the SIL Open Font License 1.1.

# Testing and Evaluation

## Test Plan

Backend feature tests run against a dedicated PostgreSQL database and cover success and failure cases. The web client has unit tests and browser tests with accessibility scans. Desktop and mobile logic is tested with the Node test runner. Scripted simulations exercised check-in and other actions across clients against a running API.

## Automated Test Results

All runs were local, on 2 December 2026.

| Suite | Result |
|---|---|
| Backend (PHPUnit) | 349 of 349 passed |
| Backend line coverage (PCOV, PHP 8.2 container) | 93.2 percent |
| Web unit (Vitest) | 94 passed |
| Desktop | 74 passed |
| Mobile | 20 passed |
| Web end-to-end (Playwright) | 10 passed on 2 December 2026 |


For the deployed commit `a1b1a31`, the GitHub Actions run on 2 December 2026 passed all 458 tests (287 backend, 86 web, 73 desktop, 12 mobile) with 92.7 percent backend line coverage. The figures in the table are from a later local run of changes that are not yet deployed. After that, the clients were brought closer together and a further local run passed 342 backend, 100 web, 84 desktop and 32 mobile tests.

| Backend test class | Tests | Passed |
|---|---|---|
| AnalyticsAndAiSummaryTest | 7 | 7 |
| AnnouncementTest | 13 | 13 |
| ApiDocsTest | 2 | 2 |
| AttendanceManualTest | 9 | 9 |
| AttendanceReportTest | 6 | 6 |
| AuditLogAccessTest | 4 | 4 |
| CheckSupabaseConnectionTest | 3 | 3 |
| DeleteWithHistoryTest | 7 | 7 |
| DesktopAuthTest | 15 | 15 |
| EventManagementTest | 10 | 10 |
| ExampleTest | 2 | 2 |
| HardeningTest | 10 | 10 |
| HealthEndpointTest | 4 | 4 |
| HouseAssignmentTest | 6 | 6 |
| HouseManagementTest | 8 | 8 |
| IntegrationRegressionTest | 11 | 11 |
| LoginTest | 8 | 8 |
| MalformedInputTest | 10 | 10 |
| MembershipReportTest | 6 | 6 |
| MobileWritesTest | 9 | 9 |
| MyAttendanceTest | 5 | 5 |
| NotificationTest | 10 | 10 |
| PasswordResetTest | 4 | 4 |
| PointAwardTest | 13 | 13 |
| PointRuleTest | 7 | 7 |
| ProductionErrorResponsesTest | 2 | 2 |
| ProfileTest | 9 | 9 |
| PublicInfoTest | 3 | 3 |
| QrCheckInTest | 10 | 10 |
| RankingTest | 6 | 6 |
| RegistrationTest | 6 | 6 |
| RestConventionsTest | 8 | 8 |
| SchemaIntegrityTest | 16 | 16 |
| SessionRevocationTest | 4 | 4 |
| SessionTest | 5 | 5 |
| ShortCodeCheckInTest | 7 | 7 |
| StatusCodeTest | 7 | 7 |
| StudentAccessTest | 6 | 6 |
| StudentCrudTest | 6 | 6 |
| TokenLoginTest | 26 | 26 |
| UserAccountLifecycleTest | 15 | 15 |
| UsersAccessTest | 7 | 7 |
| UsersManagementTest | 17 | 17 |


## Integration Findings

Cross-platform testing found defects that the earlier suites had not: a scanned check-in link was lost after sign-in; wrong-typed input caused server errors; some deletions failed in the database; and long attendance lists were cut at 100 rows. Each was fixed with a test. On the Android emulator, some replies from the local development server arrived incomplete. The mobile client now retries reads and reports unconfirmed writes, but the cause is not known.

## Check-In Field Trial (T5)

[TEAM: run the trial in docs/evaluation/UAT_Kit.md at a real venue and complete the table with measured values.]

| Condition | Trials | Correct decisions |
|---|---|---|
| Current code, eligible student |   |   |
| Expired code |   |   |
| Second attempt |   |   |
| Student of a house not in the event |   |   |


[TEAM: report accuracy, false acceptance rate, false rejection rate and mean response time, with venue, radius, devices and dates.]

## User Acceptance Testing

[TEAM: test with at least five target users who gave written consent. Report each task's result.]

## Usability and Quality Evaluation

[TEAM: report the number of respondents, the mean System Usability Scale score and its interpretation.]

| ISO/IEC 25010 characteristic | n | Mean | Interpretation |
|---|---|---|---|
| Functional suitability |   |   |   |
| Performance efficiency |   |   |   |
| Usability |   |   |   |
| Reliability |   |   |   |
| Security |   |   |   |


# Deployment and Operations

## Infrastructure

**Current deployment.** The commit deployed on 2 December 2026 is `a1b1a31`. It runs on a developer's Windows laptop with Docker Desktop and a self-hosted runner in Ubuntu 24.04 under WSL 2. It is reachable only while the laptop is on and online with Docker Desktop and Tailscale running. A scheduled task on the laptop runs the Laravel scheduler every minute. The team's research paper reports that a backup of the deployed database was restored into a temporary container and that all 46 comparisons matched, and that outgoing email is only logged. Moving to a dedicated host and sending real email are still to do.

**Repository version.** The Compose file in the repository, which is not yet deployed, runs five services: the web server (Nginx with the built web client), the application (PHP-FPM), PostgreSQL, a scheduler and a backup job. Only the web server publishes a port, bound to the local machine. Tailscale Funnel provides the public HTTPS address https://cervantes-ac.tailea7e18.ts.net.

## CI/CD Pipeline

On a pull request to main, GitHub Actions runs backend lint and tests with coverage, and the web, desktop and mobile checks. On a push to main, when deployment is enabled, a self-hosted runner builds and starts the containers, runs migrations and verifies that `/api/health` reports the new commit and a connected database. The research paper reports that the run for `a1b1a31` passed and deployed. [TEAM: add a screenshot of a successful pipeline run.]

## Environment Variables

Names only: `APP_ENV_FILE`, `APP_NAME`, `APP_ENV`, `APP_DEBUG`, `APP_KEY`, `APP_TIMEZONE`, `APP_URL`, `FRONTEND_URL`, `SANCTUM_STATEFUL_DOMAINS`, `CORS_ALLOWED_ORIGINS`, `DB_CONNECTION`, `DB_DATABASE`, `DB_USERNAME`, `DB_PASSWORD`, `SESSION_DRIVER`, `SESSION_SECURE_COOKIE`, `CACHE_STORE`, `QUEUE_CONNECTION`, `MAIL_MAILER`, `MAIL_FROM_ADDRESS`, `ADMIN_EMAIL`, `ADMIN_PASSWORD`, `APP_BIND`, `APP_PORT`. The real values are kept in a file on the server and are not in the repository.

## Deploy and Rollback

Deployment follows `docs/deployment.md`. To roll back, revert the faulty change on main so that the pipeline builds the earlier code. Database changes are made forward-only in production; destructive rollback is avoided.

## Backup and Restore

The backup service dumps the database at start and daily, and removes dumps older than 14 days after a new one succeeds. Copies should also be kept off the server.

On 2 December 2026, a dump of the sample-data test database (267,546 bytes) was restored into an empty temporary database with exit code 0. Row counts of users (749), students (737), house assignments (738), events (19), attendance (1,911), point awards (36) and audit logs (212), the seven triggers and the ranking total (560) matched. [TEAM: repeat the restore with a backup from the deployed server and record it.]

## Monitoring

`/api/health` reports status, version and database connection. It answers 200 even when the database is unreachable, so monitoring must read the status field. Container logs hold one line per API request.

## Known Issues

Record edits have no version check, so the last save wins. The public health reply includes the PHP version and environment name. The attendance report issues queries for each event and house. Development packages for desktop and mobile still have moderate dependency advisories. The cause of incomplete replies seen on the emulator is unknown. The mobile officer screens and confirmation prompts were type-checked and bundled but have not been used on a device or emulator. Mobile has no reports, and faculty can use only the web client. An unknown event in a web check-in link leaves the event list blank.

# Summary, Conclusions and Recommendations

## Results Against Objectives

| Objective | Result |
|---|---|
| 1. Records and transfers | Implemented and covered by automated tests. |
| 2. Verified attendance | Implemented and tested in software. Field accuracy not yet measured. |
| 3. Auditable standings | Implemented with a voidable ledger and a database view. |
| 4. Server-side roles | Implemented through policies and token abilities, with tests. |
| 5. Evaluation | Automated tests completed. Field trial and user testing pending. |


## Conclusions

The system joins house membership, events, attendance, points, announcements, reports and auditing behind one API used by three clients. Keeping every check-in decision on the server makes the rules consistent across clients and leaves a log for evaluation. Automated results show that the implemented rules behave as tested. They do not show usability, field accuracy or behaviour under load. [TEAM: revise these conclusions after the evaluation.]

## Recommendations

Complete the field trial and user testing. Investigate the incomplete replies on real devices against the deployed server. Add contract tests for response shapes, version checks on edits, off-server backups, notifications that arrive without refreshing, and further defenses against falsified locations.

# References

[1] R. T. Fielding, "Architectural styles and the design of network-based software architectures," Ph.D. dissertation, Univ. California, Irvine, CA, USA, 2000.

[2] R. Fielding, M. Nottingham, and J. Reschke, "HTTP semantics," IETF, RFC 9110, Jun. 2022.

[3] M. Nottingham, E. Wilde, and S. Dalal, "Problem details for HTTP APIs," IETF, RFC 9457, Jul. 2023.

[4] OpenAPI Initiative, "OpenAPI specification, version 3.1.0," 2021.

[5] R. S. Sandhu, E. J. Coyne, H. L. Feinstein, and C. E. Youman, "Role-based access control models," *Computer*, vol. 29, no. 2, pp. 38-47, 1996.

[6] D. F. Ferraiolo, R. Sandhu, S. Gavrila, D. R. Kuhn, and R. Chandramouli, "Proposed NIST standard for role-based access control," *ACM Trans. Inf. Syst. Secur.*, vol. 4, no. 3, pp. 224-274, 2001.

[7] OWASP Foundation, "OWASP Top 10:2021," 2021.

[8] OWASP Foundation, "Application Security Verification Standard 5.0," 2025.

[9] D. Temoshok et al., "Digital identity guidelines: Authentication and authenticator management," NIST SP 800-63B-4, 2025.

[10] T. Lodderstedt, J. Bradley, A. Labunets, and D. Fett, "Best current practice for OAuth 2.0 security," IETF, RFC 9700, Jan. 2025.

[11] H. Krawczyk, M. Bellare, and R. Canetti, "HMAC: Keyed-hashing for message authentication," IETF, RFC 2104, 1997.

[12] D. M'Raihi, S. Machani, M. Pei, and J. Rydell, "TOTP: Time-based one-time password algorithm," IETF, RFC 6238, 2011.

[13] R. W. Sinnott, "Virtues of the haversine," *Sky Telesc.*, vol. 68, no. 2, p. 159, 1984.

[14] P. A. Zandbergen and S. J. Barbeau, "Positional accuracy of assisted GPS data from high-sensitivity GPS-enabled mobile phones," *J. Navig.*, vol. 64, no. 3, pp. 381-399, 2011.

[15] *Information Technology, QR Code Bar Code Symbology Specification*, ISO/IEC 18004:2015.

[16] F. Masalha and N. Hirzallah, "A students attendance system using QR code," *Int. J. Adv. Comput. Sci. Appl.*, vol. 5, no. 3, 2014.

[17] *Systems and Software Engineering, SQuaRE, Product Quality Model*, ISO/IEC 25010:2023.

[18] J. Brooke, "SUS: A quick and dirty usability scale," in *Usability Evaluation in Industry*, P. W. Jordan et al., Eds. London, U.K.: Taylor & Francis, 1996, pp. 189-194.

[19] W3C, "Web Content Accessibility Guidelines (WCAG) 2.2," W3C Recommendation, 2023.

[20] Laravel, "Laravel 12 documentation," 2025. [Online]. Available: https://laravel.com/docs/12.x

[21] PostgreSQL Global Development Group, "PostgreSQL 17 documentation," 2024. [Online]. Available: https://www.postgresql.org/docs/17/

[22] Meta Platforms, "React 19," 2024. [Online]. Available: https://react.dev

[23] A. Nwabuwe, B. Sanghera, T. Alade, and F. Olajide, "Fraud mitigation in attendance monitoring systems using dynamic QR code, geofencing and IMEI technologies," *Int. J. Adv. Comput. Sci. Appl.*, vol. 14, no. 4, pp. 938-945, 2023.

[24] S. Gaftandzhieva and G. Lyavova, "AttendEase: Fraud-resistant attendance tracking in higher education using dynamic tokens and geofencing," *Int. J. Adv. Comput. Sci. Appl.*, vol. 17, no. 9, pp. 230-242, 2026.

[25] Z. Ayop, C. Y. Lin, S. Anawar, E. Hamid, and M. S. Azhar, "Location-aware event attendance system using QR code and GPS technology," *Int. J. Adv. Comput. Sci. Appl.*, vol. 9, no. 9, 2018, doi: 10.14569/IJACSA.2018.090959.

[26] Anthology Inc., "Anthology Engage." [Online]. Available: https://www.anthology.com/solutions/student-success-engagement-and-retention/engage

[27] LiveSchool, "House Points." [Online]. Available: https://whyliveschool.com/apps/house-points

# Appendices

## Appendix A. User Manual

The User Manual is a separate document, `docs/02-user-manual/User_Manual.docx`. [TEAM: append its final PDF here.]

## Appendix B. API Reference

The OpenAPI 3.1 file `docs/03-api/openapi.yaml` describes 77 operations. It is also served at `/api/docs`. Schemas and examples are in that file.

| Method | Path | Summary or operation | Documented codes | Access |
|---|---|---|---|---|
| GET | /api/v1/analytics | GET /api/v1/analytics?days=30 — house comparison, weekly trend, top events, rejections | 200, 401, 403 | see Table 3.2 |
| POST | /api/v1/reports/summary | POST /api/v1/reports/summary — an AI-written summary of one report, with a rule-based fallback | 200, 401, 403, 422 | see Table 3.2 |
| GET | /api/v1/announcements | announcements.index | 200, 401, 403 | see Table 3.2 |
| POST | /api/v1/announcements | announcements.store | 200, 401, 403, 422 | see Table 3.2 |
| GET | /api/v1/announcements/{announcement} | announcements.show | 200, 401, 403, 404 | see Table 3.2 |
| PUT | /api/v1/announcements/{announcement} | announcements.update | 200, 401, 403, 404, 422 | see Table 3.2 |
| POST | /api/v1/announcements/{announcement}/publish | announcement.publish | 200, 401, 403, 404 | see Table 3.2 |
| POST | /api/v1/announcements/{announcement}/archive | announcement.archive | 200, 401, 403, 404 | see Table 3.2 |
| GET | /api/v1/events/{event}/attendance | attendance.index | 200, 401, 403, 404 | see Table 3.2 |
| POST | /api/v1/events/{event}/attendance | attendance.store | 200, 401, 403, 404, 409, 422 | see Table 3.2 |
| GET | /api/v1/events/{event}/attendance/summary | Per-house attendance summary for one event (backend.md §4.4) | 200, 401, 403, 404 | see Table 3.2 |
| POST | /api/v1/attendance/verify | Server-validated QR + geofence check-in for the scanning student. Rate-limited (throttle:check-in); every attempt is traceable in attendance_attempts whether accepted or rejected | 200, 401, 403, 422 | see Table 3.2 |
| GET | /api/v1/attendance/mine | Manual attendance record by an admin or officer | 200, 401, 403 | see Table 3.2 |
| DELETE | /api/v1/attendance/{attendance} | Correction: remove an attendance record (audited, reason required) | 204, 401, 403, 404, 422 | see Table 3.2 |
| GET | /api/v1/audit-logs | auditLog.index | 200, 401, 403 | see Table 3.2 |
| GET | /api/v1/audit-logs/{auditLog} | auditLog.show | 200, 401, 403, 404 | see Table 3.2 |
| POST | /api/v1/auth/login | POST /api/v1/login — authenticate and start a session | 200, 401, 403, 422 | see Table 3.2 |
| POST | /api/v1/auth/token | POST /api/v1/auth/token — Bearer-token sign-in for native clients. Same credential rules as login(), but no session is started | 200, 401, 403, 422 | see Table 3.2 |
| DELETE | /api/v1/auth/token | DELETE /api/v1/auth/token — sign out this device only | 204, 401 | see Table 3.2 |
| POST | /api/v1/auth/register | POST /api/v1/auth/register — self-service sign-up | 200, 422 | see Table 3.2 |
| POST | /api/v1/auth/forgot-password | POST /api/v1/auth/forgot-password — send a reset link through the password broker. The response is identical for known and unknown emails so the endpoint cannot be used to enumerate accounts | 200, 422 | see Table 3.2 |
| POST | /api/v1/auth/reset-password | POST /api/v1/auth/reset-password — complete the reset with a broker token | 200, 422 | see Table 3.2 |
| POST | /api/v1/auth/logout | POST /api/v1/logout — invalidate the current session | 204, 401 | see Table 3.2 |
| GET | /api/v1/auth/me | GET /api/v1/me — the authenticated user for the current session | 200, 401 | see Table 3.2 |
| PATCH | /api/v1/auth/profile | PATCH /api/v1/auth/profile — change the signed-in user's own display name | 200, 401, 422 | see Table 3.2 |
| POST | /api/v1/auth/change-password | POST /api/v1/auth/change-password — needs the current password; signs out other devices | 200, 401, 422 | see Table 3.2 |
| POST | /api/v1/desktop/auth/login | desktopAuth.login | 200, 401, 403, 422 | see Table 3.2 |
| GET | /api/v1/desktop/auth/me | desktopAuth.me | 200, 401, 403 | see Table 3.2 |
| POST | /api/v1/desktop/auth/logout | desktopAuth.logout | 204, 401, 403 | see Table 3.2 |
| GET | /api/v1/events | events.index | 200, 401, 403 | see Table 3.2 |
| POST | /api/v1/events | events.store | 200, 401, 403, 422 | see Table 3.2 |
| GET | /api/v1/events/{event} | events.show | 200, 401, 403, 404 | see Table 3.2 |
| PUT | /api/v1/events/{event} | events.update | 200, 401, 403, 404, 422 | see Table 3.2 |
| DELETE | /api/v1/events/{event} | events.destroy | 204, 401, 403, 404, 409 | see Table 3.2 |
| PATCH | /api/v1/events/{event}/status | Lifecycle transition: publish, start, complete, cancel | 200, 401, 403, 404, 409, 422 | see Table 3.2 |
| GET | /api/v1/events/{event}/qr-token | The current rotating QR value for venue display. Deliberately excludes the signing secret — clients render the code, Laravel validates scans | 200, 401, 403, 404 | see Table 3.2 |
| GET | /api/v1/health | v1.health_0 | 200 | public |
| GET | /api/health | v1.health_76 | 200 | public |
| GET | /api/v1/houses | houses.index | 200, 401, 403 | see Table 3.2 |
| POST | /api/v1/houses | houses.store | 200, 401, 403, 422 | see Table 3.2 |
| GET | /api/v1/houses/{house} | houses.show | 200, 401, 403, 404 | see Table 3.2 |
| PUT | /api/v1/houses/{house} | houses.update | 200, 401, 403, 404, 422 | see Table 3.2 |
| DELETE | /api/v1/houses/{house} | houses.destroy | 204, 401, 403, 404, 409 | see Table 3.2 |
| POST | /api/v1/house-assignments | Create an assignment; if one is already open this performs a transfer | 200, 401, 403, 409, 422 | see Table 3.2 |
| GET | /api/v1/house-assignments/{houseAssignment} | houseAssignment.show | 200, 401, 403, 404 | see Table 3.2 |
| GET | /api/v1/students/{student}/house-assignments | Full assignment history for a student (newest first), paginated | 200, 401, 403, 404 | see Table 3.2 |
| GET | /api/v1/notifications | notification.index | 200, 401, 403 | see Table 3.2 |
| POST | /api/v1/notifications/mark-all-read | Convenience: mark the caller's whole inbox read in one statement | 200, 401 | see Table 3.2 |
| GET | /api/v1/notifications/{notification} | notification.show | 200, 401, 403, 404 | see Table 3.2 |
| PATCH | /api/v1/notifications/{notification} | PATCH /notifications/{id} — set read_at once; idempotent | 200, 401, 403, 404, 422 | see Table 3.2 |
| GET | /api/v1/point-awards | pointAward.index | 200, 401, 403 | see Table 3.2 |
| POST | /api/v1/point-awards | pointAward.store | 200, 401, 403, 422 | see Table 3.2 |
| POST | /api/v1/point-awards/{pointAward}/void | Reversal: void a ledger row with complete void data (never edit/delete) | 200, 401, 403, 404, 422 | see Table 3.2 |
| GET | /api/v1/houses/{house}/points | One house's point history plus its standing from the rankings view | 200, 401, 404 | see Table 3.2 |
| GET | /api/v1/point-rules | List rules alphabetically. `?active=1/0` narrows the list to active or retired rules; omitting it (or sending a non-boolean) returns both | 200, 401, 403 | see Table 3.2 |
| POST | /api/v1/point-rules | pointRule.store | 200, 401, 403, 422 | see Table 3.2 |
| PATCH | /api/v1/point-rules/{pointRule} | pointRule.update | 200, 401, 403, 404, 422 | see Table 3.2 |
| GET | /api/v1/public/houses | GET /api/v1/public/houses — public house branding for the landing page | 200 | public |
| GET | /api/v1/public/rankings | GET /api/v1/public/rankings — the same derived standings members see | 200 | public |
| GET | /api/v1/rankings | ranking.index | 200, 401 | see Table 3.2 |
| GET | /api/v1/reports/membership | report.membership | 200, 401, 403, 422 | see Table 3.2 |
| GET | /api/v1/reports/attendance | report.attendance | 200, 401, 403, 422 | see Table 3.2 |
| GET | /api/v1/students | students.index | 200, 401, 403 | see Table 3.2 |
| POST | /api/v1/students | students.store | 200, 401, 403, 422 | see Table 3.2 |
| GET | /api/v1/students/{student} | students.show | 200, 401, 403, 404 | see Table 3.2 |
| PUT | /api/v1/students/{student} | students.update | 200, 401, 403, 404, 422 | see Table 3.2 |
| DELETE | /api/v1/students/{student} | Soft delete: deactivate the student, never remove the row | 200, 401, 403, 404 | see Table 3.2 |
| GET | /api/v1/users | user.index | 200, 401, 403 | see Table 3.2 |
| POST | /api/v1/users | POST /api/v1/users — administrator creates an account (D-07). No password is set (D-10); a broker reset link activates it separately | 200, 401, 403, 422 | see Table 3.2 |
| GET | /api/v1/users/{user} | user.show | 200, 401, 403, 404 | see Table 3.2 |
| PATCH | /api/v1/users/{user} | PATCH /api/v1/users/{user} — role, activation state, officer house | 200, 401, 403, 404, 409, 422 | see Table 3.2 |
| POST | /api/v1/users/{user}/approve | POST /api/v1/users/{user}/approve — activate a pending/rejected account (D-08). Audited as user.approved; the legacy PATCH path is unchanged | 200, 401, 403, 404, 409 | see Table 3.2 |
| POST | /api/v1/users/{user}/reject | POST /api/v1/users/{user}/reject — deactivate with a mandatory reason (D-08). Never deletes the account. Revokes live sessions (D-06) | 200, 401, 403, 404, 409, 422 | see Table 3.2 |
| POST | /api/v1/users/{user}/suspend | POST /api/v1/users/{user}/suspend — temporarily withdraw access (D-05). Suspension is the reversible sibling of rejection: identity, role and history stay intact, `is_active` drops to false (which also locks the legacy login path and the `active` middleware), and only an administrator can put it back. The account is never deleted | 200, 401, 403, 404, 409, 422 | see Table 3.2 |
| POST | /api/v1/users/{user}/reactivate | POST /api/v1/users/{user}/reactivate — restore a suspended or deactivated account (D-05). Restoring clears the stored reason so a stale explanation cannot shadow the new state; the act itself is audited | 200, 401, 403, 404, 409 | see Table 3.2 |
| POST | /api/v1/users/{user}/send-password-reset | POST /api/v1/users/{user}/send-password-reset — admin-triggered broker reset (D-11). Audited; the reset link/token is never returned in the body | 200, 401, 403, 404 | see Table 3.2 |
| POST | /api/v1/users/{user}/link-student-record | POST /api/v1/users/{user}/link-student-record — provision the students row for an approved member that lacks one (D-17, finding A-7) | 200, 401, 403, 404, 409, 422 | see Table 3.2 |


## Appendix C. Backend Test Cases

| ID | Test class | Test case | Result |
|---|---|---|---|
| TC-001 | AnalyticsAndAiSummaryTest | only administrators get analytics and summaries | Pass |
| TC-002 | AnalyticsAndAiSummaryTest | analytics compares houses and counts from source records | Pass |
| TC-003 | AnalyticsAndAiSummaryTest | the window is bounded | Pass |
| TC-004 | AnalyticsAndAiSummaryTest | a summary is written by the model and logged | Pass |
| TC-005 | AnalyticsAndAiSummaryTest | when the model fails the findings still come from the data | Pass |
| TC-006 | AnalyticsAndAiSummaryTest | the switch turns the model off without calling it | Pass |
| TC-007 | AnalyticsAndAiSummaryTest | the kind must be known | Pass |
| TC-008 | AnnouncementTest | guests cannot see the feed | Pass |
| TC-009 | AnnouncementTest | drafts are only visible to admins and their author | Pass |
| TC-010 | AnnouncementTest | students only see general and their own house announcements | Pass |
| TC-011 | AnnouncementTest | archived and expired items leave the active feed | Pass |
| TC-012 | AnnouncementTest | admin creates a draft and it is audited | Pass |
| TC-013 | AnnouncementTest | officers can only create for their own house | Pass |
| TC-014 | AnnouncementTest | students and faculty cannot create | Pass |
| TC-015 | AnnouncementTest | publishing stamps the feed and fans out notifications | Pass |
| TC-016 | AnnouncementTest | publishing twice conflicts | Pass |
| TC-017 | AnnouncementTest | archiving expires without deleting and drafts cannot be archived | Pass |
| TC-018 | AnnouncementTest | editing respects authorship and house scope | Pass |
| TC-019 | AnnouncementTest | admin can change a house announcement to general | Pass |
| TC-020 | AnnouncementTest | pinned items sort first in the feed | Pass |
| TC-021 | ApiDocsTest | docs page is public at api docs | Pass |
| TC-022 | ApiDocsTest | openapi document lists the v1 endpoints | Pass |
| TC-023 | AttendanceManualTest | officer of a participating house records manually with audit | Pass |
| TC-024 | AttendanceManualTest | manual record requires a reason | Pass |
| TC-025 | AttendanceManualTest | students and faculty cannot record manually | Pass |
| TC-026 | AttendanceManualTest | officer cannot record for another house | Pass |
| TC-027 | AttendanceManualTest | officer of a non participating house is denied | Pass |
| TC-028 | AttendanceManualTest | duplicate attendance is rejected | Pass |
| TC-029 | AttendanceManualTest | unassigned or foreign house student cannot be recorded | Pass |
| TC-030 | AttendanceManualTest | listing is role scoped | Pass |
| TC-031 | AttendanceManualTest | corrections are admin or own house officer and are audited | Pass |
| TC-032 | AttendanceReportTest | access is role scoped | Pass |
| TC-033 | AttendanceReportTest | rates use membership at the event instant | Pass |
| TC-034 | AttendanceReportTest | records outside the window are excluded | Pass |
| TC-035 | AttendanceReportTest | inverted and overlong windows are rejected | Pass |
| TC-036 | AttendanceReportTest | officers only report their own house | Pass |
| TC-037 | AttendanceReportTest | method and event filters narrow the report | Pass |
| TC-038 | AuditLogAccessTest | access is admin only | Pass |
| TC-039 | AuditLogAccessTest | admin lists and filters the trail | Pass |
| TC-040 | AuditLogAccessTest | single entry carries the actor and both snapshots | Pass |
| TC-041 | AuditLogAccessTest | newest first order and actor filter | Pass |
| TC-042 | CheckSupabaseConnectionTest | it fails gracefully when no credentials are supplied | Pass |
| TC-043 | CheckSupabaseConnectionTest | it never prints the password when a connection fails | Pass |
| TC-044 | CheckSupabaseConnectionTest | it verifies read and write cycles without persisting data | Pass |
| TC-045 | DeleteWithHistoryTest | an event with check in attempts cannot be deleted | Pass |
| TC-046 | DeleteWithHistoryTest | an event with point awards cannot be deleted | Pass |
| TC-047 | DeleteWithHistoryTest | an unused event can still be deleted | Pass |
| TC-048 | DeleteWithHistoryTest | a house with an officer cannot be deleted | Pass |
| TC-049 | DeleteWithHistoryTest | a house that took part in an event cannot be deleted | Pass |
| TC-050 | DeleteWithHistoryTest | a house with an announcement cannot be deleted | Pass |
| TC-051 | DeleteWithHistoryTest | an unused house can still be deleted | Pass |
| TC-052 | DesktopAuthTest | admin can login and receive a scoped token and safe user | Pass |
| TC-053 | DesktopAuthTest | wrong password and nonexistent email are unauthorized | Pass |
| TC-054 | DesktopAuthTest | inactive admin cannot issue a desktop token | Pass |
| TC-055 | DesktopAuthTest | only active admins receive desktop permissions | Pass |
| TC-056 | DesktopAuthTest | non admin roles are rejected | Pass |
| TC-057 | DesktopAuthTest | missing credentials return validation errors | Pass |
| TC-058 | DesktopAuthTest | current user requires a valid desktop token | Pass |
| TC-059 | DesktopAuthTest | admin can restore current user and logout only current token | Pass |
| TC-060 | DesktopAuthTest | desktop token routes reject session authentication | Pass |
| TC-061 | DesktopAuthTest | existing session login remains unchanged | Pass |
| TC-062 | DesktopAuthTest | desktop login is rate limited | Pass |
| TC-063 | DesktopAuthTest | desktop student routes require authentication and permission | Pass |
| TC-064 | DesktopAuthTest | desktop module routes require the matching permission ability | Pass |
| TC-065 | DesktopAuthTest | existing session authentication keeps policy behavior | Pass |
| TC-066 | DesktopAuthTest | non desktop tokens keep existing policy access but not admin writes | Pass |
| TC-067 | EventManagementTest | guest cannot see events | Pass |
| TC-068 | EventManagementTest | events are listed lastart first across pages | Pass |
| TC-069 | EventManagementTest | all roles see published events but not others drafts | Pass |
| TC-070 | EventManagementTest | admin creates event and it is audited without secrets | Pass |
| TC-071 | EventManagementTest | geofence must be all or nothing | Pass |
| TC-072 | EventManagementTest | event times are validated | Pass |
| TC-073 | EventManagementTest | non officers and officers from other houses cannot create | Pass |
| TC-074 | EventManagementTest | status lifecycle allows only legal transitions | Pass |
| TC-075 | EventManagementTest | qr token endpoint serves display value to staff only | Pass |
| TC-076 | EventManagementTest | event with attendance history cannot be deleted | Pass |
| TC-077 | ExampleTest | that true is true | Pass |
| TC-078 | ExampleTest | the application returns a successful response | Pass |
| TC-079 | HardeningTest | an array in a query parameter is invalid input with data set #0 | Pass |
| TC-080 | HardeningTest | an array in a query parameter is invalid input with data set #1 | Pass |
| TC-081 | HardeningTest | an array in a query parameter is invalid input with data set #2 | Pass |
| TC-082 | HardeningTest | an array in a query parameter is invalid input with data set #3 | Pass |
| TC-083 | HardeningTest | web logout with an app token revokes that token | Pass |
| TC-084 | HardeningTest | removing an administrator locks the admin rows inside the transaction with data set "demote" | Pass |
| TC-085 | HardeningTest | removing an administrator locks the admin rows inside the transaction with data set "suspend" | Pass |
| TC-086 | HardeningTest | removing an administrator locks the admin rows inside the transaction with data set "reject" | Pass |
| TC-087 | HardeningTest | desktop sign in discards that accounts expired tokens | Pass |
| TC-088 | HardeningTest | expired tokens are pruned on a schedule | Pass |
| TC-089 | HealthEndpointTest | health returns two hundred with data envelope | Pass |
| TC-090 | HealthEndpointTest | health reports database connection | Pass |
| TC-091 | HealthEndpointTest | public health path returns status version and database | Pass |
| TC-092 | HealthEndpointTest | unknown api route returns json error envelope | Pass |
| TC-093 | HouseAssignmentTest | admin can make a first assignment and it is audited | Pass |
| TC-094 | HouseAssignmentTest | transfer closes previous row opens new and audits | Pass |
| TC-095 | HouseAssignmentTest | transfer to the same house is a conflict | Pass |
| TC-096 | HouseAssignmentTest | invalid target leaves current assignment untouched | Pass |
| TC-097 | HouseAssignmentTest | non admins cannot assign or transfer | Pass |
| TC-098 | HouseAssignmentTest | history endpoint returns all assignments newest first | Pass |
| TC-099 | HouseManagementTest | guest is unauthenticated | Pass |
| TC-100 | HouseManagementTest | any authenticated user can read the roster | Pass |
| TC-101 | HouseManagementTest | non admins cannot create a house | Pass |
| TC-102 | HouseManagementTest | admin can create a house with a valid color | Pass |
| TC-103 | HouseManagementTest | invalid color hex is rejected | Pass |
| TC-104 | HouseManagementTest | duplicate house name is rejected | Pass |
| TC-105 | HouseManagementTest | a house with history cannot be deleted | Pass |
| TC-106 | HouseManagementTest | an unused house can be deleted | Pass |
| TC-107 | IntegrationRegressionTest | a created student is returned with its database defaults | Pass |
| TC-108 | IntegrationRegressionTest | an announcement can be archived in the second it was published | Pass |
| TC-109 | IntegrationRegressionTest | a check in that loses the duplicate race gets a conflict | Pass |
| TC-110 | IntegrationRegressionTest | any other unique constraint race is a conflict not a server error | Pass |
| TC-111 | IntegrationRegressionTest | suspending an account revokes its app tokens for good | Pass |
| TC-112 | IntegrationRegressionTest | resetting a password revokes existing tokens and sessions | Pass |
| TC-113 | IntegrationRegressionTest | values the database cannot parse are rejected as invalid input with data set #0 | Pass |
| TC-114 | IntegrationRegressionTest | values the database cannot parse are rejected as invalid input with data set #1 | Pass |
| TC-115 | IntegrationRegressionTest | values the database cannot parse are rejected as invalid input with data set #2 | Pass |
| TC-116 | IntegrationRegressionTest | an out of range number is rejected as invalid input | Pass |
| TC-117 | IntegrationRegressionTest | cors preflight allows the csrf header the web app sends | Pass |
| TC-118 | LoginTest | valid credentials return user and start session | Pass |
| TC-119 | LoginTest | student cannot sign in on web | Pass |
| TC-120 | LoginTest | email is matched case insensitively | Pass |
| TC-121 | LoginTest | wrong password returns 401 | Pass |
| TC-122 | LoginTest | unknown email returns 401 | Pass |
| TC-123 | LoginTest | deactivated account returns 401 | Pass |
| TC-124 | LoginTest | invalid input returns 400 | Pass |
| TC-125 | LoginTest | login is rate limited | Pass |
| TC-126 | MalformedInputTest | a list sent as email is a validation error with data set "web sign-in" | Pass |
| TC-127 | MalformedInputTest | a list sent as email is a validation error with data set "mobile sign-in" | Pass |
| TC-128 | MalformedInputTest | a list sent as email is a validation error with data set "desktop sign-in" | Pass |
| TC-129 | MalformedInputTest | a list sent as email is a validation error with data set "registration" | Pass |
| TC-130 | MalformedInputTest | a list sent as email is a validation error with data set "forgot password" | Pass |
| TC-131 | MalformedInputTest | a list sent as email is a validation error with data set "reset password" | Pass |
| TC-132 | MalformedInputTest | creating a user with a list as email is a validation error | Pass |
| TC-133 | MalformedInputTest | editing a published announcement with a list as expiry is a validation error | Pass |
| TC-134 | MalformedInputTest | a bad report date is a validation error with data set "bad start" | Pass |
| TC-135 | MalformedInputTest | a bad report date is a validation error with data set "bad end" | Pass |
| TC-136 | MembershipReportTest | access is role scoped | Pass |
| TC-137 | MembershipReportTest | admin sees house and course summaries | Pass |
| TC-138 | MembershipReportTest | course and year filters narrow every section | Pass |
| TC-139 | MembershipReportTest | officers are scoped to their own house | Pass |
| TC-140 | MembershipReportTest | students without an active assignment are not listed | Pass |
| TC-141 | MembershipReportTest | unknown house is a validation error | Pass |
| TC-142 | MobileWritesTest | an officer runs an event for their house from the phone | Pass |
| TC-143 | MobileWritesTest | an officer cannot create an event for another house or delete one | Pass |
| TC-144 | MobileWritesTest | an officer records and corrects attendance for their own house | Pass |
| TC-145 | MobileWritesTest | an officer awards and voids points for their own house only | Pass |
| TC-146 | MobileWritesTest | an officer posts publishes and archives an announcement for their house | Pass |
| TC-147 | MobileWritesTest | an officer still cannot do administrator work from the phone | Pass |
| TC-148 | MobileWritesTest | an officer reads their house roster and reports on the phone | Pass |
| TC-149 | MobileWritesTest | a student keeps check in the inbox and nothing else from the phone | Pass |
| TC-150 | MobileWritesTest | an officer cannot check in like a student | Pass |
| TC-151 | MyAttendanceTest | a student sees only their own attendance newest first with the event | Pass |
| TC-152 | MyAttendanceTest | it is paged like the other lists | Pass |
| TC-153 | MyAttendanceTest | only students have attendance to list | Pass |
| TC-154 | MyAttendanceTest | a student without a record gets an empty list | Pass |
| TC-155 | MyAttendanceTest | it needs a signed in user | Pass |
| TC-156 | NotificationTest | guests cannot open the inbox | Pass |
| TC-157 | NotificationTest | the inbox only ever contains own rows | Pass |
| TC-158 | NotificationTest | marking read is idempotent and unread filter works | Pass |
| TC-159 | NotificationTest | notifications cannot be marked unread | Pass |
| TC-160 | NotificationTest | mark all read sweeps the callers inbox only | Pass |
| TC-161 | NotificationTest | scheduling an event notifies the invited houses | Pass |
| TC-162 | NotificationTest | awarding points notifies the house audience | Pass |
| TC-163 | NotificationTest | reminder command is idempotent per event | Pass |
| TC-164 | NotificationTest | reminders skip distant events | Pass |
| TC-165 | NotificationTest | the type filter narrows the inbox | Pass |
| TC-166 | PasswordResetTest | unknown email gets the same generic answer | Pass |
| TC-167 | PasswordResetTest | known email receives a reset link | Pass |
| TC-168 | PasswordResetTest | valid token resets the password | Pass |
| TC-169 | PasswordResetTest | invalid token is rejected | Pass |
| TC-170 | PointAwardTest | admin awards points and audit commits with the row | Pass |
| TC-171 | PointAwardTest | officer awards own house but not other houses | Pass |
| TC-172 | PointAwardTest | faculty and students cannot award | Pass |
| TC-173 | PointAwardTest | award requires a source event or rule | Pass |
| TC-174 | PointAwardTest | award rejects inactive rule | Pass |
| TC-175 | PointAwardTest | award house must participate in referenced event | Pass |
| TC-176 | PointAwardTest | zero points and missing remarks are rejected | Pass |
| TC-177 | PointAwardTest | negative awards record penalties | Pass |
| TC-178 | PointAwardTest | void needs reason scopes by house and is audited | Pass |
| TC-179 | PointAwardTest | an officer cannot void an award someone else made | Pass |
| TC-180 | PointAwardTest | an officer cannot void their old award after moving house | Pass |
| TC-181 | PointAwardTest | index filters and pagination cover the ledger | Pass |
| TC-182 | PointAwardTest | students can read the ledger | Pass |
| TC-183 | PointRuleTest | all roles can list rules | Pass |
| TC-184 | PointRuleTest | unauthenticated requests are rejected | Pass |
| TC-185 | PointRuleTest | non admins cannot create rules | Pass |
| TC-186 | PointRuleTest | admin creates rule and audit commits with it | Pass |
| TC-187 | PointRuleTest | zero points and duplicate names are rejected | Pass |
| TC-188 | PointRuleTest | admin updates and deactivates rule with audit | Pass |
| TC-189 | PointRuleTest | officer cannot update rules | Pass |
| TC-190 | ProductionErrorResponsesTest | unauthenticated requests get 401 with debug off | Pass |
| TC-191 | ProductionErrorResponsesTest | invalid input gets 400 with field errors with debug off | Pass |
| TC-192 | ProfileTest | a person changes their own name and it is audited | Pass |
| TC-193 | ProfileTest | the name cannot be empty or a list and the email cannot be changed here | Pass |
| TC-194 | ProfileTest | the profile needs a signed in user | Pass |
| TC-195 | ProfileTest | a password change needs the current password | Pass |
| TC-196 | ProfileTest | a weak or unconfirmed new password is refused | Pass |
| TC-197 | ProfileTest | changing the password keeps this device and signs out the others | Pass |
| TC-198 | ProfileTest | changing the password ends other web sessions | Pass |
| TC-199 | ProfileTest | password changes are rate limited | Pass |
| TC-200 | ProfileTest | the profile works for mobile and desktop tokens too | Pass |
| TC-201 | PublicInfoTest | guest can read public houses | Pass |
| TC-202 | PublicInfoTest | guest can read public rankings | Pass |
| TC-203 | PublicInfoTest | public endpoints do not leak authenticated resources | Pass |
| TC-204 | QrCheckInTest | valid check in commits attendance attempt and audit together | Pass |
| TC-205 | QrCheckInTest | expired token is rejected and traced | Pass |
| TC-206 | QrCheckInTest | malformed token fails validation | Pass |
| TC-207 | QrCheckInTest | unknown token is rejected as invalid and traced | Pass |
| TC-208 | QrCheckInTest | reused window token is rejected as duplicate | Pass |
| TC-209 | QrCheckInTest | location is ignored so far away check in is accepted | Pass |
| TC-210 | QrCheckInTest | house not participating is rejected | Pass |
| TC-211 | QrCheckInTest | student without active house is rejected | Pass |
| TC-212 | QrCheckInTest | closed check in window is rejected | Pass |
| TC-213 | QrCheckInTest | non student roles cannot verify | Pass |
| TC-214 | RankingTest | totals derive only from valid awards | Pass |
| TC-215 | RankingTest | tied houses share a rank and next rank skips | Pass |
| TC-216 | RankingTest | voiding an award moves the house down | Pass |
| TC-217 | RankingTest | all roles can view rankings | Pass |
| TC-218 | RankingTest | unauthenticated rankings request is rejected | Pass |
| TC-219 | RankingTest | house points endpoint shows history and standing | Pass |
| TC-220 | RegistrationTest | guest can register a pending student account | Pass |
| TC-221 | RegistrationTest | registration ignores client supplied privileges | Pass |
| TC-222 | RegistrationTest | duplicate email is rejected case insensitively | Pass |
| TC-223 | RegistrationTest | weak or unconfirmed password is rejected | Pass |
| TC-224 | RegistrationTest | pending account cannot sign in | Pass |
| TC-225 | RegistrationTest | admin can activate a pending account | Pass |
| TC-226 | RestConventionsTest | lists report page limit total and total pages | Pass |
| TC-227 | RestConventionsTest | lists can be sorted in both directions | Pass |
| TC-228 | RestConventionsTest | sorting by an unlisted column is refused | Pass |
| TC-229 | RestConventionsTest | q searches like search | Pass |
| TC-230 | RestConventionsTest | validation errors also use the required error shape | Pass |
| TC-231 | RestConventionsTest | other errors use the required error shape | Pass |
| TC-232 | RestConventionsTest | creating a resource returns its location | Pass |
| TC-233 | RestConventionsTest | each request is logged without secrets | Pass |
| TC-234 | SchemaIntegrityTest | student number is unique | Pass |
| TC-235 | SchemaIntegrityTest | only one active house assignment per student | Pass |
| TC-236 | SchemaIntegrityTest | attendance is unique per student per event | Pass |
| TC-237 | SchemaIntegrityTest | manual attendance requires recorder and reason | Pass |
| TC-238 | SchemaIntegrityTest | qr attendance requires distance | Pass |
| TC-239 | SchemaIntegrityTest | point award void requires complete void data | Pass |
| TC-240 | SchemaIntegrityTest | point award needs a source | Pass |
| TC-241 | SchemaIntegrityTest | audit logs is append only | Pass |
| TC-242 | SchemaIntegrityTest | house color must be hex | Pass |
| TC-243 | SchemaIntegrityTest | house officer must have a house | Pass |
| TC-244 | SchemaIntegrityTest | email must be well formed | Pass |
| TC-245 | SchemaIntegrityTest | event time order is enforced | Pass |
| TC-246 | SchemaIntegrityTest | event geofence is all or nothing | Pass |
| TC-247 | SchemaIntegrityTest | account status and is active must agree | Pass |
| TC-248 | SchemaIntegrityTest | model keeps is active and account status in sync | Pass |
| TC-249 | SchemaIntegrityTest | house rankings view ignores voided awards | Pass |
| TC-250 | SessionRevocationTest | deactivated account session is rejected by the middleware | Pass |
| TC-251 | SessionRevocationTest | active account still passes the middleware | Pass |
| TC-252 | SessionRevocationTest | deactivating a user through the api deletes their session rows | Pass |
| TC-253 | SessionRevocationTest | rejecting an account deletes their session rows | Pass |
| TC-254 | SessionTest | me returns the authenticated user | Pass |
| TC-255 | SessionTest | me requires authentication | Pass |
| TC-256 | SessionTest | unauthenticated requests without an accept header get json | Pass |
| TC-257 | SessionTest | logout returns no content for authenticated user | Pass |
| TC-258 | SessionTest | logout requires authentication | Pass |
| TC-259 | ShortCodeCheckInTest | qr token endpoint includes a six digit short code | Pass |
| TC-260 | ShortCodeCheckInTest | student checks in with the short code | Pass |
| TC-261 | ShortCodeCheckInTest | previous window short code is still accepted | Pass |
| TC-262 | ShortCodeCheckInTest | old short code is rejected as expired | Pass |
| TC-263 | ShortCodeCheckInTest | wrong short code is rejected as invalid and traced | Pass |
| TC-264 | ShortCodeCheckInTest | second check in with the short code is a duplicate | Pass |
| TC-265 | ShortCodeCheckInTest | values shorter than six characters fail validation | Pass |
| TC-266 | StatusCodeTest | invalid input is 400 with field errors | Pass |
| TC-267 | StatusCodeTest | invalid input is also 400 with debug off | Pass |
| TC-268 | StatusCodeTest | a duplicate email is 409 | Pass |
| TC-269 | StatusCodeTest | a duplicate unique name is 409 | Pass |
| TC-270 | StatusCodeTest | a duplicate beside other mistakes is still invalid input | Pass |
| TC-271 | StatusCodeTest | a broken business rule is 422 | Pass |
| TC-272 | StatusCodeTest | bad query parameters are 400 | Pass |
| TC-273 | StudentAccessTest | guest is unauthenticated | Pass |
| TC-274 | StudentAccessTest | admin faculty and officer can list students | Pass |
| TC-275 | StudentAccessTest | student role cannot list students | Pass |
| TC-276 | StudentAccessTest | officer sees only students in their own house | Pass |
| TC-277 | StudentAccessTest | only admin can create a student | Pass |
| TC-278 | StudentAccessTest | only admin can deactivate a student | Pass |
| TC-279 | StudentCrudTest | admin can create a student and it is audited | Pass |
| TC-280 | StudentCrudTest | year level is validated against schema bounds | Pass |
| TC-281 | StudentCrudTest | duplicate student number is rejected | Pass |
| TC-282 | StudentCrudTest | deleting deactivates without removing the row | Pass |
| TC-283 | StudentCrudTest | reactivation clears the deactivated timestamp | Pass |
| TC-284 | StudentCrudTest | update persists field changes and writes audit | Pass |
| TC-285 | TokenLoginTest | valid credentials return a bearer token | Pass |
| TC-286 | TokenLoginTest | token authenticates protected routes | Pass |
| TC-287 | TokenLoginTest | wrong password returns 401 and no token | Pass |
| TC-288 | TokenLoginTest | deactivated account cannot get a token | Pass |
| TC-289 | TokenLoginTest | token stops working when the account is deactivated | Pass |
| TC-290 | TokenLoginTest | signing in again on the same device replaces the token | Pass |
| TC-291 | TokenLoginTest | token expires after fourteen days | Pass |
| TC-292 | TokenLoginTest | deleting the token signs the device out | Pass |
| TC-293 | TokenLoginTest | me includes the student profile | Pass |
| TC-294 | TokenLoginTest | admin cannot get a mobile token | Pass |
| TC-295 | TokenLoginTest | faculty cannot get a mobile token | Pass |
| TC-296 | TokenLoginTest | role is not revealed without valid credentials | Pass |
| TC-297 | TokenLoginTest | house officer can get a mobile token | Pass |
| TC-298 | TokenLoginTest | an admin token issued before the rule is refused and deleted | Pass |
| TC-299 | TokenLoginTest | token stops working when the role changes to admin | Pass |
| TC-300 | TokenLoginTest | admin web session login is not affected | Pass |
| TC-301 | TokenLoginTest | officer gets the qr token and six digit code for their house event | Pass |
| TC-302 | TokenLoginTest | officer cannot get the qr for another houses event | Pass |
| TC-303 | TokenLoginTest | student cannot get the qr token | Pass |
| TC-304 | TokenLoginTest | the same officer reaches validation on the web and on mobile | Pass |
| TC-305 | TokenLoginTest | an officer on mobile cannot delete events or do student or admin actions | Pass |
| TC-306 | TokenLoginTest | an officer on mobile can still view and show the qr and sign out | Pass |
| TC-307 | TokenLoginTest | a student on mobile cannot change anything except check in notifications and profile | Pass |
| TC-308 | TokenLoginTest | a mobile token has only the mobile ability so it cannot pass the desktop check | Pass |
| TC-309 | TokenLoginTest | a desktop token is not subject to the mobile rules | Pass |
| TC-310 | TokenLoginTest | a mobile token can read everything the app screens need | Pass |
| TC-311 | UserAccountLifecycleTest | admin can suspend an active account and it loses access | Pass |
| TC-312 | UserAccountLifecycleTest | suspend requires a reason | Pass |
| TC-313 | UserAccountLifecycleTest | non admins cannot suspend accounts | Pass |
| TC-314 | UserAccountLifecycleTest | an admin cannot suspend their own account | Pass |
| TC-315 | UserAccountLifecycleTest | the database state the last admin guard reads | Pass |
| TC-316 | UserAccountLifecycleTest | suspending a fellow admin with a backup left is allowed | Pass |
| TC-317 | UserAccountLifecycleTest | reactivating a suspended account restores access and clears the reason | Pass |
| TC-318 | UserAccountLifecycleTest | reactivating a deactivated account is allowed | Pass |
| TC-319 | UserAccountLifecycleTest | reactivating an already active account conflicts | Pass |
| TC-320 | UserAccountLifecycleTest | non admins cannot reactivate accounts | Pass |
| TC-321 | UserAccountLifecycleTest | approving an already active account conflicts | Pass |
| TC-322 | UserAccountLifecycleTest | rejecting an already deactivated account conflicts | Pass |
| TC-323 | UserAccountLifecycleTest | accounts cannot be deleted at the database level | Pass |
| TC-324 | UserAccountLifecycleTest | deleting through the model is also refused | Pass |
| TC-325 | UserAccountLifecycleTest | a suspended account keeps its status through a noop flag write | Pass |
| TC-326 | UsersAccessTest | admin can list users | Pass |
| TC-327 | UsersAccessTest | non admin roles are forbidden | Pass |
| TC-328 | UsersAccessTest | guest is unauthenticated | Pass |
| TC-329 | UsersAccessTest | listing is paginated and capped | Pass |
| TC-330 | UsersAccessTest | house officer cannot read another account | Pass |
| TC-331 | UsersAccessTest | faculty and student cannot read another account | Pass |
| TC-332 | UsersAccessTest | a user can read their own account | Pass |
| TC-333 | UsersManagementTest | admin can activate a deactivated account | Pass |
| TC-334 | UsersManagementTest | non admin roles cannot change accounts | Pass |
| TC-335 | UsersManagementTest | house officer requires a house | Pass |
| TC-336 | UsersManagementTest | promoting to officer stores the house | Pass |
| TC-337 | UsersManagementTest | demoting an officer clears the house | Pass |
| TC-338 | UsersManagementTest | admin cannot change their own role or deactivate themselves | Pass |
| TC-339 | UsersManagementTest | user directory supports search and filters | Pass |
| TC-340 | UsersManagementTest | guest cannot read account details | Pass |
| TC-341 | UsersManagementTest | admin creates an account without a password and it starts pending | Pass |
| TC-342 | UsersManagementTest | creating an officer without a house fails | Pass |
| TC-343 | UsersManagementTest | admin approves a pending registration | Pass |
| TC-344 | UsersManagementTest | rejecting requires a reason and never deletes | Pass |
| TC-345 | UsersManagementTest | admin can trigger password reset without leaking a token | Pass |
| TC-346 | UsersManagementTest | linking a student record provisions the member | Pass |
| TC-347 | UsersManagementTest | linking a student record twice is rejected | Pass |
| TC-348 | UsersManagementTest | demoting a second admin leaves the actor active | Pass |
| TC-349 | UsersManagementTest | account status filter powers the pending queue | Pass |


## Appendix D. UAT Instrument and Anonymized Results

The instrument is in `docs/evaluation/UAT_Kit.md`. [TEAM: insert the anonymized results.]

## Appendix E. Consent Form Template

**Study:** User acceptance testing of CISC House Hub. Taking part is voluntary and you may stop at any time. Answers are stored under a code. Your name stays on this form only. Check-in stores your distance from the venue and location accuracy, not coordinates. Data are handled under Republic Act No. 10173 and signed forms are deleted on the date written below.

Name: ________________  Signature: ________________  Date: ________  Deletion date: ________

## Appendix F. Gantt Chart and Work Log

The chart shows when each part of the repository was worked on, taken from Git history from 25 October 2026 to 02 December 2026. Each tick is a day with commits in that area. The first commit added files to every area, so the first tick is the same for all. The chart records activity, not planned dates. [TEAM: add the planned Gantt chart from your proposal if one is required.] The commit history of each member is in `docs/contributions/`.

![Work log by area, from Git history](../diagrams/work-log.png){width=5.6in}


| Area | First day | Last day | Days with commits |
|---|---|---|---|
| Backend API | 2026-10-25 | 2026-12-02 | 14 |
| Deployment and CI | 2026-10-25 | 2026-12-02 | 4 |
| Desktop app | 2026-10-25 | 2026-12-02 | 8 |
| Documents | 2026-10-25 | 2026-12-02 | 10 |
| Mobile app | 2026-10-25 | 2026-12-02 | 7 |
| Web app | 2026-10-25 | 2026-12-02 | 6 |


## Appendix G. Repository, Release and Live URL

Repository: https://github.com/Cervantes-AC/CISC-HOUSE-HUB. Live system: https://cervantes-ac.tailea7e18.ts.net. [TEAM: add the v1.0 release link after publishing it.]

## Appendix H. Team Members' Profiles

| Name | Program | Role and task |
|---|---|---|
| Aaron Clyde C. Cervantes | BS Information Technology, Software Development | Leader, Project Manager |
| Gabriel Francis Araneta | BS Information Technology, Software Development | Member, Documentation Lead |
| John Rio Pinatacan | BS Information Technology, Software Development | Member, Frontend Developer |

