# CISC House Hub — Mobile App Documentation

**App:** `frontend/mobile` · **Last updated:** 2026-11-02 · **Status:** first round in progress

> Follows the structure of `web.md`. Anything not yet verified on a real phone is marked
> **unverified**. Update the status columns whenever a test is run (§11).

---

# 1. Purpose

The mobile app lets a student sign in on their phone, see their house, rank and points,
browse upcoming events, read notifications and announcements, and **check in to an event
by scanning its QR code**. Check-in is the reason the app exists: it needs the phone's
camera and GPS, which the web app cannot provide.

The server makes every attendance decision. The app only collects the scan and one GPS
reading, sends them, and explains the result in plain language.

# 2. Scope

| In scope (this round) | Not in this round |
|---|---|
| Sign in / sign out with a Bearer token | Officer screens (attendance list, manual record, show QR from a phone) |
| Home: house, rank, points, next event, standings | User administration, reports, audit logs (web only) |
| Upcoming events list | Push notifications and CSV/PDF export (out of scope unless the adviser approves) |
| QR check-in with GPS and manual-code fallback | Desktop app (optional) |
| Notifications inbox and announcements | Store release; APK/EAS build |

The scope decision is recorded in `docs/project docu/constraints.md` (§1 AC-2, §2 Auth, §9).

# 3. Technology

| Concern | Choice |
|---|---|
| Framework | Expo SDK 58 (React Native 0.88, React 19.3), TypeScript (strict) |
| Camera / QR | `expo-camera` (`CameraView`, QR barcodes only) |
| Location | `expo-location` (foreground permission, one reading) |
| Token storage | `expo-secure-store` |
| Safe areas | `react-native-safe-area-context` |
| Navigation | None. A tab state in `App.tsx` plus a full-screen scanner; no router dependency |
| HTTP | A small `fetch` wrapper (`src/api.ts`) |
| State | React context for auth; a `useLoad` hook for screen data |
| Dev runtime | Expo Go on a phone, backend on the local network |

Package versions are the ones `npx expo install` wrote. Do not edit them by hand.

# 4. Structure

```
frontend/mobile/
  App.tsx                    tab shell, scanner overlay, role gating
  app.json                   name, camera/location permission texts
  .env.example               EXPO_PUBLIC_API_URL
  src/
    config.ts                API address from .env
    api.ts                   fetch wrapper: Bearer token, errors, 401 handling
    auth.tsx                 AuthProvider: sign in, sign out, restore session
    storage.ts               secure token + per-install device name
    types.ts                 shapes returned by the API
    format.ts                UTC -> Asia/Manila date/time text
    events.ts                upcoming events for a house
    useLoad.ts               loading / error / retry / pull-to-refresh
    qr.ts                    parse "chub:v1:<eventId>:<token>"
    location.ts              one GPS reading with timeout
    errors.ts                LocationError
    checkin.ts               submit check-in, explain every failure
    theme.ts
    components/ui.tsx        Loading, ErrorState, EmptyState, Card, Badge
    screens/                 SignIn, Home, Events, Inbox, CheckIn
```

# 5. Screens by role

| Screen | Student | Officer / Admin / Faculty |
|---|---|---|
| Sign in | Yes | Yes |
| Home | House card (color), rank, points, next event, standings | Standings and next event; house card only if the account has a house |
| Events | Upcoming events for their house | Officer: their house. Admin/faculty: all houses |
| Check in (tab + Home button) | Yes | Hidden (the server only allows students) |
| Inbox: Notifications / Announcements | Yes | Yes |

Every data screen has loading, empty, error (with retry) and pull-to-refresh states.

# 6. API endpoints used

All paths are under `/api/v1`. Every request sends `X-Client-Platform: mobile`.

| Endpoint | Used for | Notes |
|---|---|---|
| `POST /auth/token` | Sign in | Public, rate limited like login |
| `GET /auth/me` | Restore session; returns user + `student` (profile and current house) | |
| `DELETE /auth/token` | Sign out this device | Revokes only the calling token |
| `GET /rankings` | House rank and points, standings | |
| `GET /houses` | House color and motto | |
| `GET /events?house_id=&per_page=50` | Upcoming events | Filtered and sorted on the phone |
| `GET /events/{id}` | Event title/venue on the success screen | Best effort |
| `POST /attendance/verify` | QR check-in | Students only |
| `GET /notifications?per_page=50` | Notification inbox | |
| `PATCH /notifications/{id}` body `{"read": true}` | Mark one notification read | |
| `GET /announcements?per_page=50` | Announcements feed | Audience-filtered by the server |

