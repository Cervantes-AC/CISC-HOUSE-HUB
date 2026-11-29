# Unified House Banner Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Make the desktop and mobile apps look like the web app's "House Banner" design.

**Architecture:** Each app keeps its own theme file (`desktop/src/renderer/src/styles.css`, `mobile/src/theme.ts`), and a test in each compares it with `web/src/index.css`. Desktop keeps its class names and is restyled through them. Mobile screens move onto shared pieces in `components/ui.tsx`.

**Tech Stack:** Electron + React 19 + plain CSS; Expo / React Native; `lucide-react`, `lucide-react-native`; `node --test`.

**Spec:** [2026-11-30-unified-house-banner-design.md](../specs/2026-11-30-unified-house-banner-design.md)

## Global Constraints

- `frontend/web/src` does not change.
- No change to the API, database, sign-in or business rules. No new features, no dark mode.
- No existing behaviour assertion is removed. Keep desktop class names, accessible names, roles and form labels unless a task says otherwise.
- Colour values come from `frontend/web/src/index.css`. Logos are copied unchanged: never recoloured, cropped, stretched or rotated.
- A house is never shown by colour alone. Crests are 40 px or larger; smaller places use a dot and the name. A house that is not Java, Python or Perl shows its API colour, its name and no crest.
- Sign-in screens show the CISC logo and no house art.
- Ribbon order is Java `#4c2a72`, Python accent `#b8912f`, Perl `#6b1220`.
- Fonts: desktop uses the web's `--font-sans` and `--font-mono` stacks; mobile uses the system font.
- New packages: `lucide-react@^0.469.0` (desktop, same as web) and `lucide-react-native` with its current release (mobile). No others.
- Mobile touch targets are at least 44 points. The camera screen stays dark. The QR code stays black on white.
- Work on branch `redesign/house-banner`, created from `fix/integration-audit`. One commit per task, with the session's attribution line. Do not push.

## Review Focus

1. A very long name or email in the sidebar or a table: it truncates or wraps without pushing controls off screen. (Task 2)
2. A house added later, such as "Ruby": dot, API colour and name, with no broken image. (Tasks 3 and 6)
3. The smallest desktop window (720 x 540): navigation scrolls, sign-out stays reachable, tables scroll sideways. (Task 2)
4. The packaged desktop app under its Content-Security-Policy (`img-src 'self' data:`): logos and crests load from the build, with no remote or blocked files. (Tasks 1 and 3)
5. Large text on a phone (1.5x): buttons and tabs grow and their labels are not cut off. Do not turn font scaling off and do not give text containers a fixed height. (Task 6)

---

### Task 1: Desktop tokens, brand assets and parity test

**Files:**
- Create: `frontend/desktop/tests/design-tokens.test.cjs`, `frontend/desktop/src/renderer/src/assets/branding/` (copies of `cisc-logo.svg` and `house-{java,python,perl}-crest.webp` from `frontend/web/public/branding/`)
- Modify: `frontend/desktop/src/renderer/src/styles.css` (the `:root` block)

**Interfaces:**
- Produces: CSS variables with the web's names (`--background`, `--primary`, `--house-java-wash`, `--elev-2`, `--font-sans` and so on), plus `--radius-panel: 1.125rem` and `--radius-control: 0.75rem`.

- [ ] **Step 1: Write the failing tests.** Parse the first `:root { ... }` block of each stylesheet into a name-to-value map.
  - `desktop tokens match the web tokens`: every web variable whose value is a hex colour exists in desktop with an equal value (case-insensitive).
  - `font stacks match`: `--font-sans` and `--font-mono` are equal, and the desktop CSS contains neither `DM Sans` nor `Manrope`.
  - `text colour pairs meet WCAG AA`: contrast is at least 4.5 for `foreground/background`, `muted-foreground/background`, `muted-foreground/card`, `primary-foreground/primary`, `accent-foreground/accent`, `warning/warning-wash`, `destructive/card`, `ink-subtle/surface-2`.
  - `brand files are unchanged copies`: each file in `assets/branding/` is byte-identical to the web file of the same name.
