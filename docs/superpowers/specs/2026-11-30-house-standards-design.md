# House Standards: one premium design for web, desktop and mobile

**Status:** direction approved on 2026-11-30 from mock-ups
**Replaces:** [2026-11-30-unified-house-banner-design.md](2026-11-30-unified-house-banner-design.md), which kept the old web design as the standard.

## Intent

CISC Hub runs a competition between three college houses: students belong to a house, attend events, and the houses earn points. The design makes that competition visible. All three apps should read as one product built for this, not as an admin template.

## Goals

- One identity across web, desktop and mobile, with layouts suited to each.
- Each module gets a layout that fits its job.
- Every existing feature keeps working. Only real API data is shown.
- WCAG AA text contrast, visible keyboard focus, reduced motion respected.

## Not goals and failure

No new features, endpoints, database changes, permission changes or dark mode. It has failed if a working action stops working, a dashboard shows a number the API did not provide, a role sees a panel for data it may not read, or a house is identified by colour alone.

## Approaches considered

| Approach | Trade-off |
|---|---|
| Keep the old "House Banner" look everywhere | Least work; judged too generic by the owner's new brief. |
| **House Standards (chosen)** | A distinct identity built from the houses themselves. Every screen on three apps must be revisited. |
| Adopt a component library | Fast, but produces the template look the brief rejects, and adds large dependencies. |

Build approach: each app keeps its own theme file, checked against the web by tests, as before.

## Identity

**The memorable thing:** the *house standards*. Three hanging banners on a gold rail, each with its crest on a light plate, name and points. **Banner length is proportional to points** (longest = leader). Equal points give equal length and say "tied". Everything else stays quiet.

### Colour

| Token | Value | Use |
|---|---|---|
| field, field-2 | `#0e2a1c`, `#163c29` | Navigation and the live-event panel |
| field-ink, field-dim | `#e9f1ea`, `#9fb7a7` | Text on field |
| cisc-green | `#1b6b3a` | Primary actions, links, focus |
| cisc-yellow | `#f5b800` | Highlight fills only (active navigation mark, action on field). Never text on light |
| ground, surface, sunk | `#eef1ed`, `#ffffff`, `#f6f8f5` | Page, panels, insets |
| rule, rule-strong | `#d5ddd4`, `#bcc8bd` | Dividers and control borders |
| ink, ink-2, ink-3 | `#111a14`, `#4d5b51`, `#5b695f` | Text hierarchy |
| danger | `#b3261e` | Errors, deductions, destructive actions |
| caution, caution-wash | `#7a5000`, `#fdf3d9` | Pending, ongoing, pinned |

House colours and their gold accents are unchanged (`logo-branding.md` §4). The official logos are never recoloured; on field, the CISC logo sits on a white tile.

### Type

Bricolage Grotesque (headings, scores) and Source Sans 3 (everything else), both OFL, **bundled with each app**: no font service is contacted. Tabular figures. Sentence case everywhere. No small all-caps or monospace labels above headings. Monospace only for codes and identifiers.

Scale: page title 36/1.05 (web, desktop), 28 (mobile); section 19; body 15-16; supporting 14; smallest 13.

### Shape, space, depth, motion

- Corners: 6 px controls, 10 px panels, full only for status marks and avatars.
- Space: 4, 8, 12, 16, 22, 32.
- Depth: panels use a 1 px rule and no shadow. Shadows only for floating layers (menus, dialogs).
- Panels group related content. A list or table is not wrapped in a card per row.
- Motion: one orchestrated moment, the standards unfurling on the dashboard. Otherwise only responses to actions. All motion off under reduced motion.
- Icons: Lucide.

## Module layouts

| Module | Layout |
|---|---|
| Navigation | Field-green sidebar grouped Overview, Records, Communication, Administration; active item marked by a gold bar |
| Dashboard | Headline states the standing (including ties). Standards; live event; upcoming agenda; turnout split; latest point entries. Panels appear only for roles that may read their data |
| Rankings | Large standards, then the ranked table with ledger access |
| Students, Users | Compact registry: toolbar, dense rows, row actions |
| Houses | One full-width house section per house with crest, motto, figures and actions |
| Events | Agenda grouped by month with live events first |
| Attendance | Event list to choose from, then totals by house and the record list |
| Points, Audit logs | Dated ledger with signed amounts or actions |
| Announcements | Reading column |
| Reports | Chart first, table below |
| Notifications | Inbox list with unread marks |
| Check-in | One focused task: event, code, location |
| Public and account pages | Field-green hero with the standards; account forms beside a field panel |

**Ties:** wherever a leader is named, houses sharing rank 1 are all named.

## Platforms

- **Web:** responsive; sidebar becomes a drawer on small screens.
- **Desktop:** same identity, denser, keyboard-friendly, resizable from 720 x 540.
- **Mobile:** light ground, the member's own standard on Home, an event "ticket" with the check-in action, bottom tabs, 44 pt targets, text scaling left on.

## Checks

Existing tests on all four codebases pass; tests that name changed headings are updated without dropping behaviour assertions. New tests cover the tie wording, banner proportions and token parity. Web Playwright with its accessibility scans passes. Web and desktop screens are captured and reviewed one by one against the test database. Mobile is reviewed on a phone by the owner.