# 7. Authentication

Laravel Sanctum **personal access tokens**.

1. The app calls `POST /auth/token` with `email`, `password` and `device_name`.
   `device_name` is `<os>-<random>` generated once per install, so each phone has its own token.
2. The server returns `{ token, token_type: "Bearer", expires_at, user }`. Tokens expire
   after **14 days**. Signing in again with the same device name replaces that device's token.
3. The token is stored with `expo-secure-store` and sent as `Authorization: Bearer ...`.
4. On launch the app restores the token and confirms it with `GET /auth/me`.
5. Any `401` from the server (expired token, deactivated account) clears the token and
   returns the user to the sign-in screen.
6. Sign out calls `DELETE /auth/token`, then forgets the token locally even if offline.

Protected routes use `auth:sanctum`, so the same routes accept the web session cookie or a
Bearer token. The existing `active` middleware rejects deactivated accounts.
Backend tests: `tests/Feature/Api/Auth/TokenLoginTest.php`.

# 8. QR check-in

## 8.1 Flow

1. Student taps **Check in** and allows the camera.
2. The camera reads a QR code. Only codes in our format are accepted; anything else shows
   "That is not a House Hub check-in code." and scanning continues.
3.  If the camera cannot be used, the student taps ‘Can’t scan? Enter the code’, picks the event (automatic when only one is open) and types the 6-digit code shown under the QR. It follows the same server rules.”

4. The app asks for location permission and takes **one** high-accuracy reading
   (20 s timeout). The reading is sent and not stored.
5. `POST /attendance/verify` with `event_id`, `token`, `latitude`, `longitude`,
   `gps_accuracy` (capped at 1000 m).
6. The server checks the token, the geofence, GPS accuracy, the check-in window, house
   participation and duplicates, and writes the attempt either way.
7. The app shows success (event, venue, distance) or the plain-language reason.

## 8.2 QR format (contract between web and mobile)

```
chub:v1:<eventId>:<token>
```

`<token>` is the rotating hex token from `GET /events/{id}/qr-token`, never the event
secret. The format is built in `frontend/web/src/lib/checkin-qr.ts` and parsed in
`frontend/mobile/src/qr.ts`. Change both together and bump the `v1`.

## 8.3 Outcomes shown to the student

| Server result | HTTP | Title shown | Retry? |
|---|---|---|---|
| `invalid_qr` | 422 | Code not recognised | Yes |
| `expired_qr` | 422 | Code expired | Yes |
| `outside_geofence` | 422 | Too far from the venue | Yes |
| `poor_gps_accuracy` | 422 | GPS not accurate enough | Yes |
| `house_not_allowed` | 422 | Your house is not taking part | No |
| `duplicate` | 409 | Already checked in (informational) | No |
| `event_not_open` | 422 | Check-in is not open | Yes |
| `no_house_assigned` | 422 | No house yet | No |
| `no_location` | 422 | Location needed | Yes |
| Not a student | 403 | Students only | No |
| Too many requests | 429 | Too many attempts | Yes |
| Network failure | n/a | No connection | Yes |
| Location permission denied | n/a | Location permission needed (+ Open Settings) | Yes |
| Location timeout | n/a | Location took too long | Yes |

The server reports the reason inside its message text (`Check-in rejected: <reason>`);
`src/checkin.ts` reads it from there.

## 8.4 Permissions and fallbacks

- **Camera denied:** a clear message, ‘Allow camera’ (or ‘Open Settings’), and the typed-code entry (event picker plus 6-digit code).
- **Location denied:** a clear message and "Open Settings". There is no manual fallback for
  location, because the API requires coordinates to decide the geofence.

## 8.5 Development helpers (not for production)

- `php artisan db:seed --class=DemoMobileSeeder` creates `student@cischouse.test`
  (password `password`) in the Java house, plus three events. **Never run it in production.**
- `php artisan demo:checkin-qr "<event title>" --lat= --lng= --radius=` prints the QR text and the 6-digit short code for an event.
  Turn the text into an image with `npx --yes qrcode -o qr.png "<text>"`.

# 9. Security

- The token lives only in secure storage (Keychain/Keystore). It is never written to logs.
- The server decides every check-in. The app never computes distance or validity.
- Location is read once per attempt, not tracked, and not stored by the app. The server
  keeps only the derived distance and accuracy (see `constraints.md`).
