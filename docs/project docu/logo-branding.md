# CISC House Hub — Logo and Branding Guidelines

**Status:** Planning draft  
**Asset source of truth:** `assets/images/` (single copy committed once — see `git-version-control.md` §5 rule 4).  
**Related documents:** `constraints.md` §8, `coding-standards.md` §4.2

> All clients (web, desktop, mobile) and all documents draw from this one branding specification. Colors stored in the `houses.color_hex` column must match the values approved here.

# 1. Brand Inventory

| **Mark** | **File** | **Represents** | **Usage level** |
|----------|----------|----------------|-----------------|
| CISC House Hub logo | `assets/images/cisc_logo.svg` | The **system/product** as a whole (CISC = Computer Intelligence Student Circle green/yellow tech mark) | System brand |
| Java house crest | `assets/images/house_of_java.svg` | **House Java** only — purple shield, crowned coffee cup, "HOUSE of JAVA" banner | House brand |
| Python house crest | `assets/images/house_of_python.svg` | **House Python** only — bronze/black shield with golden serpent, "HOUSE OF PYTHON" banner | House brand |
| Perl house crest | `assets/images/house_of_perl.svg` | **House Perl** only — maroon circular seal, shield with camel, "House of Perl" banner | House brand |

# 2. The CISC Logo — System Branding

**Where it must appear:**

1. App shell header/sidebar of the web frontend (left of the product name "CISC House Hub"), and the equivalent position in desktop and mobile app titles.
2. Login and logout screens — the primary brand moment.
3. Favicon / app icon (centered on a white or light background tile; see §6).
4. Report headers and any exported document footer (once exports are approved).
5. README and the cover of formal project documentation.
6. Splash/welcome screen of desktop and mobile clients.

**Rules:**

- The CISC logo identifies the **system**, never an individual house. Do not tint it with house colors or pair it with a house banner as if it were house-branded.
- Use the supplied colors exactly (deep green, mid green, light green, golden yellow). No recoloring, no gradient overlays, no drop shadows, no rotation.
- Preserve aspect ratio; never stretch, crop interior elements, or rearrange the mark.
- Minimum display size: **24 px height** (favicon exception: 16×16 px using the simplified tile from §6). Below that, use the wordmark "CISC House Hub" alone.
- On dark surfaces, place the logo on a light rounded tile rather than recoloring it **[TO CONFIRM: an official one-color reversed variant may be requested from CISC; until then the tile treatment is mandatory]**.

# 3. House Logos — Java, Python, Perl

**Where each house mark must appear (only for its own house):**

1. House cards on the Houses page and dashboard standings.
2. House profile/detail screens and membership lists.
3. Event screens — next to each participating house in `event_houses` lists.
4. Rankings and report charts — as the series/legend identity alongside the house color.
5. House-targeted announcements — header avatar for the targeting house.
6. Mobile/desktop house selection flows (e.g., officer scoping).

**Rules:**

- A house logo is used **only** for its own house. Never mix (e.g., the Perl camel crest must not decorate a Java event).
- The crests contain banner text ("HOUSE of JAVA", etc.) — do not cover, crop, or clip the banners; the whole crest is the minimum display unit.
- These are detailed crest images: minimum display size **40 px** square for legibility; smaller UI (tables, chips) uses the house **color dot + name** instead of the image (see §5).
- Render at 1:1 aspect ratio inside a circular or squircle avatar frame with a subtle 1 px ring in the house color; do not apply filters (saturation, hue-rotate, sepia).
- The three crests share a heraldic style but differ in shape (shield/shield/circle). Do **not** force them into a common mask that cuts banner or ornament content; if a uniform silhouette is required, crop consistently to the crest body and provide the full image in the detail view.
- Language logos (Oracle Java cup, Python snakes, Perl camel) are used here strictly as **house identity art within an academic project**; keep attribution notes in this document and do not reuse them as product trademarks.

# 4. Color System

Derived from the supplied artwork. Web, desktop and mobile use the values below. They are still **[TO CONFIRM with adviser]**; the `houses.color_hex` seed must be set to the approved primary value per house.

| **Entity** | **Primary** | **Secondary / accent** | **Mood** |
|------------|-------------|------------------------|----------|
| CISC House Hub (system) | Deep green `#1B6B3A` (approx. from logo) | Golden yellow `#F5B800` (approx. from logo) | Growth, technology |
| House Java | Royal purple `#4C2A72` (approx.) | Antique gold `#C9A13B` (approx.) | Regal, energetic |
| House Python | Dark bronze-black `#2E2A17` (approx.) | Antique gold `#B8912F` (approx.) | Grounded, precise |
| House Perl | Deep maroon `#6B1220` (approx.) | Bright gold `#D4A72C` (approx.) | Bold, ceremonial |

