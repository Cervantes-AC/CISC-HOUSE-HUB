# Cross-Platform Integration

## Contracts that span more than one codebase

Change both sides together. The "Guard" column names what fails if they drift.

| Contract | Sides | Guard |
|---|---|---|
| Desktop permission names | `Enums/DesktopPermission.php` and `DESKTOP_PERMISSIONS` in `desktop/src/shared/api.ts` | `desktop/tests/permission-parity.test.cjs` |
| Web venue QR `…/check-in?event=<id>&token=<hex>` | web `QrDialog` and mobile `src/qr.ts` | `mobile/tests/qr.test.cjs`. It uses a copy of the format and does not read the web source |
| Officer phone QR `chub:v1:<id>:<hex>` | mobile `src/qr.ts` (writes and reads) | same test |
| 6-digit short code | `QrTokenService`, web, mobile, desktop | backend `ShortCodeCheckInTest`, web `CheckInPage.test.tsx` |
| Check-in window fallback to start and end time | `Event::checkinOpensAt`, web `isOpenNow`, mobile `isOpenNow` | web test; no mobile test |
| `Check-in rejected: <reason>` text | backend, web and mobile error mapping | backend and web tests |
| Response shapes | backend Resources and desktop validators | none automated (see Testing report) |

## Check-in paths

| Code shown by | Student uses | Works through |
|---|---|---|
| Web venue QR | Mobile camera | URL parsed by `qr.ts` |
| Web venue QR | Phone camera app | Opens the web check-in page |
| Web, officer phone or desktop 6-digit code | Mobile or web typed entry | Short code |
| Officer phone QR | Mobile camera | `chub:v1:` format |
| Officer phone QR | Web | Camera cannot open it; type the 6-digit code |

The event must have a geofence, be `scheduled` or `ongoing`, and be inside its check-in window.

## Keeping data in step

All clients read and write the same database through the API. There is no real-time channel or push notification. A change made on one platform appears on another at that client's next fetch: a page load, a refetch or pull-to-refresh. Concurrent edits to one record are last-write-wins. Unique constraints and row locks protect duplicates, assignment transfers, point voids and announcement publishing.

## Feature coverage

"Yes" means the screen or call exists in the code. How each was verified is in [TESTING_REPORT.md](TESTING_REPORT.md).

| Feature | Web | Mobile | Desktop |
|---|---|---|---|
| Sign in and out | Yes | Students and house officers | Administrators |
| Self-registration, password recovery | Yes | No | No |
| Dashboard or home | Yes | Home | Dashboard: standings, live events, connection status |
| Students | Yes | No | Yes |
| Houses and assignments | Houses page | Own house | Yes |
| Events management | Yes | Officers: own house, including status changes and geofence; students read | Yes, including geofence |
| Show check-in code | QR and short code | Officers: QR and short code | QR image, short code and token, manual refresh |
| Student check-in | Typed or pasted code | Camera or typed code | No |
| Manual attendance | Yes | Officers record and correct; students see their own history | Yes |
| Points and rules | Yes | Rankings; officers award and void for their house; house ledger for all | Yes |
| Reports | Yes, with CSV export | No | Yes |
| Analytics (administrators) | Yes | No | Yes |
| AI report summary (administrators) | Yes | No | Yes |
| User administration | Yes | No | Yes, including linking a student record |
| Announcements | Yes | Read; officers write, publish and archive | Yes |
| Notification inbox | Yes | Yes | Yes |
| Profile and change password | Yes | Yes | Yes |
| Audit log | Yes | No | Yes |

## Shared design

All three apps follow [House Standards](superpowers/specs/2026-11-30-house-standards-design.md). There is no shared package. The web values are the source, and tests in desktop and mobile fail if their copies differ:

| Shared | Web source | Copies |
|---|---|---|
| Colours | `web/src/index.css` | `desktop/src/renderer/src/styles.css`, `mobile/src/theme.ts` |
| Standings wording and banner length | `web/src/lib/standings.ts` | `desktop/src/shared/standings.ts`, `mobile/src/standings.ts` |
| House crests and logo | `web/public/branding/` | desktop and mobile asset folders |

Layouts, components and fonts are set up separately in each app. Automated accessibility scans cover only the web pages in the Playwright tests.
