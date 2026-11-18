# CISC House Hub — Frontend Web: Design, UX/UI & Logic

**Scope:** the React web client in `frontend/web/` and how it talks to the Laravel backend in `backend/`.
**Status:** implementation reference (describes the code as it exists today).
**Related docs:** `docs/web docu/web.md` (planning), `docs/backend docu/backend.md`, `docs/project docu/logo-branding.md`, `docs/project docu/coding-standards.md`, `docs/security-checklist.md`.

---

## 1. Overview

The web frontend is a single-page application (SPA) for the CISC House Management System. It serves three audiences from one bundle:

1. **Guests** — a public marketing/landing page with house identity and standings only (no student-derived data).
2. **Authenticated users** — the application shell (sidebar + topbar) with dashboards, rosters, events, attendance, points, announcements and notifications.
3. **Staff and admins** — role-gated surfaces: reports (officer+), audit logs and user management (admin only).

### 1.1 Tech stack

| Concern | Choice |
|---|---|
| Framework | React 19 + TypeScript (strict) |
| Build / dev server | Vite 6 (`@` alias → `src/`, Tailwind plugin) |
| Styling | Tailwind CSS v4 with CSS design tokens (no config file — `@theme inline` in `index.css`) |
| Server state | TanStack React Query v5 |
| Routing | React Router v7 (declarative, lazy routes) |
| API client | `openapi-fetch` typed from a generated `schema.d.ts` (openapi-typescript ← Scramble's `backend/api.json`) |
| Forms / validation | react-hook-form + Zod |
| Animation | `motion` (Framer Motion successor), one shared variant system |
| Charts | Recharts (single charting library for the app) |
| Icons | lucide-react |
| Testing | Vitest + Testing Library (unit), Playwright + axe-core (e2e/a11y) |

### 1.2 Build scripts (`frontend/web/package.json`)

```
npm run dev            # Vite dev server on :5173 (proxies /api + /sanctum → Laravel :8000)
npm run build          # tsc -b && vite build
npm run typecheck      # tsc -b only
npm run lint / format  # ESLint 9 flat config / Prettier
npm run test           # vitest run
npm run test:e2e       # playwright test
npm run generate:api   # openapi-typescript ../../backend/api.json -o src/api/schema.d.ts
```

`generate:api` is the contract-sync step: regenerate the OpenAPI document from the backend (Scramble), then regenerate `schema.d.ts`. All typed route paths (`/v1/...`) come from that file, so a backend route/signature change surfaces as a TypeScript error in the client.

---

## 2. Source Architecture

```
frontend/web/src/
├── App.tsx                  # Providers: ErrorBoundary → QueryClient → MotionConfig → Router
├── main.tsx                 # React root
├── api/
│   ├── client.ts            # openapi-fetch client + Sanctum CSRF handling
│   └── schema.d.ts          # GENERATED — typed paths from backend/api.json
├── components/
│   ├── AppLayout.tsx        # Authenticated shell: sidebar nav registry, topbar, drawer
│   ├── AuthLayout.tsx       # Centered card shell for login/register/reset screens
│   ├── PublicLayout.tsx     # Landing shell (navbar, skyline hero chrome, footer)
│   ├── ErrorBoundary.tsx    # Last-resort render error screen
│   └── ui/                  # Design-system primitives (Button, Surface, Table, Dialog,
│                            #   Field, DataState, Skeleton, Pagination, HouseMark, HouseBadge,
│                            #   StatValue, PageHeader, SectionLabel, Reveal, TiltPanel, …)
├── features/
│   ├── auth/                # AuthContext, AuthProvider (session logic), AuthPanel, schemas (Zod)
│   ├── notifications/api.ts # Notification summary queries (unread badge)
│   ├── public/api.ts        # Public landing data (houses + rankings, no auth)
│   ├── system/health.ts     # Backend health probe
│   └── users/api.ts         # Admin user-directory queries/mutations (RBAC UI)
├── lib/
│   ├── api.ts / api-types.ts# Legacy minimal fetch client + ApiError (pre-OpenAPI)
│   ├── branding.ts          # House names, crest asset paths, alt text, fallback colors
│   ├── format.ts            # Date/number formatting helpers
│   ├── motion.ts            # The one motion system (variants, durations, easing)
│   ├── roles.ts             # Role vocabulary + UI capability helpers
│   └── utils.ts             # cn() (clsx + tailwind-merge)
├── pages/                   # One screen per route (all lazy-loaded except static shells)
└── routes/
    ├── AppRoutes.tsx        # Route table + code-splitting
    └── ProtectedRoute.tsx   # Session + role guard
```

**Import convention:** every internal import uses the `@/` alias (`@/components/ui/Button`), never relative `../../` climbs.

**Layering rule:** pages compose `components/ui` primitives and call hooks from `features/*/api.ts`; `features` own the React Query keys and envelope casting; `lib` holds framework-agnostic helpers. No component imports `fetch` directly — all traffic goes through `api/client.ts`.

---

## 3. Frontend Design System (UI)

### 3.1 Design tokens (`src/index.css`)

Colors are declared once as CSS custom properties in three layers — primitives → semantics → Tailwind mapping — and components only ever use semantic utilities (`bg-primary`, `text-ink-subtle`, `border-line-strong`), never inline hex values.

- **System identity:** `--primary: #1b6b3a` (deep CISC green), `--cisc-yellow: #f5b800`.
- **House colors (fallbacks only):** `--house-java` (violet `#4c2a72`), `--house-python` (dark olive `#2e2a17`), `--house-perl` (maroon `#6b1220`), each with a gold-family `--house-*-accent`. The authoritative color is `houses.color_hex` from the API; tokens are used when the backend value is absent.
- **Surfaces & depth:** `--surface-1/2/3` page layers, `--line-strong`, `--ink-subtle` (micro-label ink tuned for 4.5:1 contrast), and three elevation shadows `--elev-1/2/3` plus a `--glow-primary` hero glow.
- **Typography:** system font stacks only (no webfont request → no layout shift); `--font-display` is tight-tracked (-0.025em) via a base layer rule on `h1–h3`.
- **Motion tokens:** `--ease-quint`, `--ease-soft`, `--dur-fast/base/slow` — mirrored in JS by `lib/motion.ts` so CSS hovers and JS reveals share one timing language.
- **Radii:** `--radius` (0.5rem), `--radius-panel` (1rem), `--radius-hero` (1.75rem).
- **Dark theme:** a full `.dark` token block exists; there is currently **no theme toggle** in the UI (light is the shipped mode).

### 3.2 Decorative layers

`@layer components` defines atmosphere utilities used by the landing page and hero panels — all purely decorative and rendered `aria-hidden` behind content:

- `.tex-grid` (hairline grid), `.tex-grain` (SVG fractal-noise texture at 5% opacity), `.tex-aurora` (radial light pools tinted with house colors + primary green), `.mask-fade-b` (bottom fade mask).
- `.skeleton` — shimmering loading placeholder driven by `--animate-shimmer`.
- `.tabular` — `tabular-nums` so figures in tables and standings align vertically.

### 3.3 House branding (`src/lib/branding.ts`)

Single module exporting `SYSTEM_BRANDING` (name, logo path, alt text) and `HOUSE_BRANDING` (per house: slug, name, crest paths, alt text, fallback color class/CSS vars). Components import from here exclusively.

- Crest art lives in `assets/images/` (source of truth) and is copied into `frontend/web/public/branding/` at build time.
- The source crest SVGs are JPEG artwork with an opaque white background; `crestCutout` (`/branding/house-*-crest.webp`) is the transparent derivative generated by `scripts/make-crest-cutouts.mjs` and used whenever a crest sits directly on a surface.
- `HouseMark` renders the crest image (never a letter monogram); `houseBrand(name)` fuzzy-matches API house names ("Java", "Java House") to brand metadata.

### 3.4 Motion (`src/lib/motion.ts`)

One exported variant vocabulary: `fadeUp`, `fadeIn`, `scaleIn`, `stagger()` + `listItem`, shared `EASE_QUINT` and `DUR` values, and a common `VIEWPORT` scroll-reveal config (fire once, −64px margin). `MotionConfig reducedMotion="user"` in `App.tsx` makes the whole app honor the OS setting without per-component checks, backed by a global `prefers-reduced-motion` CSS override in `index.css`.

---

## 4. UX Design

### 4.1 Navigation model

`AppLayout.tsx` owns a declarative **nav registry** — sections (*Overview / Records / Communication / Administration*) of `{to, label, icon, roles?}` items:

- Items with a `roles` list are only rendered for those roles (e.g., Students mirrors `StudentPolicy::viewAny`: admin, house_officer, faculty; Audit Logs and User Accounts are admin-only).
- The page title in the topbar is derived from the same registry, so nav, titles, and route guards share one source.
- Mobile: the nav collapses into a drawer that closes on navigation and Escape and locks background scroll.
- The bell icon shows an **unread notification count** from `useNotificationSummary()` (React Query, polled into the shell).

### 4.2 User journeys

| Journey | Path |
|---|---|
| Guest → info | Landing (hero, house skyline, standings) → footer legal pages (privacy / terms) → Login / Register |
| New user | Register → server holds the account as **pending** → admin approves → first login |
| Returning user | Login → session restored on refresh via `/v1/auth/me` → Dashboard |
| Forgot password | Forgot-password (email) → tokenized reset link → Reset-password → Login |
| Officer workflow | Events → generate rotating QR → Attendance screen (per-event summary, manual record) → Points ledger → Reports |
| Student workflow | Dashboard → own house rankings/points → event check-in by QR → announcements & notifications |
| Admin workflow | Users (approve/reject/suspend/reactivate, role & house assignment) → Students/Houses CRUD → Audit Logs |

Failed or blocked access never dies silently: role mismatches land on `/access-denied` (with the requested path remembered so login returns there), unknown URLs render `NotFoundPage` inside the public shell, and render crashes hit the `ErrorBoundary`.

### 4.3 Data-state UX

Every server-driven screen handles the four states explicitly through shared primitives:

- **Loading:** `Skeleton` blocks / `RouteFallback` while lazy chunks resolve.
- **Empty & error:** `DataState` renders a consistent empty/error/retry UI.
- **Mutations:** optimistic-free flow — invalidate, refetch, and surface a success/error banner; Laravel validation `errors` objects are flattened into one readable sentence (`describeUserError` / `errMessage` helpers).
- **Numbers:** `StatValue` + `.tabular` for dashboards and standings tables.

### 4.4 Accessibility

- Global `:focus-visible` ring (2px `--ring`, offset 2px) — keyboard-visible focus everywhere.
- Decorative textures are `aria-hidden`; loading states use `role="status"` + `aria-live="polite"`.
- Contrast budgeted at small type sizes (`--ink-subtle` cleared 4.5:1 on both surface tiers).
- Reduced motion honored at both CSS and JS layers.
- Playwright e2e suite runs axe-core scans; form fields go through `Field` (label + error association) and buttons through `Button` variants.

---

## 5. Frontend Logic

### 5.1 App composition (`App.tsx`)

Provider nesting order is deliberate: `ErrorBoundary` (outermost, catches render crashes) → `QueryClientProvider` (one shared cache: `staleTime` 60s, 2 retries, no refetch-on-focus) → `MotionConfig(reducedMotion="user")` → `BrowserRouter` → `AppRoutes` (which wraps everything in `AuthProvider`).

### 5.2 Routing & code splitting (`routes/AppRoutes.tsx`)

Three route trees:

1. **Public** (`PublicLayout`): `/` landing, `/privacy`, `/terms`, `*` → NotFound.
2. **Account** (`AuthLayout`): `/login`, `/register`, `/forgot-password`, `/reset-password`, `/access-denied`.
3. **Protected app** (`ProtectedRoute` → `AppLayout`): `/dashboard`, `/students`, `/houses`, `/events`, `/attendance`, `/rankings`, `/points`, `/announcements`, `/notifications`, plus nested role gates — `/reports` for `["admin","house_officer","faculty"]`, `/audit-logs` + `/users` for `["admin"]`, and `/check-in` (the student QR self check-in screen) for `["student"]`, mirroring `AttendancePolicy::checkIn`.

All authed/account screens are `React.lazy` imports so the landing page never downloads dashboard charts, roster forms or report tables. Vite additionally pins `manualChunks` (react, query, motion, charts, forms) for stable cacheable splits.

### 5.3 Session & auth state (`features/auth/`)

`AuthProvider` holds the only client-side session truth:

- **On mount:** `GET /v1/auth/me` restores the session (refresh/tab restore). A 401 simply means "guest" — normal on public pages — and never throws.
- **`login(email, password)`:** `POST /v1/auth/login`; 429 → friendly "too many attempts" message; on success **clears the React Query cache** (so no data from a previous session lingers) and sets `user`.
- **`logout()`:** `POST /v1/auth/logout` in a try/finally — local state, query cache and the CSRF flag are reset even if the server call fails.
- **`register()`:** returns the server's message ("an administrator must activate your account") — the client never pretends registration is self-activating.
- **`requestPasswordReset()` / `resetPassword()`:** thin wrappers; reset failures show "invalid or expired link".
- **Session expiry:** any `401` from a non-auth endpoint makes `api/client.ts` dispatch `SESSION_EXPIRED_EVENT` (`lib/session.ts`). The provider clears the user, the query cache and the CSRF flag, so the route guard returns the visitor to `/login` instead of every panel silently rendering its empty state.
- `useAuth()` exposes `{ user, loading, login, logout, register, … }`; `AuthContext` types `AuthUser` including `role` used by guards.

### 5.4 Route guarding (`routes/ProtectedRoute.tsx`)

While the session probe is running it renders a spinner ("Checking session…"). Unauthenticated → `Navigate` to `/login` carrying `state.from` (the intended destination, used by LoginPage to return the user). `state.from` includes the **query string**, because a venue QR opens `/check-in?event=…&token=…` and dropping it would strand a signed-out student on an empty form. Authenticated but wrong role → `/access-denied`. **This is UX convenience only — Laravel policies are the real authorization boundary**; hiding a button or route never grants or replaces server-side permission.

`lib/roles.ts` provides the UI capability vocabulary (`canViewReports`, `canViewStudents`, `isAdministrator`) kept in sync with the backend policies it mirrors.

### 5.5 API layer (`api/client.ts`)

A single `openapi-fetch` client typed by `schema.d.ts`:

- **Base URL:** `VITE_API_BASE_URL ?? ""` + `/api`. In dev it's same-origin because Vite proxies `/api` and `/sanctum` to Laravel at `127.0.0.1:8000`; in production Nginx forwards the same prefixes.
- **CSRF lifecycle (Sanctum SPA cookie auth):**
  1. Before the first state-changing request, `GET /sanctum/csrf-cookie` sets `XSRF-TOKEN` + session cookie.
  2. Every POST/PUT/PATCH/DELETE echoes the cookie as the `X-XSRF-TOKEN` header, with `credentials: "include"`.
  3. A `419` (rotated session/stale token) triggers **one** CSRF re-fetch and retry with a cloned request body; then the CSRF flag resets on logout.
- **Errors:** `openapi-fetch` returns `{ data, error, response }` — no exceptions for HTTP errors — so feature hooks decide per-call how to surface failures (envelope `message` + Laravel field `errors`). List hooks that render through `DataState` must `throw` on `error`; returning a fallback would present a failed request as "no records". React Query retries only network/5xx failures (`App.tsx`), never a 4xx that will fail identically on retry.
- `lib/api.ts` is the pre-OpenAPI minimal client retained for the legacy envelope/`ApiError` shapes; new code uses the typed client.

### 5.6 Server state (`features/*/api.ts`)

Each feature module wraps the typed client in React Query hooks with stable query-key conventions:

- Keys are hierarchical and filter-scoped: `["users", filters]`, `["events", "select", "attendance"]`, `["houses", "options"]` (dropdown data cached with a 5-minute `staleTime`).
- **Envelope casting:** Scramble emits paginated resources loosely, so hooks cast `{ data, meta }` bodies locally to interfaces that mirror the backend `*Resource::toArray()` shapes exactly (e.g., `UserRow` ↔ `UserResource`).
- **Mutations** (create/update/approve/suspend/void/publish/mark-read…) invalidate the affected query keys on success, so the tables refetch authoritative server state rather than trusting optimistic client guesses.
- **Cross-module invalidation:** a write in one module also moves aggregates rendered elsewhere — deactivating a student changes the membership totals, recording attendance changes the attendance report. Those aggregates live under a separate `["reports", …]` key namespace, so prefix-invalidating `["students"]` alone would leave the dashboard quoting stale numbers. Writes therefore go through `invalidateAfterWrite(queryClient, roots)` (`lib/invalidate.ts`), which invalidates every listed root in one call: a student edit passes `["students", "reports"]`, a point award passes `["point-awards", "rankings"]` (no report aggregates the ledger, so `["reports"]` is deliberately absent). Add a root to the list rather than sprinkling `invalidateQueries` next to the mutation.
- The sidebar's unread badge is its own lightweight query (`useNotificationSummary`, keyed `["notifications", "summary", perPage]`) shared by the whole shell. It is nested under the inbox prefix on purpose: marking a notification read invalidates `["notifications"]` once, which refreshes both the inbox page and that badge — no hand-patched cache, so the count can never drift from the server's `unread_count`.

### 5.7 Forms & validation

`features/auth/schemas.ts` defines Zod schemas shared with react-hook-form via `@hookform/resolvers` — client validation is a fast convenience layer; the backend FormRequest rules are the authoritative copy. Server-side validation failures (422 with `errors: Record<string, string[]>`) are flattened into the form's error banner.

### 5.8 Environment

| Variable | Purpose |
|---|---|
| `VITE_API_BASE_URL` | API origin prefix (empty = same origin; placeholder-only in `.env.example`) |

Remember: every `VITE_*` value is embedded in the public bundle — no secrets go here, ever.

---

## 6. Backend Logic (what the frontend depends on)

The Laravel 11 API (`backend/`, `/api/v1/*`) is the system of record. The web client relies on these behaviors:

### 6.1 Authentication & authorization

- **Sanctum SPA cookie sessions** (guard `web`, session driver) — no bearer tokens in the browser; stateless `auth:sanctum` fallbacks exist for other clients (desktop/mobile use token auth).
- **Rate limiters** on `login`, `register`, `password-reset`, `check-in`, `user-admin` — the client must keep handling 429s with human messages.
- **`active` middleware:** suspended/deactivated users are rejected even with a valid session.
- **Policies are the boundary:** every resource route passes through role checks (`StudentPolicy`, `EventPolicy`, `UserPolicy`, …). UI hiding in `roles.ts`/nav registry *mirrors* policies but never replaces them.
- Registration lands as **pending**; admin approval (audited) is required before first login.

### 6.2 Response envelope

JSON:15 convention used app-wide — success payloads wrap resources (`{ data: … }`, paginated responses add `meta`), errors return `{ message, errors? }`. Resources (`Http/Resources/*`) fix the field shape the frontend interfaces copy.

### 6.3 Domain write patterns the client sees

- **Transactional writes + audit logs:** house assignments/transfers, attendance record/correction, point award/void, user lifecycle changes each run in a DB transaction that also writes an `AuditLog` row; point ledger entries and assignment history are append-only (void, never delete/edit) — which is why the UIs expose "void"/"correct" transitions instead of editing rows.
- **QR check-in:** staff display a **rotating token** as a scannable QR (`GET /v1/events/{id}/qr-token`, rendered with `qrcode.react` and encoding a `/check-in` deep link that carries the token); students open that link (or enter the code) and submit it with their device location to `POST /v1/attendance/verify` (rate-limited `check-in`). Freshness, geofence distance, GPS accuracy, eligibility and duplication are all decided server-side; the client never mints an authoritative token. Each rejection reason (`duplicate` → 409, the rest → 422, message `Check-in rejected: {reason}`) is mapped to student-facing copy in `features/attendance/api.ts`. **Limitation:** failures are recorded in `AttendanceAttempt` rows, but there is no read endpoint exposing attempt history, so the web UI surfaces per-attempt feedback inline rather than a history list.
- **Rankings** are read from a derived view the point ledger feeds; both the public landing endpoint (`/v1/public/rankings`) and authed `/v1/rankings` read the same source.
- **Notifications** are fan-out inside the publish transactions (event reminders via scheduled `SendEventReminders` command); the inbox is hard-scoped to the caller.
- **Reports** are bounded aggregates, with house officers auto-scoped to their own house.

### 6.4 Public API surface (guests)

`GET /api/v1/health`, `GET /api/v1/public/houses`, `GET /api/v1/public/rankings` — approved scope is house identity and standings only; nothing student-derived is exposed without a session.

---

## 7. Testing Strategy

| Layer | Tooling | Location |
|---|---|---|
| Unit/component | Vitest + Testing Library + jsdom | `src/test/*.test.tsx` (nav behavior, core screens, auth forms, users page, data states) |
| E2E + a11y | Playwright with `@axe-core/playwright` scans | `e2e/smoke.spec.ts` (public pages, auth, shell), `e2e/admin.spec.ts` (audit filters, inbox filter, account dialog, guards, mobile overflow) |
| Type safety | `tsc -b` over app **and** e2e sources | CI/build |
| API contract | `api.json` (Scramble) → `openapi-typescript` regeneration; drift = compile error | `npm run generate:api` |

Run all: `npm run typecheck; npm run lint; npm run test; npm run build`, with the Laravel server up for e2e (`npm run test:e2e`).

**E2E prerequisites:** Vite dev server on `:5173` (its `/api` + `/sanctum` proxy carries the Laravel session — `vite preview` has no proxy, so preview builds cannot run e2e unmodified) and the seeded administrator `admin@cischouse.test` / `password`.

**Login rate limit shapes the suite:** `/v1/auth/login` allows five attempts per minute per email + IP (`AppServiceProvider`). Both specs share one seeded account, so a spec must sign in **once** — `admin.spec.ts` is deliberately a single test covering every admin surface for exactly this reason. Adding a second sign-in to either file makes the suite fail on throttle, not on behaviour.

**Axe scans need settled colours:** `settleForScan()` forces `prefers-reduced-motion: reduce` and waits a beat before analysing. Axe reads computed colour, so a scan taken mid-fade reports the half-transparent blend as the background and invents contrast failures no settled page has.

---

## 8. Key Conventions Recap

1. Design tokens only — no inline hex in components; colors/paths/names come from `index.css` tokens and `lib/branding.ts`.
2. `@/` alias imports everywhere.
3. All HTTP through `api/client.ts` (typed paths, CSRF auto-handled, 419 auto-retried once).
4. React Query owns server state; mutations invalidate (via `invalidateAfterWrite`), never hand-patch caches.
5. UI role gating mirrors backend policies — and is documented as such at every guard.
6. Every server screen renders loading / empty / error states via shared primitives.
7. Motion uses `lib/motion.ts` variants only; reduced motion is global.
8. Regenerate `schema.d.ts` after any backend route/payload change; re-copy branding art (and `make-crest-cutouts.mjs`) after source-art changes.