Rules:

1. House colors are the **only** accent colors allowed in house-scoped UI (charts, badges, rings); system UI chrome stays on the CISC green/yellow-neutral palette.
2. Text on house-color backgrounds must meet WCAG AA contrast (Python's dark bronze and Perl maroon take **light** text; light surfaces take the dark variants).
3. Never introduce a fourth house color or restyle a house color for aesthetics.
4. Charts with all three houses use the three primaries in Java → Python → Perl order, consistently across every chart.

# 5. Combined Usage — System + House Contexts

- **Login screen:** CISC logo + product name only. No house imagery (the user's house is not yet known).
- **Dashboard:** CISC logo in the header; house crests appear in the standings cards.
- **House-scoped screens** (officer views): the house crest in the page header next to the house name, colored with that house's primary; the CISC logo remains in the global header only — do not place both marks side by side as co-equal brands.
- **Announcements:** crest avatar = targeting house; global announcements use the CISC logo as the author avatar.
- **Badges/tables/chips (small UI):** house color dot + short name ("Java"); the crest image is reserved for ≥ 40 px placements.

# 6. File and Format Standards

| **Need** | **Standard** |
|----------|--------------|
| Web UI images | **SVG is the supplied format and the one to use** — vector, transparent background, no off-white plate, safe on any surface. Raster exports (PNG/WebP at 2×) only where a target cannot render SVG **[TO PRODUCE]**. |
| Desktop and mobile images | Copies of the web's house crests (WebP) in `desktop/src/renderer/src/assets/branding/` and `mobile/assets/branding/`. Mobile also has `cisc-logo.png`, the exact image embedded in `cisc-logo.svg`. Tests fail if a copy differs from the web file. |
| Favicon / app icon | The web app links the SVG directly (`<link rel="icon" type="image/svg+xml">`). The mobile favicon is the unchanged CISC logo on a white tile. A 180 px apple-touch tile for web remains **[TO PRODUCE]**. |
| Desktop installer / window icon | `frontend/desktop/build/icon.png`, 512 px: the unchanged logo on a white rounded tile. electron-builder makes the platform formats from it. |
| Mobile app icon | In `frontend/mobile/assets/`: the logo on white, with the Android foreground kept inside the safe circle. There is no Android themed (one-colour) icon, because that would recolour the logo. |
| Naming in code | Copy into client asset folders at build time or reference the shared path; names: `cisc-logo.svg`, `house-java.svg`, `house-python.svg`, `house-perl.svg` (lowercase, hyphenated). The web client keeps its build-time copies in `frontend/web/public/branding/` and imports every path from `src/lib/branding.ts`. |
| Central tokens | Web frontend exposes one branding module (`src/lib/branding.ts`) plus theme tokens in `src/index.css`: `--cisc-green`, `--cisc-yellow`, `--house-java`, `--house-python`, `--house-perl` (and `--house-*-accent` for secondary house golds); components import from them — no inline hex values (`coding-standards.md` §4.2 rule 10). Desktop (`styles.css`) and mobile (`src/theme.ts`) keep copies of the same values; their tests compare them with the web file. |

# 7. Accessibility

- Alt text: CISC logo → `"CISC House Hub logo"`; house crests → `"House Java crest"`, `"House Python crest"`, `"House Perl crest"` (never the filename).
- Decorative repeats of a logo (e.g., pattern backgrounds) use empty `alt=""` and `aria-hidden`.
- House identity must never be conveyed by color alone — always pair color with the house name or crest.
- Crest images are detailed artwork: do not use them as icon-only buttons without an accessible name.

# 8. Prohibited Uses (quick reference)

| ❌ Never | Reason |
|----------|--------|
| Recolor or restyle any logo | Brand integrity; `constraints.md` §8 |
| Use a house crest for system branding or vice versa | Confuses product vs. house identity |
| Cross-assign crests/colors between houses | Misinformation in rankings and events |
| Stretch, rotate, add shadows/gradients, or crop crests | Distorts official marks |
| Place the CISC logo and a house crest as co-equal side-by-side brands | Hierarchy: system > house |
| Add logo copies that no test compares with `frontend/web/public/branding/` | A copy that can drift stops being the official mark |
| Hardcode house hex values in components | Breaks the central token system (§6) |