- [ ] **Step 2:** Run `node --test tests/design-tokens.test.cjs` in `frontend/desktop`. Expected: FAIL (missing variables and files).
- [ ] **Step 3:** Copy the assets and replace the desktop `:root` with the web tokens.
- [ ] **Step 4:** Run `npm test` and `npm run typecheck`. Expected: all pass.
- [ ] **Step 5:** Commit `feat(desktop): adopt House Banner tokens and brand assets`.

### Task 2: Desktop shell and sign-in

**Files:**
- Create: `frontend/desktop/src/renderer/src/components/HouseRibbon.tsx`, `CiscLogo.tsx`
- Modify: `components/adminNavigation.ts`, `layouts/AdminWorkspace.tsx`, `layouts/AppLayout.tsx`, `pages/LoginPage.tsx`, `pages/WelcomePage.tsx`, `styles.css`, `package.json`
- Delete: `components/HouseMark.tsx` (after both pages use `CiscLogo`)
- Test: `frontend/desktop/tests/shell.test.cjs`; add `require.extensions` stubs in `tests/register-typescript.cjs` so `.svg` and `.webp` imports return the file name

**Interfaces:**
- Produces: `HouseRibbon(): JSX.Element` (`aria-hidden`, three spans); `CiscLogo({ size }: { size: number })` with alt `CISC House Hub logo`; `AdminNavigationItem` gains `group: "Overview" | "Records" | "Communication" | "Administration"` and `icon: LucideIcon`.

Navigation, in this order (as on web): Overview: Points. Records: Students, Houses, House assignments, Events, Attendance. Communication: Announcements. Administration: Reports, Audit Logs, User Accounts. Icons as on web: `Plus`, `Users`, `Home`, `Calendar`, `ClipboardList`, `Megaphone`, `BarChart3`, `ScrollText`, `UserCog`; `ArrowLeftRight` for assignments. The section shown first stays Students.

- [ ] **Step 1: Write the failing tests.**
  - `sidebar groups sections like the web`: with all permissions, group labels are `["Overview","Records","Communication","Administration"]` and `li` texts follow the order above.
  - `a group with no permitted section is hidden`: with `["students.view","reports.view"]`, labels are `["Records","Administration"]`.
  - `students is still the first section shown`: the button `Students` has `aria-current="page"`.
  - `sidebar and sign-in show the CISC logo`: one image named `CISC House Hub logo` in each; the sign-in card has no image whose name contains `crest`.
- [ ] **Step 2:** Run them. Expected: FAIL.
- [ ] **Step 3:** Build the shell to the spec: floating white sidebar (ribbon, logo, name, grouped navigation with the active row on `--accent` with a green inset ring, account and sign-out at the bottom), top bar with the section title, paper background with the web's four radial washes, ribbon-topped sign-in card, pill buttons (primary, secondary, ghost, danger) and `.control`-style inputs. Keep `-webkit-app-region` behaviour. Account text truncates with a `title` attribute; the navigation list scrolls while sign-out stays visible.
- [ ] **Step 4:** Run `npm test`, `npm run typecheck`, `npm run build`. Expected: all pass.
- [ ] **Step 5:** Capture the sign-in and Students screens at 1100 x 760 and 720 x 540, before (from `fix/integration-audit`) and after. Serve the renderer with Vite, stub `window.desktop` with sample data, and capture with the Playwright already installed in `frontend/web`. Keep the script and images in the scratchpad.
- [ ] **Step 6:** Commit `feat(desktop): House Banner shell and sign-in`.
- [ ] **Step 7: STOP.** Show the screenshots and wait for approval before Task 3.

### Task 3: Remaining desktop screens

**Files:**
- Create: `frontend/desktop/src/renderer/src/components/branding.ts`, `HouseBadge.tsx`
- Modify: `styles.css`, every file in `pages/`
- Test: `tests/design-tokens.test.cjs`, `tests/shell.test.cjs`

**Interfaces:**
- Produces: `houseBrand(name: string): { slug: "java" | "python" | "perl"; crest: string; crestAlt: string } | null` (matching rule as in web `lib/branding.ts`); `HouseBadge({ name, colorHex }: { name: string; colorHex?: string | null })`.

