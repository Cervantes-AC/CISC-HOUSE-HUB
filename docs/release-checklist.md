# CISC House Hub — Release Checklist

> Phase 10 deliverable. Use before tagging a release candidate.

---

## 1. Code Quality

| # | Item | Status |
|---|------|--------|
| 1.1 | `tsc --noEmit` — 0 errors | ✅ |
| 1.2 | `npm run build` — production bundle compiles | ✅ |
| 1.3 | ESLint (`npx eslint src`) — 0 errors | ✅ |
| 1.4 | Vitest (`npm run test`) — all component tests pass | ✅ 27 tests / 8 files |
| 1.5 | Backend test suite (`php artisan test`) — 194 tests pass | ✅ 757 assertions |
| 1.6 | `php artisan pint` — formatting clean | ✅ |
| 1.7 | `npm run generate:api` regenerates `schema.d.ts` without drift | 🟡 run before release |

## 2. Security

| # | Item | Status |
|---|------|--------|
| 2.1 | Sanctum SPA cookie auth + CSRF (stateful domain configured) | ✅ |
| 2.2 | Rate limiter on login (5/min) and attendance check-in (10/min) | ✅ |
| 2.3 | All sensitive routes behind `auth:sanctum` + policy Gate | ✅ |
| 2.4 | Input validation on every FormRequest (max lengths, enum whitelist, bounds) | ✅ |
| 2.5 | SQL injection prevented (Eloquent parameterized queries only) | ✅ |
| 2.6 | XSS mitigated (React auto-escape; no `dangerouslySetInnerHTML`) | ✅ |
| 2.7 | Nginx security headers: CSP, X-Frame-Options, nosniff, Referrer-Policy | ✅ |
| 2.8 | HSTS ready (commented until TLS cert provisioned) | 🟡 pending TLS |
| 2.9 | `.env` secrets NOT committed (.gitignore verified) | ✅ |

## 3. Accessibility (WCAG 2.1 AA)

| # | Item | Status |
|---|------|--------|
| 3.1 | Skip-to-content link present in AppLayout | ✅ |
| 3.2 | Semantic landmarks: nav, main, complementary, banner, contentinfo | ✅ |
| 3.3 | All form inputs have visible labels or `aria-label` | ✅ |
| 3.4 | Error messages use `role="alert"` / `aria-live="assertive"` | ✅ |
| 3.5 | Loading states use `role="status"` / `aria-live="polite"` | ✅ |
| 3.6 | Focus-visible ring on all interactive elements | ✅ |
| 3.7 | `prefers-reduced-motion` respected globally | ✅ |
| 3.8 | axe-core scan passes on login + dashboard pages | 🟡 run `npm run test:e2e` with live backend |
| 3.9 | Color contrast ratio ≥ 4.5:1 for body text | ✅ (oklch tokens) |

## 4. Responsive / Cross-browser

| # | Item | Status |
|---|------|--------|
| 4.1 | Layout usable from 360 px (mobile) to 1920 px (desktop) | ✅ |
| 4.2 | Sidebar collapses to mobile header at `md` breakpoint | ✅ |
| 4.3 | Tables scroll horizontally at narrow widths | ✅ |
| 4.4 | Tested in Chromium (primary), Firefox (secondary) | 🟡 manual QA |

## 5. Deployment Infrastructure

| # | Item | Status |
|---|------|--------|
| 5.1 | `infra/docker-compose.yml` defines db/app/web services | ✅ |
| 5.2 | Multi-stage Dockerfile with config caching | ✅ |
| 5.3 | Named volume for PG data persistence | ✅ |
| 5.4 | Backup/restore runbook (`infra/backup-restore.md`) | ✅ |
| 5.5 | `.gitattributes` normalizes line endings (LF) | ✅ |
| 5.6 | `docker compose up` verified end-to-end | 🟡 Docker not installed locally |

## 6. E2E Smoke (Playwright)

| # | Scenario | Status |
|---|----------|--------|
| 6.1 | Unauthenticated → redirect /login | ⬜ `npm run test:e2e` |
| 6.2 | Login → Dashboard heading visible | ⬜ |
| 6.3 | Invalid credentials → error alert | ⬜ |
| 6.4 | Sidebar keyboard navigation (Tab → Skip-link) | ⬜ |
| 6.5 | axe zero violations (login + dashboard) | ⬜ |

## 7. Documentation

| # | Item | Status |
|---|------|--------|
| 7.1 | README status reflects Phases 1–10 | ✅ |
| 7.2 | Architecture doc current (all sections) | ✅ |
| 7.3 | API Guidelines up-to-date with all endpoints | ✅ |
| 7.4 | Security checklist reconciled | ✅ |
| 7.5 | Release checklist (this document) | ✅ |
| 7.6 | Release notes cover the behavior changes (D-06, D-12, D-15) | ✅ [`release-notes.md`](./release-notes.md) |

## 8. Known Issues / Deferred

| Issue | Severity | Plan |
|-------|----------|------|
| Scramble warnings: 2 endpoints lack FormRequest type inference | Low | Monitor; upstream issue |
| Full CRUD forms (create/edit/delete) for students, houses, events, announcements | Medium | Post-1.0 sprint |
| QR-code attendance scanning flow | Medium | Future mobile client |
| Pusher/WebSocket real-time notifications | Low | Future enhancement |

## 9. Sign-Off

| Role | Name | Date | Signature |
|------|------|------|-----------|
| Developer | | | |
| QA / UAT Lead | | | |
| Project Adviser | | | |

---

**Version:** 1.0.0-rc  
**Generated:** Phase 10 completion
