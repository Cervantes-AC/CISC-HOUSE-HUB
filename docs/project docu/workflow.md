# CISC House Hub — Development Workflow

**Status:** Planning draft  
**Applies to:** The whole team across backend, web, desktop, mobile, and documentation work.  
**Related documents:** `constraints.md`, `coding-standards.md`, `git-version-control.md`, `logo-branding.md`

# 1. Team Roles and Responsibilities

| **Role** | **Responsibility** |
|----------|--------------------|
| Project lead / adviser liaison | Confirms **[TO CONFIRM]** decisions, owns scope, approves releases. |
| Backend developer(s) | Laravel API, migrations, policies, services, audit logging, backend tests. |
| Frontend developer(s) | React web app (and desktop/mobile shells when started), typed API client, UI tests. |
| QA / documentation | Test plans, traceability matrix (Appendix A of `backend.md`), docs currency, UAT coordination. |

On a small team, people wear multiple hats — but a PR still needs **at least one reviewer who did not write it**.

# 2. Development Cycle

The project follows the ten implementation phases in `backend.md` §12. Within a phase, work iterates weekly:

1. **Plan** — pull the phase's work items into issues; each issue states requirement IDs (B/D/T codes) it satisfies.
2. **Branch** — create a git branch per the rules in `git-version-control.md`.
3. **Build** — code + tests together, following `coding-standards.md`.
4. **Review** — open a PR early (draft until ready); resolve review comments.
5. **Verify** — CI green: lint, type-check, tests, build; plus the "Definition of Done" checklist below.
6. **Merge** — squash-merge to `develop`; never merge to `main` directly.
7. **Demo/retro** — show working flows at the weekly sync; update docs for any decision changed.

# 3. Issue and Task Conventions

- One issue = one independently verifiable outcome ("Duplicate attendance is rejected with 409", not "Do attendance module").
- Required fields on every issue:
  - **Phase** (1–10 from the implementation plan)
  - **Requirement traceability** (e.g., T3, D1, B3)
  - **Acceptance criteria** — testable statements
  - **Labels**: `backend`, `web`, `desktop`, `mobile`, `db`, `docs`, `branding`, `bug`, `feature`, `chore`
- Blocked issues say what decision or which teammate unblocks them.

# 4. Definition of Ready (before coding starts)

- [ ] Acceptance criteria written and agreed.
- [ ] Affected API endpoints/screens identified.
- [ ] DB impact known (migration needed or not).
- [ ] No unresolved **[TO CONFIRM]** dependency that would change the design.

# 5. Definition of Done (before merge)

- [ ] Code meets `coding-standards.md` (Pint/ESLint/Prettier clean).
- [ ] Unit/feature tests added or updated; negative authorization tests included for any new protected endpoint.
- [ ] OpenAPI regenerated and web types regenerated — no manual edits to generated files.
- [ ] Migration runs cleanly forward **and** rolls back.
- [ ] Audit logging considered: if the change touches a critical administrative action, a log entry is produced and tested.
- [ ] UI change: loading/empty/error/success states present, keyboard usable, 360 px width checked.
- [ ] Branding rules respected if any logo/color was touched (`logo-branding.md`).
- [ ] Docs updated when behavior, schema, or a decision changed.
- [ ] CI pipeline green; reviewer approval obtained.

# 6. Code Review Workflow

- PR size target: under ~400 changed lines; split larger work.
- Reviewer checklist:
  1. Does it enforce authorization server-side (not just hidden UI)?
  2. Validated input only; no mass assignment?
  3. Transactions where multi-step integrity matters?
  4. Constraint-safe (one active assignment, unique attendance, ledger-only point edits)?
  5. Tests actually assert behavior, not implementation details?
  6. Naming and structure per `coding-standards.md`?
- Reviewers respond within 1 working day **[TO CONFIRM SLA]**; author resolves every comment (fix or explicit reply).

# 7. Testing and CI Workflow

CI gates per PR (mirrors `web.md` §10 "CI quality gates"):

| **Stage** | **Backend** | **Web** |
|-----------|-------------|---------|
| Static | Pint check, PHPStan level ≥ 5 **[TO CONFIRM level]** | ESLint, `tsc --noEmit` |
| Tests | PHPUnit/Pest unit + feature (Postgres service container) | Vitest + Testing Library |
| Contract | Scramble OpenAPI generation succeeds | Type generation from OpenAPI up to date |
| Build | `composer install --no-dev` / docker build | Vite production build |
| E2E (develop/main only) | — | Playwright smoke; axe accessibility checks |

- Feature branches run static+tests; `develop` and `main` merges run the full suite including E2E.
- A broken `develop` build is triaged before new features merge.

# 8. Local Environment Workflow

1. Clone repo, copy `.env.example` → `.env` (never commit `.env`).
2. `docker compose up` — Postgres, Laravel, Nginx-served React, (queue/scheduler when enabled).
3. Run migrations + seeders (`php artisan migrate --seed`) — seed includes the three houses with brand data.
4. Regenerate API types after pulling backend changes.
5. Run tests locally before pushing; do not push red on purpose.

# 9. Documentation Workflow

- Planning docs (`backend docu/`, `web docu/`, `desktop docu/`, `mobile docu/`) are updated as decisions get confirmed: replace **[TO CONFIRM]** with the decision + date + who confirmed.
- Project-level standards (`project docu/`) change only via PR reviewed by the project lead.
- Requirement-to-test traceability (Appendix A of `backend.md`) is extended whenever a new requirement area ships.

# 10. Release Workflow (to `main`)

1. Feature freeze for the release; all target PRs merged to `develop`.
2. Bump version tag (`v0.x.y` — see `git-version-control.md` §6).
3. Run full CI + UAT scripts on a staging build of `develop`.
4. `develop` → `main` PR; verify release checklist: migrations tested, backups available, secrets rotated out of any shared channel, known issues listed.
5. Tag `main`; deploy Docker images; verify health checks; announce in team channel with release notes generated from merged PR titles.
6. Hotfix flow (urgent production fix): `hotfix/<name>` branched from `main`, reviewed, merged to **both** `main` and `develop`, tagged with a patch bump.

# 11. Communication and Cadence

| **Event** | **Purpose** |
|-----------|-------------|
| Weekly sync | Phase progress, blockers, decisions to escalate to adviser. |
| Async | Issues/PR comments are the system of record; chat conclusions must be written back to the issue that matters. |
| Decision log | Any confirmed **[TO CONFIRM]** item gets recorded in the relevant doc with date and approver. |