- [ ] **Step 1: Write the failing tests.**
  - `stylesheet uses tokens, not one-off colours`: outside the `:root` block, `styles.css` has no `#rgb` or `#rrggbb` literal.
  - `houseBrand matches API names`: `"Java"` and `"java house"` give slug `java`; `"Ruby"` gives `null`.
  - `an unknown house shows its name and colour without a crest`: `HouseBadge` for `Ruby`, `#aa0000` has the text `Ruby` and no image.
- [ ] **Step 2:** Run them. Expected: FAIL.
- [ ] **Step 3:** Restyle the existing classes: page header (monospace eyebrow, large medium title, muted description), cards, tables in the web's `Table` style with sideways scrolling, status pills (success, caution, error, neutral), banners, loading, empty and error states, dialogs and pagination. Use crests (40 px or more, with `crestAlt`) on house cards and rankings, and `HouseBadge` wherever a table names a house. Import images through Vite so the CSP allows them.
- [ ] **Step 4:** Run `npm test`, `npm run typecheck`, `npm run build`. Expected: pass. Check the built renderer references only local image files.
- [ ] **Step 5:** Capture every section at 1100 x 760 and review each image for clipped, overlapping or unstyled elements.
- [ ] **Step 6:** Commit `feat(desktop): restyle all administrator screens`.

### Task 4: Mobile tokens, assets and parity test

**Files:**
- Create: `frontend/mobile/tests/design-tokens.test.cjs`, `frontend/mobile/assets/branding/` (`cisc-logo.png` extracted from the base64 image inside `cisc-logo.svg`; the three crest `.webp` files)
- Modify: `frontend/mobile/src/theme.ts`

**Interfaces:**
- Produces, from `theme.ts` (no imports, so the test can load it):
  - `colors`: camelCase of the web names (`background`, `foreground`, `primary`, `primaryForeground`, `card`, `muted`, `mutedForeground`, `accent`, `accentForeground`, `destructive`, `warning`, `warningWash`, `warningLine`, `border`, `input`, `surface2`, `surface3`, `lineStrong`, `inkSubtle`, `inkDeep`, `ciscGreen`, `ciscYellow`, `houseJava`, `houseJavaWash`, `houseJavaLine`, `housePythonAccent` and the matching Python and Perl names).
  - `radius = { control: 12, panel: 18, pill: 999 }`, `space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24 }`.
  - `text`: styles `eyebrow`, `title`, `heading`, `body`, `muted`, `label`.
  - `houseTheme(name: string): { slug; color; wash; line } | null`.

- [ ] **Step 1: Write the failing tests:** `mobile colours match the web tokens` (each key equals the web value of the kebab-case name); the same AA pairs as Task 1; `the logo PNG is the image embedded in the SVG` (bytes equal the decoded base64); `crests are unchanged copies`; `houseTheme` cases as in Task 3.
- [ ] **Step 2:** Run `npm test` in `frontend/mobile`. Expected: FAIL.
- [ ] **Step 3:** Write `theme.ts` and the assets, and rename old colour keys (`bg`, `text`, `primaryText`, `danger`, `success`) at every use. `success` becomes `primary`.
- [ ] **Step 4:** Run `npm test` and `npm run typecheck`. Expected: pass.
- [ ] **Step 5:** Commit `feat(mobile): adopt House Banner tokens and brand assets`.

### Task 5: Mobile icons

**Files:** Modify `frontend/mobile/package.json`, `App.tsx`

- [ ] **Step 1:** Run `npx expo install lucide-react-native`. Expected: installs without peer-dependency errors.
- [ ] **Step 2:** Give the tabs icons (`Home`, `Calendar`, `QrCode`, `Bell`) with labels kept. The active tab uses `accent` behind a `primary` icon and label. Keep `accessibilityRole` and selected state. Add the ribbon on the tab bar's top edge.
- [ ] **Step 3:** Run `npm run typecheck` and `npx expo export --platform android --output-dir <scratchpad>`. Expected: pass and `android bundles (1)`.
- [ ] **Step 4:** Commit `feat(mobile): tab bar in the House Banner style`.

### Task 6: Mobile shared pieces

**Files:** Modify `frontend/mobile/src/components/ui.tsx`

