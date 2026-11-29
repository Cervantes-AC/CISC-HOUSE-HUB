# CISC House Hub — Web Pages: Current Design & Logic

**Scope:** every screen in `frontend/web/src/pages/` — what it renders, who may see it, which endpoints it calls, and the client-side logic it runs.
**Status:** reflects the code as it exists today (supersedes the page list in `docs/web docu/logic/frontend-web-logic.md`, written before `/check-in` existed).
**Companion docs:** `docs/web docu/logic/frontend-web-logic.md` (app-wide architecture), `docs/web docu/web.md` (planning).

---

## 1. Shared Page Anatomy

Every page follows one composition template:

```
<PageHeader eyebrow title description actions?>   ← sticky context + primary CTA slot
{feedback && <Banner tone="ok|err" onDismiss>}    ← one-line mutation feedback (emerald / destructive)
<filters: pill buttons / selects / search input>  ← state lives in page useState, feeds query keys
<DataState query empty={} emptyHint render={}>    ← loading skeleton / error+retry / empty / content
<Dialog…>                                         ← create/edit/confirm modals, conditionally mounted
```

`Banner` (`components/ui/Banner.tsx`) is the single feedback primitive: errors announce assertively (`role="alert"`), success is polite (`role="status"`) and **auto-dismisses** — a "saved" message must never still be on screen while the user starts the next action. `ConfirmDialog` is the single confirmation primitive for consequential transitions.

### 1.1 Layouts (which shell wraps a page)

| Shell | Wraps | Chrome |
|---|---|---|
| `PublicLayout` | `/`, `/privacy`, `/terms`, `*` | Sticky paper header (`bg-background/85` + blur, ribbon across its top, `shadow-elev-1` once scrolled) with logo on a light tile and pill CTAs; footer as a recessed paper band with legal links |
| `AuthLayout` | `/login`, `/register`, `/forgot-password`, `/reset-password`, `/access-denied` | Two-column sheet: an editorial paper column (aurora + grid at paper strength, house ribbon as its full-bleed rule) beside a white `AuthCard` crowned by the same ribbon; stacks to one column below `lg` |
| `AppLayout` | everything under `ProtectedRoute` | Floating white nav rail (rounded, ribbon across its head, role-filtered nav registry; active row = green accent tint + inset ring) + topbar (page title from the same registry, unread-bell with a ring instead of a glow, `details`-based account menu on a card) + mobile drawer as a white panel over an `ink-deep/40` blurred scrim |

### 1.2 Cross-page conventions

- **Data fetching:** React Query keyed hierarchically (`["events", status, page]`, `["houses", "options"]`); mutations invalidate their prefixes on success through `invalidateAfterWrite(queryClient, roots)` (`lib/invalidate.ts`) so tables refetch server truth. That helper exists because the report aggregates live under their own `["reports", …]` namespace — invalidating only `["students"]` would leave the dashboard quoting pre-change totals. Dropdown selects use `per_page: 100` and a `"select"`/`"options"` key segment.
- **Typed client:** all traffic via `client` from `@/api/client` (openapi-fetch + Sanctum CSRF auto-handling). Scramble doesn't emit query params for resource-index routes, so filter objects are passed as `params: { query: … as never }`.
- **Envelope casting:** local interfaces mirror the backend `*Resource` shapes (`{ data, meta }` lists); `(data as unknown as ListResult) ?? EMPTY`.
- **Error copy:** shared `errMessage(error, fallback)` flattens Laravel `{ message, errors: {field:[msg]} }` bodies into one sentence; dialogs show it in a `role="alert"` strip, pages in the banner.
- **UI role gating mirrors policies** (`isAdmin`, `isStaff`, `canManage(event)` = admin or creator) — the server re-checks every call; hiding a button is UX, not security.
- **Design tokens only:** house accents via `houseBrand(name)` — `colorVar` for fills, `washClass`/`lineClass`/`inkClass` for panels (§1.4); rank/status pills are token-based class maps (`STATUS_STYLES`, `STATUS_CLASSES`).
- **A11y per page:** `sr-only` table captions, `aria-pressed` filter pills, `role="tablist"` tabs, `aria-live` status regions, `<time dateTime>` for timestamps, focus ring from the global CSS.
- **Motion:** lists reveal via `stagger()`/`listItem` from `lib/motion.ts`; hover transitions use `ease-quint` + `--dur-*` tokens.

### 1.3 Control kit (shared interactive vocabulary)

Every list screen is built from the same six primitives, so a filter behaves identically on `/students` and `/audit-logs`:

