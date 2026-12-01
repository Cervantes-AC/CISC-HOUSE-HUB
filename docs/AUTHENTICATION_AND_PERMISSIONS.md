# Authentication and Permissions

## Sign-in by client

| | Web | Mobile | Desktop |
|---|---|---|---|
| Endpoint | `POST /auth/login` | `POST /auth/token` | `POST /desktop/auth/login` |
| Credential | Session cookie and CSRF token | Bearer token, ability `mobile` | Bearer token, ability `desktop-admin` plus permission abilities |
| Expiry | Session lifetime setting | 14 days | 30 days |
| Allowed roles | All | `student`, `house_officer` | `admin` |
| Tokens per device | n/a | One per device name | A new one at every sign-in; expired ones are removed |

Passwords are hashed. Sign-in, registration, password reset, check-in and user administration are rate limited (`AppServiceProvider`). Unknown email, wrong password and inactive account give the same 401. Forgot-password answers the same way whether or not the account exists.

## Account lifecycle

Self-registration creates an inactive `student` with status `pending`. An administrator approves, rejects, suspends or reactivates. Accounts are never deleted. The last active administrator cannot be demoted, suspended or rejected through the user endpoints; the check locks the admin rows.

A packaged desktop app uses `https` unless the API is on the same computer.

**Revocation:** suspending, rejecting or deactivating an account, and completing a password reset, delete all of its API tokens and database sessions (`User::revokeAccess`). Session deletion depends on `SESSION_DRIVER=database`. Reactivation does not bring old tokens back. The `active` middleware also refuses inactive accounts.

## Authorization layers

1. `auth:sanctum` and `active`.
2. `mobile.access`: a non-desktop Bearer token is treated as mobile. Only students and officers may use it, and writes are limited by role: everyone may sign out, mark notifications read, edit their own profile and change their password; students may check in; house officers may also manage events, attendance, point awards and announcements, and the policies still limit them to their own house.
3. `desktop.permission:<name>`: for desktop tokens only, requires an active admin and the named ability. The list is in `DesktopPermission.php`, and only `admin` gets any.
4. Policies and Form Requests: apply to every client.

Hidden buttons and client route guards are convenience only. The server decides.

## Main policy rules (from `app/Policies`)

| Area | Admin | House officer | Faculty | Student |
|---|---|---|---|---|
| Users | Manage | Own record read | Own record read | Own record read |
| Students | Read, write | Read own house | Read | Read own |
| Events | All | Create for own house; edit own | Read | Read non-draft |
| Show check-in code | All | Created by them, or own house participates | Same rule | No |
| QR check-in | No | No | No | Yes |
| Manual attendance | Yes | Events they created or their house joins; own-house students only | No | No |
| Point awards | Grant, void | Grant for own house; void only own awards there | No | No |
| Announcements | All | Own house, own announcements | Read | Read general and own house |
| Reports | All | Own house | Yes | No |
| Audit log | Yes | No | No | No |
