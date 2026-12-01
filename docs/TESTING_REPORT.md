# Testing Report (2026-11-30)

All runs were local, against the dedicated test database `cisc_house_hub_test`. No development, hosted or production data was touched.

## Automated suites

| Suite | Command (in its folder) | Before | After |
|---|---|---|---|
| Backend | `php artisan test` | 257 passed, 1 failed | 269 passed |
| Web unit | `npm test` | 39 passed | 41 passed |
| Web typecheck, lint, build | `npm run typecheck`, `lint`, `build` | typecheck and lint passed; build not run | all pass |
| Desktop | `npm test`, `typecheck`, `build` | 46 passed, typecheck passed | 49 passed, typecheck and build pass |
| Mobile | `npm run typecheck`, `npm test` | typecheck passed; no tests | typecheck passes, 4 passed |

The earlier backend failure was an out-of-date test: it made a desktop token without the `events.manage` ability that the route requires. The new tests were run before their fixes and failed, with one exception: the existing QR formats in the mobile test already passed.

The 46 desktop tests passed while no administrator could sign in, because their fixtures used shortened permission lists.

## After the House Standards redesign

| Suite | Result |
|---|---|
| Backend `php artisan test` | 282 passed. The redesign did not change the backend; the event-order fix that followed added one test |
| Web unit, typecheck, lint, build | 86 passed; all pass |
| Web Playwright, including axe scans | 10 passed |
| Desktop tests, typecheck, build | 73 passed; both pass |
| Mobile typecheck, tests, Android bundle (`expo export`) | pass, 12 passed, bundle builds |
| `npm audit` | Web: none. Desktop: 6 moderate. Mobile: 8 moderate |

A separate review of the whole redesign found one crash that these tests had missed: opening a live event on the dashboard and then on the Attendance page broke the web app. It is fixed, with a test that failed before the fix. That test renders both pages on one cache; most other page tests render one page alone.

Screens looked at, using the test database with demo data: web at 1366, 768 and 360 px wide (including the student dashboard), with an axe scan and a sideways-scrolling check; desktop pages rendered in a browser from the built files. The Electron window itself was not opened. **No mobile screen has been seen**: only its code, colour contrast and bundle were checked. Large text, a screen reader, other browsers and 200% zoom were not tried.

## After the third pass

| Suite | Result |
|---|---|
| Backend `php artisan test` | 281 passed |
| Web unit, typecheck, lint, build, after the upgrades | 46 passed; all pass |
| Web Playwright | 9 passed |
| Desktop tests and typecheck | 57 passed; typecheck passes |
| Desktop build | With the variable set, the address is in the built file; without it, it is not. No installer was made |
| `npm audit` (web) | No vulnerabilities |

The mobile code did not change in this pass. The live cross-platform script was not run again.

## After the second pass

| Suite | Result |
|---|---|
| Backend `php artisan test` (after the dependency update) | 279 passed |
| Web unit, typecheck, lint | 41 passed; typecheck and lint pass |
| Web Playwright, including its axe accessibility scans (Chromium, test database) | 9 passed |
| Desktop tests | 52 passed; typecheck and build passed after the last desktop code change |
| Mobile typecheck, tests, Android bundle (`expo export`) | pass, 4 passed, bundle builds |
| `docker compose config` | Parses; shows debug off and the database on loopback |
| `composer audit` | No advisories |

The new backend and desktop tests failed before their fixes. The live cross-platform script was run again afterwards with 0 failures. The admin-lock tests prove a row lock is taken inside the transaction; they do not run two requests at once. Docker, an actual token-pruning run and the mobile accessibility labels were not exercised at run time.

## Live cross-platform check

A one-off script (not committed) ran the real desktop main process, with only Electron stubbed, and the real mobile `api.ts`, `checkin.ts` and `qr.ts` against `php artisan serve`. Web steps used plain `fetch` with the same cookie and CSRF flow, not the web app's own client. Final result: 0 failures.

Covered: 47 of the 49 desktop IPC calls (not app version or event delete), including students, houses, assignments, events, attendance, points, reports, users, announcements and audit logs; web registration; desktop approval; mobile sign-in and screen reads; mobile check-in with the web QR link; duplicate message through the short code; mobile 403 on admin data and writes; desktop and web seeing the mobile check-in; suspension ending mobile access before and after reactivation; web sign-out.

## Not tested

- No client UI was opened on a real screen, browser, phone or desktop window. No camera, GPS, secure storage or installer was exercised. The mobile session-retry screen is typechecked only.
- The Playwright tests do not cover the check-in screen or the venue QR dialog.
- Responsive layout, other browsers and visual design were not reviewed.
- Network interruption during a request, load and concurrency under real parallel requests (the race tests simulate the second writer).
- Email delivery, a running scheduler, a Docker build, Nginx and any hosted database.
- File upload and download: the API has none.

## Strategy for further testing

1. Run the four suites before each merge.
2. For an API response change, also exercise the desktop screen that reads it: its validators reject unexpected shapes. A committed contract test would close this gap.
3. Before release, check manually on real devices: sign-in on each client, one QR check-in for each row of the check-in table in [CROSS_PLATFORM_INTEGRATION.md](CROSS_PLATFORM_INTEGRATION.md), suspension, an expired session, airplane mode at mobile launch, and the packaged desktop app.

## 2026-12-02: mobile and desktop parity

Local run, dedicated test database. Backend `php artisan test`: 342 passed, Pint clean. Web: lint, typecheck and 100 unit tests passed. Desktop: typecheck, build and 84 tests passed; the screens were also driven in a real Electron 31.7.7 window (the project uses a newer version). Mobile: typecheck, 32 tests and an Android bundle export passed.

Not tested: the new mobile screens on a phone or emulator, the browser end-to-end tests after this change, and a screen reader.

A test API left running on the same test database caused random deadlock failures in `HouseManagementTest`. Stop any such server before running the suite.