- Role gating in the UI (hiding Check in) is cosmetic; the API enforces permissions.
- `EXPO_PUBLIC_*` values are bundled into the app and are public. Put no secrets in `.env`.
- Local development uses plain `http://` to a LAN address. Production must use HTTPS.
- Unrecognised QR codes are ignored and never sent to the server.

# 10. Configuration and running

`frontend/mobile/.env` (not committed; copy from `.env.example`):

```
EXPO_PUBLIC_API_URL=http://<your computer's IPv4 address>:8000
```

```powershell
# Terminal 1: backend, reachable from the phone
cd backend
php artisan serve --host=0.0.0.0 --port=8000

# Terminal 2: app
cd frontend/mobile
npm install
npx expo start -c
```

Open the QR code **inside Expo Go** (Android) or with the Camera app (iPhone). The phone and
computer must be on the same Wi-Fi. Check `http://<ip>:8000/api/v1/health` in the phone's
browser first. Expo Go must match the project's SDK (58).

# 11. Testing

## 11.1 Automated checks

| Check | How | Result |
|---|---|---|
| Type check | `npm run typecheck` | Passing |
| Android bundle | `npx expo export --platform android` | Passing (development scratch run) |
| QR parser and failure messages | 25 assertions run during development (7 parser, 18 messages) | Passing; **no test runner is committed yet** |
| Backend token login | `php artisan test`: 218 passed (209 existing + 9 `TokenLoginTest`) | Passing |

## 11.2 Manual test table (on a phone, Expo Go)

| # | Case | Expected | Status |
|---|---|---|---|
| 1 | Sign in as `student@cischouse.test` | Home shows Java, rank, points | Verified on a phone (sign-in and screens) |
| 2 | Wrong password | "The provided credentials are incorrect." | Unverified |
| 3 | Scan a valid code at the venue | "You are checked in" and the record appears in the web app | Unverified |
| 4 | Scan the same code again | "Already checked in" | Unverified |
| 5 | Scan with the venue moved ~2 km away | "Too far from the venue" | Unverified |
| 6 | Scan a non-House-Hub QR | Hint, scanning continues | Unverified |
| 7 | Scan an old code (10 to 25 min old) | "Code expired" | Unverified |
| 8 | Deny camera | Message + manual entry | Unverified |
| 9 | Type the code in manual entry | Same result as scanning | Unverified |
| 10 | Deactivate the student on the web while signed in | Returned to sign-in | Unverified |
| 11 | Type the 6-digit code | "You are checked in" | Unverified and 12 | Type a wrong code | "Code not recognised" | Unverified.

## 11.3 Definition of done for mobile screens

| Check | Status |
|---|---|
| Loading, empty, error and success states exist | Done (verified on a phone for Home/Events/Inbox) |
| Layout works at 360 px width | Unverified |
| Denied camera/location show a clear message and fallback | Written; unverified |
| Token in secure storage, never in logs | Done by design (no token logging in code) |

# 12. Known limitations

- Camera, GPS and check-in calls have not yet been run on a phone (see §11.2).
- The 6-digit code is shown under the QR only after the web Venue QR change is applied.
- Deactivated accounts are rejected by the server on the next request; their tokens are not
  deleted automatically.
- No committed test runner for the mobile logic; no APK/EAS build.
- The inbox tab shows no unread count; Home shows no attendance history.
- The OpenAPI file and generated web types have not been re-exported for the new endpoints.

# 13. Open decisions

| Decision | Who | Status |
|---|---|---|
| Is the desktop app expected this term? | Adviser | Open |
| Is a 14-day token lifetime acceptable? | Team | Open |
| Who reviews the pull requests? | Team | Open |
| Roles: House Head, House Admin, graduates (D-02, D-03, graduates proposal) | Team + adviser | Open; blocks officer screens |

# 14. Change log

| Date | Change |
|---|---|
| 2026-11-02 | Backend: `POST/DELETE /auth/token`, protected routes on `auth:sanctum`, `/auth/me` returns `student` |
| 2026-11-02 | Mobile: Expo project, token sign-in, secure storage, sign out |
| 2026-11-02 | Mobile: Home, Events, Inbox screens; demo seeder |
| 2026-11-02 | Mobile: QR check-in, GPS, plain-language results, manual entry; `demo:checkin-qr` helper |
| 2026-11-02 | Docs: this document; scope decision recorded in `constraints.md` |
| 2026-11-02 | Mobile + backend + web: 6-digit typed code as a camera-free fallback