| Component | Contract |
|---|---|
| `FilterBar` | `role="group"` strip with a `Clear` button that is disabled until a filter is set; page passes `summary` (result count) and children |
| `Segmented<T>` | Pill group with real `aria-pressed` state; generic over a string union so a value can never drift outside the set (typing the options array is what keeps `T` narrow) |
| `Switch` | A real checkbox with `role="switch"`; used for boolean API flags (`is_active`) where a two-value select would read as another filter |
| `IconButton` | Glyph-only action whose `aria-label` doubles as the native tooltip; `busy` spins the icon while its query is in flight |
| `ExportButton` + `lib/csv.ts` | CSV of **what is on screen** — page-scoped, never implying a server-wide total the client cannot compute |
| `CopyButton` | Clipboard write with a transient "Copied" state; used for ids an operator pastes into a ticket |

`Pagination` grew a page-size select and a "Showing x–y of N" line. `BackToTop` mounts in both shells once the reader passes 720px — never on short screens, and `print:hidden` where it would print.

Two rules follow from the backend, and they are why some pages have fewer controls than their tables have columns:

1. **Only query parameters the controller reads are offered.** A filter the API ignores would be a decorative lie, so every select traces back to a `$request->query(...)` or `->has(...)` branch in a controller.
2. **Client-side narrowing is labelled as such.** Where the API cannot filter (attendance rows by student name, the ledger's page net), the count line says "x of y records" / "net on page" so the figure is never mistaken for a server total.

### 1.4 Theme — "House Banner"

> **Replaced on 2026-11-30.** The current design is "House Standards": see [the design spec](../../superpowers/specs/2026-11-30-house-standards-design.md). The text below, §6 items 1 to 6, and layout descriptions elsewhere in this file describe the old look. Behaviour, access and data notes still apply unless the changelog says otherwise.

One theme, light. There is no dark mode and no toggle (`color-scheme: light`); `@media print` remains the only token re-declaration (§6.7). The idea is a printed page of warm paper on which each house is allowed to colour its own corner.

| Layer | Tokens | Role |
|---|---|---|
| Ground | `--background #f6f3ec`, `--foreground #14201b` | warm paper, green-black ink |
| Depth ladder | `--surface-1 #ffffff` → `--surface-2 #faf8f3` → `--surface-3 #f2efe6`; `--border #e4dfd3`, `--line-strong #d9d3c4` | white pane → recessed pane → well; hover step is one rung down (`hover:bg-surface-3`) or ink wash (`hover:bg-foreground/5`) |
| Institutional voice | `--primary #1b6b3a` (CISC green, ≈7.6:1 on paper), `--accent #e9f0e8` | every CTA, active nav row, link, focus ring — the system speaks, the houses decorate |
| House identity | `--house-{java,python,perl}` + `--house-*-accent` (the `logo-branding.md` §4 literals, never restyled) and their derived `--house-*-wash` / `--house-*-line` | primaries for small fills only; washes for panels |
| Caution | `--warning #8a5a00`, `--warning-wash`, `--warning-line` | CISC gold taken to ink strength (§6.3) |
| Elevation | `--elev-1/2/3` | a low, wide warm shadow — on paper a black drop shadow reads as dirt, so each is a hairline plus a long soft cast |

- **The ribbon is the signature.** `HouseRibbon` (`components/ui/HouseRibbon.tsx`) is a three-segment Java → Python → Perl bar: `aria-hidden`, a `size` prop for height, and a `<span>` root so it can sit inside a heading or eyebrow paragraph without a DOM-nesting violation. It crowns the sidebar rail, public header, mobile drawer, account menu, every `AuthCard`, the leader banners and the top of each `Surface`-based panel that wants an owner. The order never changes (`logo-branding.md` §4 rule 4).
- **Washes, not primaries, carry identity on surfaces.** `lib/branding.ts` exposes `washClass` / `lineClass` / `inkClass` per house, so a panel says "this is Java's" with `cn(brand.lineClass, brand.washClass)` plus at most a `colorVar` hairline strip — and always paired with the crest or the name, never colour alone (§7). Full-strength primaries appear only in the hero pillars, the ribbon, and small fills: rank badge, share bar, chart series, dot.
- **Gold is a fill, never a text colour.** `#F5B800` measures ≈1.8:1 on paper. `bg-cisc-yellow text-ink-deep` is fine (rank-1 badge, the dark band's Sign-in CTA); anything that must be *read* in that hue uses `text-warning` on `bg-warning-wash` with `border-warning-line` — ongoing events, pending accounts, pinned notices, urgent countdowns, the draft legal badge.
- **Contrast is measured, not assumed.** `--ink-subtle` exists solely for 9–12px mono micro-labels and is held ≥ 4.7:1 on both paper and `--surface-2`; no text uses a transparency-modified colour token below AA (`text-primary/80` failed at 3.99:1 and is gone).
- **One deliberately dark surface.** `--ink-deep #10201a` is the landing hero and the members-only CTA band, plus scrims/backdrops. Text there is written explicitly as `text-white` / `text-white/70` — never `text-muted-foreground`, which since the swap is a dark ink and would vanish.
- **Crests get a tile on dark ground** (`logo-branding.md` §2): the mark is mounted on `bg-tile-light` rather than recoloured, which is why the hero pillars carry the transparent cut-out on a light rounded plate.
- **Blur is reserved for genuine translucency:** sticky headers, `Surface tone="glass"`, the `Dialog` scrim and `BackToTop`. Blurring an opaque paper card only softens its text.

---

## 2. Public Pages

### 2.1 `RootPage` → `/`

- **Logic:** thin branch — if a session restored (`user`), `<Navigate to="/dashboard">`; else render `LandingPage`. Never blocks the landing page behind the session probe, so first paint stays instant for guests.

### 2.2 `LandingPage` → `/` (guest)

The largest design set piece; seven stacked sections:

| Section | Design | Data |
|---|---|---|
| **Hero** | Warm paper, not a dark band: three house lights (`tex-aurora` at paper strength) wash the top of the sheet behind `tex-grid` at 0.07 and `tex-grain` (all `aria-hidden`); ribbon-led green eyebrow; staggered `motion` headline "Every house. Every event. / One reliable record." with the second line in `text-primary`; pill CTAs (green + soft shadow / white card / bare underline link) | none — paints instantly |
| **Skyline** | Three house pillars of deliberately uneven heights (`sm:h-52/64/56`), fixed Java→Python→Perl order; each is the house primary itself with a layered top-light + spotlight gradient over `colorVar` and a hairline in that same hue, carrying the **transparent crest cutout WebP mounted on a light rounded tile** (§1.4 — the cut-out is dark line-work and would measure ≈1.4:1 on the banner), accent underbar, hover lift + glow + crest scale | static branding |
| **About** | Editorial two-column; principles grid with hairline borders (2×2) | static |
| **Houses** | `TiltPanel` + `Surface` cards whose header band *is* the house (`brand.lineClass` + `brand.washClass`), crest mounted as a *printed emblem on a light plate* (the source SVGs are JPEG art — blending them away is not permitted, `logo-branding.md` §2); motto in mono micro-label | `usePublicHouses()` → `GET /v1/public/houses` (Skeleton ×3 / error+retry / empty states inline) |
| **Features** | 8-module grid with gap-px borders and lucide icons whose chips cycle Java → Python → Perl washes (a colour rhythm; the icon carries the meaning), `whileInView` stagger | static |
| **How it works** | 4 numbered steps (`01`–`04` mono + rule line) | static |
| **Standings** | `StandingsPanel`: "Updated <relative>" line + refresh `IconButton` above the table; rank, dot, house, animated share bar (width % of leader, `transition-[width] 700ms`), tabular points | `usePublicRankings()` → `GET /v1/public/rankings` |
| **CTA band** | The one dark surface on the page (`bg-ink-deep` + `tex-aurora-deep`, ribbon across its top): "Announcements and events are members-only" in `text-white` / `text-white/70`, gold Sign-in pill, white-outline Create account | static |

Privacy decision baked in: only house identity + standings are fetched publicly; membership counts are never shown.

### 2.3 `LegalPage` → `/privacy`, `/terms`

Static placeholder content with a `warning` "Draft — pending official approval" badge (ink-strength gold, §1.4) — states only what the system actually records instead of inventing institutional policy. Linked from footer and the register form so no control is dead.

### 2.4 `NotFoundPage` → `*` (public tree)

Minimal guest-facing 404 inside `PublicLayout`.

---

## 3. Account Pages (AuthLayout)

All use `AuthPanel` primitives (`AuthHeading`, `AuthCard`, `AuthAlert`, `AuthSwitch`, `AuthResult`), react-hook-form + Zod (`features/auth/schemas.ts`), `noValidate` forms, and share the pattern: **already signed-in → redirect to `/dashboard`** (except recovery screens, which guests may reach). Every password field carries the same show/hide button in `Field`'s `trailing` slot (`aria-label` swaps "Show/Hide password", `aria-pressed` tracks state), and each screen is short enough that it needs no scroll control.

### 3.1 `LoginPage` → `/login`

- **Form:** email + password (show/hide toggle button with `aria-pressed`).
- **Logic:** `login()` via AuthProvider; on success navigates to `location.state.from` (remembered by `ProtectedRoute`) or `/dashboard`. 429 → "Too many sign-in attempts…"; other failures → `AuthAlert`. Footer note: new accounts stay inactive until admin review.

### 3.2 `RegisterPage` → `/register`

- **Form:** full name, email, password + confirmation (Zod: 8+ chars, letter+number), required privacy/terms checkbox linking the legal pages.
- **Logic:** `register()` returns the server message; the screen then swaps to an **`AuthResult` "Registration received"** state — no session is created (backend sets `is_active=false`, pending activation). Rate-limit and duplicate-email errors surface in the alert.

### 3.3 `ForgotPasswordPage` → `/forgot-password`

- **Logic:** one email field → `requestPasswordReset()`. The backend answers identically whether or not the address exists (account-enumeration protection), so the UI always shows the same `AuthResult` "Check your email" + 60-minute expiry note + "Use a different email" reset.

### 3.4 `ResetPasswordPage` → `/reset-password?token=…&email=…`

- **Logic:** reads `token`/`email` from the query string (the Laravel reset URL format). **Missing either param → renders a danger `AuthResult` "This link is incomplete"** and offers a fresh request instead of submitting a doomed POST. Otherwise: new password + confirm → `resetPassword()` → "Password updated" → sign-in link.

### 3.5 `AccessDeniedPage` → `/access-denied`

403 landing from role guards. Shows the viewer's role label, explains a direct API request would also fail, and offers Dashboard / public-site exits. No data fetching.

---

## 4. Application Pages (ProtectedRoute + AppLayout)

### 4.1 `DashboardPage` → `/dashboard` (all roles)

Role-adaptive overview; ~8 queries, several conditional:

| Query | Key | Gate |
|---|---|---|
| Rankings | `["rankings"]` | all |
| Upcoming events | `["events","upcoming"]` — `from=now`, then client-filters to scheduled/ongoing, sorts, keeps 4 | all |
| Announcements feed | `["announcements","dashboard"]` per_page 3 (audience-filtered server-side) | all |
| Notification summary | shared `useNotificationSummary` (also feeds sidebar badge) | all |
| Student count | `["students","count"]` — reads `meta.total` only | `canViewStudents` |
| Membership report | `["reports","membership","dashboard"]` | `canViewReports` |
| Attendance report | `["reports","attendance","dashboard"]` — last-30-days slice | `canViewReports` |
| Pending approvals | `["users","pending-count"]` | admin only |

**Design grid:**
- Header: date eyebrow + greeting (`name · roleLabel`) + quick-action pills — **Check in** first for students (the one action a student actually opens the app for), then Events/Attendance/Rankings/Announcements, plus Students for staff. A single refresh `IconButton` beside the pills invalidates the query cache, so all eight tiles move together (a stale figure must never sit beside a fresh one).
- Row 1: **"Current leader" card, painted as the leading house's own banner** (`rounded-hero`, its `lineClass`+`washClass`, a `colorVar` spine strip, ribbon across the top, `HouseMark` crest, big `StatValue` points, Rankings link; falls back to a plain `bg-card` when the leader is not one of the three branded houses) beside a gap-px **stat-tile grid** (points awarded / houses competing / unread notifications / students-on-record for staff) — each tile skeletons independently, and a tile whose query failed prints "—" with "Unavailable right now" rather than a `0` the reader would take as fact.
- Row 2: **House standings** (`StandingsChart`) + **What's next** event list (date-chip, house dots with `sr-only` names).
- Staff row: **Active members by house** horizontal share-bars + **Recent attendance** summary; admin sees the pending-approvals chip linking `/users`.
- Footer row: announcements feed + notification inbox (unread dot, `formatRelative`).

**Chart accessibility pattern:** Recharts runs with `accessibilityLayer={false}` inside an `aria-hidden` figure; the same numbers re-render as a bullet list and an `sr-only` `figcaption` — avoids the axe `aria-hidden-focus` hit while keeping data screen-reader-available. Bar fills use `houseBrand().colorVar` per row via `<Cell>`.

### 4.2 `StudentsPage` → `/students` (list: admin/officer/faculty per policy)

- **Data:** `GET /v1/students` paginated (25/page, page size selectable) with debounced-free `search` state; house arrives embedded as `student.house {assignment_id, house_id, house_name}`.
- **Filters:** `FilterBar` (search, house, year level, active/inactive) whose `Clear` is disabled until something is set; each filter maps to a query parameter the controller reads, and any change returns to page 1.
- **Design:** table (`TableShell`, min-w 820) with student number in mono, `HouseBadge` or "Unassigned" dash, active/inactive pill, per-row **Manage** dialog; result count + page-scoped **Export** row, header refresh `IconButton`, pagination with page-size select below.
- **Create dialog:** react-hook-form + Zod schema mirroring `StoreStudentRequest` (student_number ≤20, names ≤80, course ≤100, year 1–6 via regex refine); `POST /v1/students` → `invalidateAfterWrite(queryClient, ["students", "reports"])` → close & reset. Admin-only write; server is authoritative on duplicates.
- **Manage dialog:** assignment/transfer + deactivate flows; every write uses the same `["students", "reports"]` roots, so the membership aggregate on the dashboard and reports moves with the roster.

### 4.3 `HousesPage` → `/houses` (all authenticated roles)

Read-only roster cards. `GET /v1/houses`; grid of staggered `Surface` cards **painted as the house itself** (`brand.lineClass` + `brand.washClass` over the whole card with a solid `colorVar` bar across its top, so three cards read as Java, Python and Perl from across the room; an unknown house falls back to `bg-card` plus a `color_hex` chip): `HouseMark` crest, motto italic, description, `members_count` footer, a **Ledger** button opening `HouseLedgerDialog`, and a "Standings" link to `/rankings`. Header carries a refresh `IconButton`; the count line pairs with a page-scoped CSV **Export**. Empty state notes houses are admin-provisioned. No write UI (admins maintain houses via API today).

### 4.4 `EventsPage` → `/events` (read: all; write: staff)

- **Data:** `GET /v1/events` with a `FilterBar` (title search, house, **date window** — upcoming / this week / this month / past / all) plus a status `Segmented` (`All/draft/scheduled/ongoing/completed/cancelled`, real `aria-pressed`), page-size select and page-scoped CSV export; `Clear` is disabled until a filter is set.
- **Design:** event cards — left date chip (mono month / tabular day), title + status pill (token map `STATUS_STYLES`), venue + `<time>` range (same-day smart formatting), participating `HouseBadge`s, hover elev-1→elev-2.
- **Lifecycle logic:** `TRANSITIONS` mirrors `EventStatus::allowedTransitions()` so only legal buttons render (draft→Publish/Cancel, scheduled→Start/Cancel, ongoing→Complete/Cancel; terminal states none) → `PATCH /v1/events/{id}/status`.
- **Permission logic:** `canManage` = admin or creator-officer (`event.created_by === user.id`); `canDisplayQr` = admin, or officer/faculty who created the event **or** whose house participates.
- **Create/edit dialog:** title/venue/`datetime-local` pair (local wall-clock ⇄ ISO helper `toLocalInput`; end-after-start checked client-side), optional **geofence triple sent all-or-nothing** (lat/lng/radius), participating-house pills — **officers are locked to their own house** (pre-selected, others disabled). New events save as drafts.
- **Venue QR dialog:** `useQrToken(eventId)` polls `GET /v1/events/{id}/qr-token` with a `refetchInterval` that fires ~1s *before* the server rotation window rolls over; renders a real scannable `QRCodeSVG` of the deep link `{origin}/check-in?event=…&token=…` (token is server-minted; the client only displays it), rotation countdown line, `aria-live` refresh notice, skeleton until first token.

### 4.5 `AttendancePage` → `/attendance` (read: role-scoped; write: admin/officer)

Event-driven two-table screen; both tables are `enabled` only once an event is picked:

- **Selectors:** event dropdown (data from `["events","select","attendance"]`) inside a sunken `Surface`; header refresh `IconButton` (disabled until an event is chosen, then refetches rows + summary together); staff-only "Record attendance" CTA appears with a selection.
- **Summary table:** `GET /v1/events/{id}/attendance/summary` → per-house present counts with inline share bar + `StatValue` total.
- **Rows table:** `GET /v1/events/{id}/attendance` (100/page) — student (name + mono student number), house badge, method (`qr`/`manual` + reason), checked-in `<time>`; staff **Correct** per row.
- **Row filters:** a `FilterBar` search (student name / number / house) and a method `Segmented` (`All / QR check-in / Manual`) narrow the loaded page client-side; the count line reads "x of y records" and the CSV export covers exactly those rows, so a filtered view never implies a server-wide filter.
- **Record dialog:** student select (`["students","select","attendance"]` — server already scopes officer lists to their house) + **mandatory reason** → `POST /v1/events/{id}/attendance`; invalid/duplicate rejections surface the server sentence.
- **Correct dialog:** danger button → `DELETE /v1/attendance/{id}` with reason — banner reminds "the correction stays in the audit trail" (removals are audited, never silent).

### 4.6 `CheckInPage` → `/check-in` (**students only** — nested `ProtectedRoute allowedRoles={["student"]}`, mirroring `AttendancePolicy::checkIn`)

The student-side of the QR flow, driven by the deep link from a scanned venue QR:

- **URL prefill:** `?event=&token=` from the QR; a deep-linked event wins even if the list loads after mount.
- **Step 1 — event:** `GET /v1/events` (100) filtered client-side by `isOpenNow` (status scheduled/ongoing **and** `checkin_opens_at ≤ now ≤ checkin_closes_at`); "closes at" hint under the select, plus a **Reload open check-ins** `IconButton` (named away from the word "event" so the picker keeps its own accessible name).
- **Step 2 — code:** hex token field, live shape check `/^[0-9a-f]{8,64}$/` with inline error; manual entry fallback for a failed camera, plus a **Paste code** button that reads the clipboard and takes the first 8–64 hex run — so a whole QR deep link pasted from a chat thread still works. A refused/empty clipboard produces a one-line hint, never a silent no-op.
- **Step 3 — location:** `useGeolocation()` one-shot capture (`enableHighAccuracy`, 12s timeout, no cache) exposing explicit `idle/requesting/ready/denied/unavailable/error` copy — a check-in never silently submits an empty position; accuracy shown as `± N m`.
- **Submit:** `useCheckIn()` → `POST /v1/attendance/verify`; on success invalidates `["attendance"]` + `["reports"]` (the attendance aggregate moves the moment a record lands) plus the check-in event list, and clears the token; on 409 duplicate the token is dropped (the earlier check-in is authoritative).
- **Rejection UX:** `describeCheckInError` maps every backend `RejectReason` enum (`invalid_qr`, `expired_qr`, `outside_geofence`, `poor_gps_accuracy`, `house_not_allowed`, `duplicate`, `event_not_open`, `no_house_assigned`, `no_location`) plus 429/403/FormRequest shapes to student-facing sentences; result announced through an `role="alert"/"status"` live region. All validation (distance, window, eligibility) is decided by Laravel — the page can't grant a check-in.

### 4.7 `RankingsPage` → `/rankings` (all roles)

`GET /v1/rankings` (derived view over the point ledger). Design: leader callout — the same house-banner treatment as the dashboard, the leader's `washClass`/`lineClass` under a top ribbon — plus a `TableShell` podium table whose rank-1 row is tinted in its own house wash: rank medallion (rank 1 on CISC yellow as a *fill*, `bg-cisc-yellow text-ink-deep`), `HouseMark`, share bar per row, `StatValue` totals, sunken "total points awarded" footer. Each row carries a **Ledger** button opening `HouseLedgerDialog` (`GET /v1/houses/{house}/points`: standing, entry count, newest 25 rows with voided entries struck through and their void reason). Header refresh `IconButton`; the count line pairs with a page-scoped CSV **Export**. Empty: "Standings appear once points have been awarded."

### 4.8 `PointsPage` → `/points` (ledger read: all; award/void: admin+officer; rules: admin)

Two-tab (`role="tablist"`) ledger screen:

- **Awards tab:** `FilterBar` (house select, void-status select, **date-window `Segmented`** fed straight to `from`/`to`) + paginated table — date, `HouseBadge`, **signed points** (`+n` emerald / `-n` destructive / line-through when voided), remarks (+void reason line), source (event/rule/Manual), **Void** action for live rows (staff). The count line adds the **net of what is on screen** (voided rows excluded), explicitly labelled "net on page" because the API owns the real totals; the CSV export and page-size select cover the same rows. Header refresh `IconButton` refetches the ledger.
  - `AwardDialog`: house (officer pre-locked to own house), signed points, mandatory reason, optional event/rule links; POST → `invalidateAfterWrite(["point-awards", "rankings"])`. `["reports"]` is deliberately absent: neither report aggregates the ledger, so refreshing them would be a wasted round-trip.
  - `VoidDialog`: danger confirm with mandatory reason → `POST /v1/point-awards/{id}/void`; banner states the ledger keeps the original row and its reversal (**append-only: corrections never edit/delete**).
- **Rules tab:** rules table (signed value, Active/Retired pill) — admin gets **New rule** dialog and Retire/Activate toggles (`PATCH /v1/point-rules/{id}`); officers/students read only.

### 4.9 `AnnouncementsPage` → `/announcements` (feed: all; write: admin+officer)

- **Data:** `GET /v1/announcements`; non-admins always see the audience-filtered feed; **admins get status pills** (Relevant/Drafts/Active/Archived/All) — query key switches `["announcements", status|"feed"]`. A `FilterBar` adds an admin-only house-audience select and a **Pinned only** `Switch`, with the usual disabled-until-set `Clear`; the count line pairs with a page-scoped CSV export, the header carries a refresh `IconButton`, and pagination offers a page-size select.
- **Cards:** pinned notices get a yellow left rail + `Pin` icon + `border-cisc-yellow/50`; Draft pill when `published_at === null`; body excerpted at 240 chars with Show more/less (`aria-expanded`); footer = audience badge (house badge / "All houses"), author, expiry, relative publish `<time>`.
- **Manage logic:** `canManage` = admin or author-officer → Edit / Publish (`POST …/publish`) / Archive (`POST …/archive`) — explicit audited transitions, not freeform edits. **Archive is one-way here** (the screen has no un-archive action), so it opens a `ConfirmDialog` stating the consequence before the request is sent; Publish fires directly because a draft is not yet visible to anyone.
- **Form dialog:** title, textarea body, audience (admin: All houses or one house; **officer: locked to own house**), optional expiry date, pin checkbox; **create-with-"Publish immediately"** chains POST then publish in one action (officers default to publish; a fresh draft would be invisible in their own feed). Publish success also invalidates `["notifications"]` (the fan-out lands server-side).

### 4.10 `NotificationsPage` → `/notifications` (own inbox only)

`GET /v1/notifications` (hard-scoped to the caller by the API), server-paginated at 25/page with a read-state `Segmented` (**All / Unread only**, real `aria-pressed`) that sends `unread=true` rather than filtering client-side — so the count and the page always agree — plus a **type** select (`NotificationType` values) and a header refresh `IconButton`. Per-type icons/labels mirroring `NotificationType::label()`; unread rows tinted (`bg-primary/[0.04]`, dot, bold, `sr-only` "Unread") with **Mark read** (`PATCH /v1/notifications/{id}`) and header **Mark all read** (`POST …/mark-all-read` + unread count chip). Every mutation invalidates the `["notifications"]` prefix — which also refreshes the sidebar badge's summary query. Marking the last row of an unread-only page read steps back a page instead of leaving an empty screen, and a failed load throws so the inbox never reads as "you have no notifications".

### 4.11 `ReportsPage` → `/reports` (admin/officer/faculty)

Read-only aggregates — "figures are aggregated by the reports API, never recalculated in the browser". Pill tabs (`print:hidden`) + `FilterBar` (date range defaults to Jan 1–Dec 31 this year; **house filter only rendered for non-officers because an explicit `house_id` from an officer 403s — their scoping is implicit server-side**; the attendance tab adds an event select and a **method** `Segmented` → `method=qr_geofence|manual`). Header carries a refresh `IconButton` (the active tab's query) and a **Print** button.

- **Printing:** `window.print()` is the whole mechanism — `index.css` re-points the semantic tokens to a light paper palette inside `@media print`, the app shell and screen-only actions carry `print:hidden`, and table rows use `break-inside: avoid`. The same components therefore print legibly with no duplicate light-theme markup.
- **Exports:** three page-scoped CSVs — houses beside the membership stat, the course × year breakdown, and a flat event × house check-in matrix — each covering exactly the figures on screen.

- **Membership tab:** `GET /v1/reports/membership` → total `StatValue`, per-house share-bar table, course × year breakdown table.
- **Attendance tab:** `GET /v1/reports/attendance` (`from/to/house_id/event_id`) → Events/Check-ins summary tiles, per-house totals, then per-event surfaces with present / expected / **rate %** bars. Queries `enabled` only while their tab is active.

### 4.12 `AuditLogsPage` → `/audit-logs` (admin)

`GET /v1/audit-logs` paginated, read-only — no write UI exists at all; the copy states entries are append-only.

- **Filters are selects, not free text.** `entity_type` holds short names the API actually writes (`user`, `event`, `house_assignment`, …), never a model class, so the old "type the class path" hint produced guaranteed-empty results. `ENTITY_TYPES` lists them once; the action select groups `ACTIONS_BY_DOMAIN` into `<optgroup>`s built from the exact action strings in the backend's `audit->record(...)` calls.
- **Humanised reading:** `describeAction()` splits the dot-name and maps the verb through `VERB_LABELS`, so a pill reads "User account · approved" with the raw `user.approved` on its `title`.
- **Date range:** the inputs are calendar days in Philippine time, because that is the day the school means. `phtStartOfDay`/`phtEndOfDay` convert them to UTC instants before the request — the API compares against a UTC column, so sending a bare date would silently shift the window by 8 hours. A visible line states the convention.
- **Interaction:** any filter change returns to page 1 (`updateFilter`), and `Clear` is disabled until a filter is set, so narrowing never strands the user on a page the server no longer has. Quick-range pills (today / 7 / 30 / 90 days / all) derive from the two date inputs rather than tracking their own state — a hand-typed window therefore shows no pill pressed instead of a lying one.
- **Table:** User (name + email, or "System" for unattributed rows), action pill, entity, record id, `When (PHT)` as a `<time>` with the long date in `title`, and a `CopyButton` on the record id. Page size is selectable, the count line pairs with a page-scoped CSV export, and a header refresh `IconButton` reloads the log. Empty hint differs for "no match" vs "nothing recorded yet"; a failed request throws so `DataState` shows retry rather than "no entries".
- **Row detail dialog:** `GET /v1/audit-logs/{auditLog}` (fetched on open, `enabled` only then) adds what the list omits — standing values, actor, IP, client platform, and a before/after table built from `old_values`/`new_values`, with absent keys printed as an em dash. The payloads are the same ones the API already stores (no secrets: password fields never enter the audit diff).

### 4.13 `UsersPage` → `/users` (admin)

The RBAC lifecycle console, built on `features/users/api.ts` hooks (`useUsers`, `useCreateUser`, `useApproveUser`, `useRejectUser`, `useSuspendUser`, `useReactivateUser`, `useUpdateUser`, `useSendPasswordReset`, `useLinkStudentRecord`, `useHouseOptions`):

- **List:** `FilterBar` — search, role, account status, **officer house** (`officer_house_id`) and an **Active only** `Switch` (`is_active`, sent only when on because the controller checks `has()`) — all folding into `["users", filters]`; paginated table with a page-size select, result count + page-scoped CSV export and a header refresh `IconButton`. Columns: "You" chip for self, `StatusBadge` with per-status token classes (pending amber / active emerald / suspended rose / invited sky / deactivated neutral), house, last-login relative time.
- **Contextual row actions:** pending → **Approve**; active (not self) → **Suspend**; non-active non-pending (not self) → **Reactivate**; always **Manage**. Suspend/reactivate sit adjacent because reactivate is the *only* way back (reversible withdrawal, D-05). Lifecycle POSTs are `user-admin` rate-limited server-side.
- **Create dialog:** name/email/role; **house_officer role requires a house**; account is created **pending and without a password** — the success banner instructs "send a password-reset link to activate it".
- **Manage dialog:** status + reason readout, Approve (if pending), Activate/Deactivate toggle (`PATCH`), dedicated **restore** path through the reactivate endpoint (so the change and its actor are audited rather than a raw flag flip), role/house editor (officer requires house), send-password-reset, and entry points into Reject / Suspend / Link-student-record dialogs.
- **Dialogs with mandatory reasons:** Reject and Suspend both require a reason sentence (stored as `status_reason`, shown in the badge tooltip line); Link dialog attaches a student record by number.

### 4.14 `HomePage` → *(legacy dev screen, not routed in `AppRoutes`)*

Pre-shell foundation page kept for connection diagnostics: house cards from static tokens + a **Laravel health probe** panel (`useHealthQuery` → `GET /v1/health`) showing DB connectivity, environment, PHP version and server time (Intl, `en-PH`), with a refetch button that spins while fetching.

---

## 5. Route × Access × Data Summary

| Route | Page | Visible to | Primary endpoints |
|---|---|---|---|
| `/` | Root/Landing | guests (+ signed-in → dashboard) | `/v1/public/houses`, `/v1/public/rankings` |
| `/privacy` `/terms` `*` | Legal / NotFound | everyone | — |
| `/login` `/register` `/forgot-password` `/reset-password` | Account screens | guests (signed-in → dashboard) | `/v1/auth/*` |
| `/access-denied` | AccessDenied | anyone bounced by guard | — |
| `/dashboard` | Dashboard | all roles (tiles gated) | rankings, events, announcements, notifications, students-count\*, reports\*, users-pending^ |
| `/students` | Students | staff roles (policy-scoped) | `/v1/students` CRUD |
| `/houses` | Houses | all | `/v1/houses` |
| `/events` | Events | all; staff manage | `/v1/events` + status + qr-token |
| `/attendance` | Attendance | role-scoped; staff write | `/v1/events/{id}/attendance[/summary]`, verify-adjacent |
| `/check-in` | CheckIn | **students only** | `/v1/attendance/verify`, `/v1/events` |
| `/rankings` | Rankings | all | `/v1/rankings` |
| `/points` | Points | all; staff award; admin rules | `/v1/point-awards[/void]`, `/v1/point-rules` |
| `/announcements` | Announcements | all; staff author | `/v1/announcements[/publish|/archive]` |
| `/notifications` | Notifications | own inbox | `/v1/notifications[/mark-all-read]` |
| `/reports` | Reports | admin, officer, faculty | `/v1/reports/membership|attendance` |
| `/audit-logs` | AuditLogs | admin | `/v1/audit-logs` |
| `/users` | Users | admin | `/v1/users` lifecycle set |

\* gated by `canViewStudents` / `canViewReports`; ^ admin only.

---

## 6. Design Language Notes Current to the Pages

> Items 1 to 6 describe the replaced "House Banner" look (see §1.4).

1. **The theme is "House Banner" (§1.4): one light system, no dark mode.** Paper ground, white panes, CISC green as the institutional voice, and the three house primaries as the only saturated colour in the app. The one deliberate dark surface is `--ink-deep` on the landing hero CTA band, plus scrims/backdrops; text there is written as `text-white`, never as a dark ink token.
2. **The house ribbon is the recurring signature** — `HouseRibbon`, Java → Python → Perl in that order everywhere it appears. It crowns the shell, the drawer, the account menu, the auth card, the leader banners and the landing eyebrow.
3. **Crests get a plate whenever the ground is not paper.** The transparent WebP cut-out is dark line-work, so on a house-primary banner it is mounted on `bg-tile-light`; the original JPEG-in-SVG art is never blended away (`logo-branding.md` §2).
4. **House identity on a surface is a wash, not a paint-over** — `lineClass` + `washClass` for panels, `colorVar` only for hairlines, dots, share bars, chart series and the rank badge, always beside the house name.
5. **Every comparative number gets a share bar** scaled to the row max (standings, membership, attendance rates) — width transitions use `ease-quint`; bars are `aria-hidden` with the figure printed as text.
6. **Micro-labels** (10–11px mono uppercase, `text-ink-subtle`) head every section, filter count line and metadata row; `tabular` keeps all figures column-aligned.
7. **Mutation feedback is one banner, not toasts:** pages keep a single `banner` state rendered through the shared `Banner` — success auto-dismisses, errors stay put until dismissed or the next action — and the copy restates what the ledger/audit trail now guarantees ("the original row stays visible").
8. **Destructive verbs are honest:** Void (not delete), Correct (not edit), Suspend (not block), Archive (not remove) — the label matches the audited, reversible-by-design server semantic.
9. **Printing is a token swap, not a second theme:** `@media print` re-declares the semantic variables as a cooler, higher-contrast paper palette (and darkens `--warning`) and hides shell chrome, so the report screens print as ink-on-white without any duplicated markup or a separate print stylesheet per page.