**Interfaces:**
- Produces:
  - `Button({ label, onPress, variant = 'primary', disabled, busy }: { label: string; onPress: () => void; variant?: 'primary' | 'secondary' | 'ghost' | 'danger'; disabled?: boolean; busy?: boolean })`
  - `Input = forwardRef<TextInput, TextInputProps & { label: string }>` (visible label, used as the accessibility label)
  - `PageHeader({ title, eyebrow, description })`, `HouseRibbon()`, `CiscLogo({ size })`, `HouseCrest({ name, size = 56 })` (returns `null` for an unknown house), `HouseBadge({ name, colorHex })`, `StatusBadge({ label, tone }: { label: string; tone: 'ok' | 'warn' | 'error' | 'neutral' })`, `Banner({ tone, children }: { tone: 'ok' | 'err' | 'info'; children: ReactNode })`
  - `Card`, `Loading`, `ErrorState`, `EmptyState` keep their signatures. `Badge` is replaced by `StatusBadge`.

- [ ] **Step 1:** Implement the pieces with the web's shapes. Buttons use `minHeight: 44`, never `height`. Leave font scaling on.
- [ ] **Step 2:** Replace `Badge` at its call sites ("Happening now" `warn`, "Upcoming" `neutral`, "Check-in open" `ok`, "Check-in not open" `neutral`, "Pinned" `warn`).
- [ ] **Step 3:** Run `npm run typecheck` and `npm test`. Expected: pass. (No component test runner exists; Task 7's phone review covers the rendering.)
- [ ] **Step 4:** Commit `feat(mobile): shared House Banner components`.

### Task 7: Mobile screens

**Files:** Modify every file in `frontend/mobile/src/screens/`, `components/ManualEntry.tsx`

- [ ] **Step 1:** Move each screen onto the Task 6 pieces and `text` styles. Sign-in: logo and ribbon-topped card, no house art. Home: crest and house wash for the member's house, standings with dot and name. Check-in: dark camera screen, result screens in the shared style. Show QR: black-on-white QR in a card. Inbox: segmented control styled like the web's `Segmented`. Keep every message text, handler and accessibility prop.
- [ ] **Step 2:** Run `npm run typecheck`, `npm test`, and the Android export. Expected: pass.
- [ ] **Step 3:** Search `src` and `App.tsx` for hex literals outside `theme.ts`. Expected: only camera-screen and QR black and white.
- [ ] **Step 4:** Commit `feat(mobile): restyle all screens`.

### Task 8: App icons

**Files:** Replace `frontend/mobile/assets/{icon,splash-icon,favicon,android-icon-foreground,android-icon-background,android-icon-monochrome}.png` and the `android.adaptiveIcon.backgroundColor` in `app.json` (`#FFFFFF`); create `frontend/desktop/build/icon.png` (512 x 512).

- [ ] **Step 1:** Render the CISC logo, unchanged and centred, on a white rounded tile with Playwright. Android foreground: logo within the middle 66%, transparent around it. Android background: plain white. Remove `monochromeImage` from `app.json` and delete its file: a one-colour logo is not approved by the branding guide.
- [ ] **Step 2:** Open each image to check it, then run `npx expo config --type public` and `npm run build` in desktop. Expected: both succeed.
- [ ] **Step 3:** Check that `git check-ignore frontend/desktop/build/icon.png` prints nothing.
- [ ] **Step 4:** Commit `feat: CISC logo app and installer icons`.

### Task 9: Documentation and final check

**Files:** Modify `docs/project docu/logo-branding.md` (§6 and §8: the desktop and mobile copies are allowed and tests keep them identical), `docs/CROSS_PLATFORM_INTEGRATION.md` (Shared design), `docs/CHANGELOG.md`, `docs/TESTING_REPORT.md`, `docs/KNOWN_ISSUES.md`

- [ ] **Step 1:** Update the documents with what was run and what was not (mobile on a real device, installer).
- [ ] **Step 2:** Run `php artisan test` (backend), `npm test`, `npm run typecheck`, `npm run lint` (web), and desktop and mobile tests, type checks and builds. Expected: all pass. `git diff fix/integration-audit -- frontend/web backend` is empty.
- [ ] **Step 3:** Commit `docs: record the unified design`.
- [ ] **Step 4:** Give the user the phone checklist for Expo Go: sign-in, Home with a house, Events, Inbox, check-in camera and result, officer QR screen, and 1.5x text size.
