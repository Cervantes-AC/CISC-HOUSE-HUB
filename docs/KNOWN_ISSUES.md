# Known Issues (2026-11-30)

Open items from the audit. "Code review" means it was read in the code and not run.

## To verify before deployment

| # | Issue | Evidence |
|---|---|---|
| 1 | The Docker changes (`.dockerignore`, config cached at container start) have not been built or started: the Docker daemon was not running. Only `docker compose config` was checked. | Not run |
| 2 | The Compose file mounts `backend/storage` and runs `php-fpm` as set up by the image. Check that the container can write to the mounted folder. | Not run |

## Medium

| # | Issue | Evidence |
|---|---|---|
| 3 | Editing a record has no version check: the last save wins. | Code review |
| 4 | The public `/health` endpoint shows the PHP version and environment name. The desktop validator expects both, so change them together. | Code review |
| 5 | The attendance report runs queries for each event and house. It will slow down as events grow (365-day maximum range). Not measured. | Code review |
| 6 | Desktop dropdowns and the attendance list now load every page. With thousands of students, replace the dropdown with a search field. | Code review |
| 7 | `npm audit` reported moderate advisories for mobile (8) and desktop (6). They were not reviewed one by one. Web reports none. | `npm audit` |
| 9 | The administrator dashboard lists draft announcements without marking them as drafts. This predates the redesign. | Code review |
| 10 | No mobile screen has been viewed since the redesign. Check it on a phone, including large text. | Not run |
| 11 | Event lists read one page, latest start first (100 events on web, 50 on mobile). With more upcoming events than that, the soonest ones are left out. Web's upcoming list also shows the furthest ones on page 1 when there is more than one page. | Code review |

## Gaps and consistency

- The geofence was removed, so a student can check in from anywhere if they hold a current code (for example a photo of the screen sent to a friend). The rotation interval limits this but does not stop it. The paper, System Documentation, slides and UAT kit still describe the geofence and need rewriting.

- Mobile has no registration, password recovery or reports. Faculty can use only the web app.
- The mobile officer screens (events, attendance, points, announcements, roster) and the confirmation prompts were type-checked and bundled but not used on a phone or emulator.
- Web and desktop have no global toast. Web uses inline banners; desktop uses inline messages. Sign-out asks for confirmation only on mobile.
- The system has no file or document management, so upload, download, preview and folder features do not exist.
- No push notifications or live updates.
- Mobile accessibility roles and labels were added but not tried with a screen reader.
- Desktop keeps table layouts for events, attendance, audit logs and users; the web uses an agenda and an event picker for the first two.
- Web has a second small API helper, `src/lib/api.ts`, used only by the health check.

## Fixed on 2 December 2026

- Web attendance list and manual-entry student picker load every page, not only the first 100 (was issue 8).
- Deleting an event with check-in attempts or point awards, or a house with an officer, events, points or announcements, returns 409 instead of failing in the database.
- AI summaries were tested with a faked model only. They have not been run against a real Ollama container, so the wording quality and the response time on the host laptop are unknown. The model can still misread the figures; the page labels its text as machine-written and shows the calculated findings beside it.
- The AI summary has no measured accuracy yet (course requirement T5 asks for a metric and test set).
