# One look for web, desktop and mobile

**Status:** waiting for approval
**Date:** 2026-11-30

## Intent

Web, desktop and mobile should look like one product. The web design, "House Banner", is the standard (chosen on 2026-11-30). [logo-branding.md](../../project%20docu/logo-branding.md) already requires all three clients to follow one brand specification.

## Goals

- Desktop and mobile use the web's colours, type, shapes, buttons, inputs, cards, tables, status colours, loading, empty and error states, and wording for shared features.
- Both show the CISC logo and the house crests where the branding guide requires them.
- Each app keeps a layout that suits its device.
- Automated checks fail if the shared colours drift apart.

## Not goals

- No redesign of the web app. It is the reference and does not change.
- No new features. Gaps such as the desktop notification inbox stay as they are.
- No change to the API, the database, sign-in or business rules.
- No dark mode.

## It has failed if

- A feature that works today stops working.
- Desktop looks like a stretched phone screen, or mobile like a shrunken desktop.
- A logo is recoloured, cropped or stretched, or a house is shown by colour alone.

## Approaches

| | How | Trade-off |
|---|---|---|
| **1. Each app keeps its own theme file, checked against the web (chosen, pending approval)** | Copy the web tokens into desktop CSS and mobile TypeScript. A test reads `web/src/index.css` and fails on any difference. | Two copies, but no build changes. Same pattern as the desktop permission test. |
| 2. One shared design package | All three apps import the same token files. | A single source, but Metro, Vite and electron-vite must all load code from outside their own folders, and web would change too. |
| 3. Rebuild with the web's tooling | Add Tailwind to desktop and a Tailwind-like library to mobile, then port the web components. | Closest match, but rewrites every desktop screen and adds a large dependency to each app. Highest risk of breaking features. |

Approach 1 is recommended because it changes how the apps look without changing how they are built.

## The shared look

Source of truth: `frontend/web/src/index.css` and `frontend/web/src/components/ui/`.

| Element | Rule |
|---|---|
| Ground and ink | Paper `#f6f3ec`, ink `#14201b`, white cards, recessed `#faf8f3` and `#f2efe6` |
| System colour | CISC green `#1b6b3a` for main actions, active navigation, links and focus |
| House colours | Java, Python and Perl values from `index.css`, used for washes, dots and small fills, always with the name or crest |
| Status | Success uses green on `#e9f0e8`; caution `#8a5a00` on `#fdf4de`; error `#b3261e` |
| Signature | The three-colour house ribbon (Java, Python, Perl order) on navigation and sign-in cards |
| Shape | Pill buttons; inputs with 12 px corners; cards with 18 px corners; soft warm shadow |
| Buttons | Primary, secondary, ghost, danger |
| Type | System fonts, as on web. Page header: small monospace label, large medium-weight title, muted description |

## Desktop

- Restyle `styles.css` around the shared tokens. Keep the existing class names so screens and tests keep working. Replace the one-off colours with tokens.
- Remove the references to DM Sans and Manrope, which are never loaded.
- Shell: floating white sidebar with ribbon, CISC logo and name, then navigation grouped like the web (Records, Communication, Administration), with the same labels and icons, and the account and sign-out at the bottom. A top bar shows the page title. The desktop keeps only the sections it has today.
- Sign-in: ribbon-topped white card with the CISC logo. No house art, as the branding guide requires.
- Houses, rankings and house tags use crests (40 px or larger) or a dot with the name.
- Dense tables stay dense, in the web's table style.
- Change page markup only where a shared element needs it, such as page headers, badges and the logo.

## Mobile

- Grow `theme.ts` into the full token set: colours, spacing, corner sizes and text styles.
- Add shared pieces to `components/ui.tsx`: button (four variants), input, card, page header, ribbon, house badge, status badge, banner, and the existing loading, empty and error states. Screens use these instead of their own styles.
- Sign-in matches the web: logo, ribbon-topped card, no house art.
- Home shows the member's house crest and house wash.
- The bottom tab bar keeps its tabs, with icons added and the web's active-state style.
- The camera screen stays dark so the camera view is readable. The event QR code stays black on white so it scans.
- Touch targets are at least 44 points.

## Assets and new packages

- Logos and crests are copied from `frontend/web/public/branding/` into each app. This adds to the copies the branding guide counts, so the guide is updated to say so.
- Mobile needs a PNG of the CISC logo. It is extracted unchanged from the image embedded in `cisc-logo.svg`.
- App and installer icons are replaced with the CISC logo on a white tile.
- My choice, open to change: Lucide icons, the set the web uses, through `lucide-react` (desktop) and `lucide-react-native` (mobile).

## How it is checked

1. A parity test in desktop and in mobile compares their colour tokens with the web's.
2. The existing web, desktop, mobile and backend tests pass. Desktop tests that expect old labels are updated, and no behaviour assertion is removed.
3. Desktop and mobile type checks and builds pass, including the Android bundle.
4. Desktop screens are captured in a browser with sample data, before and after, for you to review.
5. Mobile cannot be captured on this computer without adding more packages. You review it on a phone with Expo Go.
6. Text contrast meets WCAG AA for the token pairs in use.

## Order of work

1. Shared tokens, assets and parity tests.
2. Desktop shell and sign-in. You review the screenshots before the rest of desktop.
3. Remaining desktop screens.
4. Mobile shared pieces, then screens.
5. Documentation.

## Left to the builder

Exact spacing, how narrow desktop windows reflow, which Lucide icon fits where the web has none, and how components are split inside each app.

## Constraint to settle first

About 60 changed files from the earlier audit are not committed. Commit them before the redesign starts, so the two sets of changes can be reviewed and undone separately.
