# House Standards Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans (chosen by the owner) to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Apply the approved House Standards design to web, desktop and mobile.

**Architecture:** The web is the source of the tokens (`web/src/index.css`). It keeps its existing token and component names, so shared components restyle most screens at once. Desktop and mobile copy the tokens and are held to them by tests.

**Tech Stack:** React, Tailwind 4, Vite (web); Electron and plain CSS (desktop); Expo (mobile); `@fontsource-variable/bricolage-grotesque`, `@fontsource-variable/source-sans-3`.

**Spec:** [2026-11-30-house-standards-design.md](../specs/2026-11-30-house-standards-design.md)

## Global Constraints

- No API, database, permission or business-rule change. No invented data.
- Keep accessible names, roles, form labels and routes. Do not drop a behaviour assertion.
- House colours and logos unchanged. A house is always named, never colour alone. Unknown houses get name and API colour, no crest.
- Fonts are bundled; no request to a font service.
- Branch `redesign/house-banner`. One commit per task. Do not push.

## Review Focus

1. Ties, three-way ties and all-zero standings: every leader named, no invented leader, no zero-height or broken banner. (Task 3)
2. Negative house totals: the banner keeps its minimum length and shows the signed number. (Task 3)
3. A role without report access (student): no empty or erroring panel on the dashboard. (Task 4)
4. A fourth house, or five: standards wrap and stay readable. (Task 3)
5. 360 px wide screens and 200% zoom: navigation, standards and tables stay usable. (Tasks 2, 4)

## Web

### Task 1: Tokens and type
**Files:** `web/src/index.css`, `web/src/main.tsx`, `web/package.json`; test `web/src/test/designTokens.test.ts`
- [ ] Failing test: `index.css` defines the spec's colour values (`--field`, `--ground` via `--background`, `--foreground`, `--primary`, `--cisc-yellow`, `--destructive`); `--font-sans` starts with `"Source Sans 3 Variable"`, `--font-display` with `"Bricolage Grotesque Variable"`; the spec's text pairs meet 4.5:1 (`foreground/background`, `muted-foreground/background`, `ink-subtle/surface-2`, `primary-foreground/primary`, `field-ink/field`, `field-dim/field`, `warning/warning-wash`, `destructive/card`).
- [ ] Install fonts, import them in `main.tsx`, retune the existing variables to the spec, add `--field*`, set `--radius` 0.375rem and `--radius-panel` 0.625rem, remove the page gradients, give `h1-h3` the display family.
- [ ] `npm test`, `typecheck`, `lint`, `build`. Commit.

### Task 2: Shell and shared components
**Files:** `components/AppLayout.tsx`, `components/ui/{PageHeader,SectionLabel,Surface,Button,Segmented,Table,HouseBadge,HouseRibbon,DataState}.tsx`
- [ ] Field-green sidebar and drawer with sentence-case groups and a gold active bar; logo on a white tile; slim top bar.
- [ ] `PageHeader` stops printing the eyebrow (keep the prop so callers compile, then remove it from callers). Panels: rule, no shadow, 10 px. Buttons 6 px. Table headers sentence case in the text family. `HouseBadge` becomes a house-coloured diamond and name.
- [ ] Existing tests and checks pass. Commit.

### Task 3: Standings logic and the house standards
**Files:** create `web/src/lib/standings.ts`, `web/src/components/HouseStandards.tsx`; modify `pages/RankingsPage.tsx`; tests `test/standings.test.ts`, `test/HouseStandards.test.tsx`
**Interfaces:** `standingsHeadline(rows: RankingRow[]): { title: string; detail: string }`; `leadersOf(rows): RankingRow[]`; `bannerRatio(points: number, rows): number` (0.6 to 1); `placeLabel(row, rows): string` ("First", "Tied first", "Third"); `HouseStandards({ rows, members }: { rows: RankingRow[]; members?: Record<number, number> })`.
- [ ] Failing tests: sole leader ("Java leads"), two-way tie ("Java and Python are tied for first", detail "195 points each. Perl is 25 behind."), three-way tie, all zero ("No points awarded yet"), empty list; ratios (leader 1, 170 of 195 between 0.6 and 1 and ordered, zero and negative 0.6); the component renders each house's name, points, place and crest, and no crest for "Ruby".
- [ ] Implement; Rankings uses the headline and standards and keeps its table, ledger buttons and export. Commit.

### Task 4: Dashboard
**Files:** `pages/DashboardPage.tsx`; tests as needed; `e2e/smoke.spec.ts` only if a name changed
- [ ] Headline from `standingsHeadline` with a visually hidden "Dashboard:" prefix; standards; live event panel (events with status ongoing); agenda; turnout split from the attendance report; latest point entries; existing announcements and notifications. Report panels only when `canViewReports(role)`. Quick actions only for roles that may use them. Unfurl animation, off under reduced motion.
- [ ] All web checks and Playwright pass. Capture screens as admin and student. Commit.
- [ ] **STOP: show screenshots.**

### Task 5: Records modules
- [ ] Students and Users registries; Houses sections; Events agenda by month with live first; Attendance event picker list. Capture each. Commit per module.

### Task 6: Remaining web screens
- [ ] Points and Audit ledgers, Announcements reading column, Reports chart-first, Notifications, Check-in, dialogs, empty, loading and error states, landing, account and legal pages. Capture each; fix clipping and overflow at 360, 768 and 1366 px. Playwright and axe pass. Commit.

## Desktop

### Task 7: Tokens, fonts, shell
- [ ] Point the parity test at the new web tokens (it already compares every hex variable; add `--font-display`). Bundle fonts (CSP allows only local files). Field sidebar and sign-in to match. Commit.

### Task 8: Desktop modules
- [ ] `lib` copy of the standings rules with the same tests; standards on Points; restyle every page by purpose; no hex outside `:root`; house badges and crests. Capture all sections at 1100 and 720 wide. Commit.

## Mobile

### Task 9: Tokens, fonts, components
- [ ] `theme.ts` with parity test; fonts through `expo-font` with the two OFL font files; logo PNG and crests; `components/ui.tsx` pieces (Button, Input, ScreenHeader, HouseStandard with `react-native-svg` for the swallowtail, HouseBadge, StatusBadge, Banner, Ticket); tab bar with icons (`lucide-react-native`). Standings tests as on web. Commit.

### Task 10: Mobile screens
- [ ] Home, sign-in, events, inbox, check-in, show code. Typecheck, tests, Android export. Commit.

## Finish

### Task 11: Icons, documents, final check
- [ ] App and installer icons (CISC logo, unchanged, on a white tile); update `logo-branding.md` §4 and §6, `docs/web docu/pages/design.md` theme section (mark replaced), changelog, testing report, known issues; run every suite; one whole-branch review; give the phone checklist.
