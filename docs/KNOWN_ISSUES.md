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
| 8 | Web "Record attendance" loads only the first 100 students, and the attendance list only the first 100 rows. Anything past that cannot be picked or seen. | Code review |
| 9 | The administrator dashboard lists draft announcements without marking them as drafts. This predates the redesign. | Code review |
| 10 | No mobile screen has been viewed since the redesign. Check it on a phone, including large text. | Not run |
| 11 | `GET /events` returns events in no set order: `EventController` calls `latest('starts_at')->reorder()`, and `reorder()` removes the sorting. The apps sort what they receive, but with more events than one page holds (100 on web, 50 on mobile), the next event can be left out. Removing `->reorder()` is the likely fix. This predates the redesign. | Code review |

## Gaps and consistency

- Desktop has no notification inbox, cannot link a student record to an account, and shows no check-in QR image.
- Mobile has no registration or password recovery.
- No push notifications or live updates.
- Mobile accessibility roles and labels were added but not tried with a screen reader.
- Desktop keeps table layouts for events, attendance, audit logs and users; the web uses an agenda and an event picker for the first two.
- Web has a second small API helper, `src/lib/api.ts`, used only by the health check.
