# CISC House Hub — Release Notes

> Behavior changes that an operator or QA tester must know before upgrading. Feature
> additions are listed after the breaking section; full technical detail lives in
> [`audit/rbac-decision-register.md`](./audit/rbac-decision-register.md).

---

## RBAC and User Management completion — 2026-10-25

### ⚠️ Behavior changes (reduce or alter access)

**1. Account reads are admin-or-self (D-12)**

`UserPolicy::view` previously let **any house officer** fetch **any** single account by id
(`GET /api/v1/users/{id}`), including officers of other houses and student accounts. It now
allows only administrators and the account owner.

| Who | Before | After |
|---|---|---|
| `admin` | read any account | unchanged |
| `house_officer` | read **any** account by id | reads only their own account (`403` otherwise) |
| `faculty`, `student` | `403` (already) | unchanged |

The directory (`GET /users`) and every mutation remain admin-only, so officers lose no
function they had through the UI — only the direct request that returned foreign accounts.

**2. Attendance recording is house-scoped (D-15)**

`AttendancePolicy::record` ignored the event and returned `true` for every officer. It now
requires the officer's house to be a participant in the event (`event_houses`), matching
`EventPolicy::displayQr`.

| Who | Before | After |
|---|---|---|
| Officer of a participating house | allowed | unchanged |
| Officer of a **non-participating** house | allowed | `403` |
| `admin` | allowed | unchanged |

Existing attendance rows are untouched; only new manual records and corrections are affected.

**3. Deactivation terminates the session immediately (D-06)**

`EnsureAccountIsActive` now runs on the authenticated `api` group and the status-change
transaction deletes the account's `sessions` rows. A deactivated (or suspended) account's next
request answers **`401 Unauthenticated`** instead of continuing with a live session. Clients
should treat that `401` as "signed out" and return to the login screen — it is the intended
result, not an error to retry. Previously a deactivated user kept full API access until they
logged out on their own.

### ✨ Added

- **Account lifecycle**: `pending` → `active` → `deactivated` is now explicit in
  `users.account_status` (backfilled from `is_active`, dual-written, CHECK-constrained).
  `is_active` stays authoritative for login.
- **Admin endpoints**: create account, approve, reject (reason required), send password reset
  (the link/token is never returned), and link a student record to an account. All are
  rate-limited (`user-admin`, 30/min per actor) and audited.
- **Last-active-admin guard**: any role change or deactivation that would leave zero active
  administrators answers `409`.
- **Screens**: User Accounts (admin-only directory, filters, approval queue), Points (ledger +
  rules), Events (create/edit, lifecycle actions, venue QR), Attendance (record/correct),
  Students (assign house, transfer, history), Announcements (create/edit/publish/archive), and
  real dashboard aggregates (membership, attendance, pending approvals, announcements).
- **Reports**: membership report gains house/course/year-level filters and a course × year-level
  breakdown; the attendance report exposes per-event, per-house attendance rates.
  

### 🔧 Notes for testers

- Rejected registrations are **deactivated**, never deleted — RESTRICT foreign keys make
  deletion impossible without data loss.
- `suspended` and `invited` exist in the enum but have no UI; they are reserved for a later
  approved change.
- House officers still cannot create accounts, assign students, or publish outside their house.

### Additions
- 6-digit typed check-in code (`short_code`) for students whose camera cannot scan. The
  `token` field of `POST /attendance/verify` now accepts it (minimum length 6); QR tokens work as before.
