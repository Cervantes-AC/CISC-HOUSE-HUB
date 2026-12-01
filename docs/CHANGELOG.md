# Changelog

## 2026-12-02: geofence removed

Check-in no longer checks the phone's location. The rotating code is the only proof of presence. Web, desktop and mobile no longer ask for or send a location, and the event forms no longer have latitude, longitude or radius. The API still accepts and stores those fields as optional so old data and old clients keep working, and the schema keeps the unused `outside_geofence`, `poor_gps_accuracy` and `no_location` reject reasons. The attendance method is still named `qr_geofence`.

## 2026-12-02: analytics and AI report summaries (administrators)

| Area | Change |
|---|---|
| API | `GET /analytics?days=` (house comparison, weekly check-ins, best attended events, check-in methods, rejection reasons) and `POST /reports/summary` (an AI-written summary of the attendance, membership or analytics figures). Both are for administrators only. The server rebuilds the figures itself and sends only those to the model. New table `ai_generations` records every request (who, model, status, input hash, output, time). New limiter `ai-summary` (6 a minute). |
| AI engine | A free open-weight model (`llama3.2:1b` by default) in a new `ollama` container, reached only by the API. Settings: `OLLAMA_ENABLED`, `OLLAMA_URL`, `OLLAMA_MODEL`, `OLLAMA_TIMEOUT`. After the first start run `docker compose exec ollama ollama pull llama3.2:1b`. If the model is off or fails, the response says so and still carries findings calculated from the data. |
| Web | New Analytics page; AI summary panel on Reports (administrators). |
| Desktop | New Analytics page; AI summary panel on Reports. The request limit is 90 seconds for summaries. |

## 2026-12-02: mobile and desktop reach the web's features

| Area | Change |
|---|---|
| API | Mobile house officers may create and edit events, change event status, record or remove attendance, award or void points, and write, publish and archive announcements, for their own house only. Students may check in. Every signed-in user may edit their name (`PATCH /auth/profile`) and change their password (`POST /auth/change-password`, rate limited; other devices are signed out; both are audit logged). New `GET /attendance/mine` lists a student's own check-ins. Faculty and administrators are still refused on mobile. |
| Web | New Profile page. |
| Desktop | Dashboard (standings and live events), notification inbox, QR image of the check-in code, linking a student record to an account, Profile. New dependency `qrcode.react`; run `npm install`. |
| Mobile | New More tab: profile and password, house points ledger, student attendance history, and for officers manage events, attendance, points, announcements and roster. Confirmation prompts before cancelling or completing an event, publishing or archiving an announcement, and signing out. |
| Tests | Backend 342, web 100, desktop 84, mobile 32, all passing in a local run. |

## 2026-11-30: event order

`GET /events` now returns events latest start first. Before, it set that order and then removed it, so the order was undefined and a long list could leave out the next event. The response shape is unchanged.

## 2026-11-30: House Standards redesign (web, desktop, mobile)

No change to the backend, API, database, permissions or routes.

| Area | Change |
|---|---|
| Design | One look on all three apps: dark green navigation, light pages, two bundled fonts, and "house standards", hanging banners whose length follows each house's points. A banner is never shorter than 60% of the longest. [Spec](superpowers/specs/2026-11-30-house-standards-design.md). |
| Web | Dashboard rebuilt around the standings. The four count tiles are gone; member counts are on the banners and pending approvals are a notice. Events is an agenda by month with live events first. Attendance starts from an event list. Houses uses full-width sections. |
| Web fixes | Tied leaders are all named (only one was before). Attendance totals by house now appear (the page read the wrong field and showed none). Event months are always in date order. |
| Desktop | Same colours, fonts, house badges, banners and house cards. Tables and screen layouts keep their structure. |
| Mobile | Same colours and fonts. Home shows your house's banner, where it stands, and the next event with the check-in button. Event lists are agendas. Tabs have icons. Message screens scroll with large text. |
| Icons | App and installer icons use the unchanged CISC logo on white. The Android themed icon was removed. |
| Dependencies | Web: two font packages; `recharts` removed (unused). Desktop: two font packages. Mobile: `expo-font`, two font packages, `lucide-react-native`. Run `npm install` in each app after pulling. |

## 2026-11-30: decisions applied (third pass)

| Area | Change |
|---|---|
| Points | **Rule change:** a house officer can void only awards they made, in the house they still manage. Administrators can void any award. The web app shows Void to match. |
| Desktop | Setting `DESKTOP_API_BASE_URL` while building gives the installer a default server. The variable on a computer still overrides it. |
| Web dependencies | `zod` 3 to 4, `@hookform/resolvers` 3 to 5, `vitest` 2 to 5, `react-hook-form` minor update, then `npm audit fix`. `npm audit` reports no vulnerabilities. The form code chunk grew from about 89 kB to 120 kB before compression. Run `npm install` after pulling. |
| Docs | Removed an outdated desktop README paragraph that said several API routes did not exist. |

## 2026-11-30: hardening (second pass)

| Area | Change |
|---|---|
| Accounts | The last-active-admin check now locks the admin rows inside the transaction. Rejecting an administrator, which had no check, uses it too. |
| API | Array query parameters return 422 (some returned 500, others were silently misread). `POST /auth/logout` with a Bearer token revokes it instead of returning 500. |
| Tokens | Desktop sign-in removes that account's expired desktop tokens. `sanctum:prune-expired` is scheduled daily (run by the Compose `scheduler` service). |
| Desktop | Event and student dropdowns in Attendance, Points and Reports, and the attendance list, load every page. |
| Desktop | **Behaviour change:** a packaged app refuses `http` unless the API is on the same computer. A LAN deployment needs `https`. |
| Mobile | Buttons, tabs and inputs now have accessibility roles or labels. |
| Docker | `.dockerignore` keeps `.env` out of the image. Config is cached at container start. **Behaviour change:** Compose defaults to `APP_DEBUG=false` and publishes the database on `127.0.0.1` only. Not yet built or run. |
| Dependencies | `backend/composer.lock`: Laravel 12.70.1 to 12.74.0, with Symfony and related minor and patch updates. `composer audit` then reported no advisories. Run `composer install` after pulling. |

## 2026-11-30: cross-platform integration audit

No database migration. API paths and success response shapes are unchanged.

### Critical

| Problem | Root cause | Fix | Affects |
|---|---|---|---|
| No administrator could sign in to the desktop app | The runtime permission list lacked `users.manage`, so the whole response was rejected | One list in `shared/api.ts`, with a test against the backend enum | Desktop |
| Mobile and desktop tokens survived a password reset; after suspension or rejection they worked again on reactivation | Only database sessions were deleted | `User::revokeAccess()` deletes tokens and sessions. **Behaviour change:** users sign in again after a reset | All |
| Mobile could not scan the web venue QR | The web encodes a URL; mobile accepted only `chub:v1:` | Mobile reads both | Mobile, web |

### High

| Problem | Root cause | Fix | Affects |
|---|---|---|---|
| Web rejected the 6-digit code, and the web venue screen did not show it | Web expected 8 or more hex characters | Web accepts 6 digits, also pasted or spaced, and shows the code | Web, mobile |
| Events made on desktop could never accept QR check-in | The desktop form had no geofence fields | Added latitude, longitude and radius. Editing keeps existing values | Desktop |
| Desktop reported "invalid student record" after creating a student | The response had `is_active: null` | The API re-reads the new row | Backend, desktop, web |
| A duplicate check-in race returned 500 | The code compared the wrong PostgreSQL error field | Catches Laravel's unique-violation exception and returns 409 `Check-in rejected: duplicate`. Other unique races now return 409 | All |
| Archiving within a second of publishing returned 500 | `expires_at` equalled `published_at`, which the table forbids | The archive time is at least one second after publishing | All |
| Web on a separate origin would fail CORS preflight | `X-XSRF-TOKEN` was not an allowed header | Added it | Web |

### Medium

- Unparseable date filters and out-of-range numbers return 422 instead of 500.
- Web lists an event for check-in only inside the same window the server and mobile use, and caps GPS accuracy at 1000 m, so a weak signal reports "poor accuracy".
- Mobile keeps the saved session and offers a retry when it cannot reach the server at launch.
- Mobile core colours match the web.

### Tests

- Added backend `IntegrationRegressionTest`, desktop permission and geofence tests, web check-in tests, and mobile QR tests with an `npm test` script.
- Updated the out-of-date desktop token assertion in `TokenLoginTest`.
