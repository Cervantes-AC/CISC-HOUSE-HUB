# CISC House Hub — Git Version Control Conventions

**Status:** Planning draft  
**Remote:** GitHub (single repository for backend, frontends, and docs — monorepo per `backend.md` §16) **[TO CONFIRM repo hosting account]**  
**Related documents:** `workflow.md`, `coding-standards.md`, `constraints.md`

# 1. Branching Model

```
main ────────●────────────●──────────●───────  production-ready, tagged
              \          / \        /
develop ───────●───●─────●───●──────●────────  integration branch
                 \     /
feature/… ────────●───●                       short-lived branches
```

| **Branch** | **Rule** |
|------------|----------|
| `main` | Production-ready only. Protected: no direct pushes, PR required, CI green, 1 approval. |
| `develop` | Integration branch. Protected: PR only (squash merge), CI green. |
| `feature/<scope>-<short-name>` | New work. Branch from `develop`. e.g. `feature/web-attendance-qr-screen` |
| `bugfix/<scope>-<short-name>` | Non-urgent defect fix on `develop`. |
| `hotfix/<short-name>` | Urgent production fix; branch from `main`, merge back to **both** `main` and `develop`. |
| `release/v<x.y.z>` | Optional stabilisation branch when several features land together before a demo. |
| `docs/<short-name>` | Documentation-only changes (also acceptable as `chore/docs-…`). |

Branch names: lowercase, hyphen-separated, ≤ 50 chars, scope prefix one of `backend`, `web`, `desktop`, `mobile`, `db`, `docs`, `infra`, `branding`.

# 2. Commit Message Convention — Conventional Commits

Format: `<type>(<scope>): <subject>`

| **Type** | **Use for** |
|----------|-------------|
| `feat` | New functionality |
| `fix` | Bug fix |
| `refactor` | Code change with no behavior change |
| `perf` | Performance improvement |
| `test` | Adding/adjusting tests |
| `docs` | Documentation only |
| `chore` | Tooling, deps, config, Docker |
| `ci` | Pipeline changes |
| `style` | Formatting only (no logic) |
| `revert` | Reverting a commit |

- **Scope**: `backend`, `web`, `desktop`, `mobile`, `db`, `docs`, `infra`, `branding`.
- **Subject**: imperative mood, lowercase start, no trailing period, ≤ 72 chars.
- **Body** (when non-trivial): what changed and **why**; reference issues (`Closes #14`, `Refs T3`) and requirement IDs for traceability.

Examples:

```
feat(backend): reject duplicate attendance with 409

Add UNIQUE(event_id, student_id) violation handling in AttendanceController
and a feature test covering the second scan attempt. Closes #21 (T4).
```

```
docs(branding): add house logo clear-space rules
```

`revert` commits use: `revert: <original subject>` and link the reverted SHA in the body.

# 3. Merge Policy

- **feature/bugfix → develop: squash merge** (one commit per PR on develop; PR title must follow the conventional format since it becomes the commit message).
- **develop → main: merge commit** (preserves release history).
- **hotfix → main and develop: merge commit**, then tag.
- **Rebase is allowed only on local, unpublished branch work.** Never rebase or force-push `main`/`develop` (shared branches).
- No merge commits inside feature branches; use `git pull --rebase` to stay current.

# 4. Pull Request Rules

- PR = branch → `develop` (or `main` for release/hotfix).
- Required PR content: summary, requirement traceability, test evidence (which tests added/run), screenshots for UI changes, notes for migrations/secrets.
- PR template lives at `.github/PULL_REQUEST_TEMPLATE.md` **[TO CREATE with repo scaffolding]**.
- Merge requires: CI green + at least 1 approving review + all discussion resolved + branch up to date with `develop`.
- Repo settings: delete head branches after merge; block merge commits in PR settings; enable signed commits **[TO CONFIRM whether required for this course]**.

# 5. Repository Hygiene — .gitignore and Secrets

`.gitignore` must include at minimum:

```
# Dependencies / build output
vendor/
node_modules/
dist/
build/
public/build/
storage/*.key
*.log

# Environment and secrets
.env
.env.*
!.env.example
*.pem
*.key
secrets/

# Tool / OS noise
.idea/
.vscode/            # unless the team agrees a shared config
.DS_Store
Thumbs.db

# Test / coverage artifacts
coverage/
.phpunit.result.cache
playwright-report/
test-results/
```

Hard rules:

1. **Never commit `.env`, database passwords, `APP_KEY`, tokens, or production credentials** (constraint in `constraints.md` §5). `.env.example` carries placeholder values only.
2. Secrets accidentally pushed are **incidents**: rotate the credential immediately and scrub history (`git filter-repo` / BFG) — rotation comes first, history rewrite second.
3. Do not commit generated files: `src/api/generated/` output is generated in CI **[TO CONFIRM: commit generated types for offline dev, or CI-only]**; document the choice here once decided.
4. Binary assets (logos) are committed once under `assets/images/` — clients reference the shared path, no duplicate copies (see `logo-branding.md`).
5. Large files (> ~5 MB) need adviser approval before entering the repo; no Git LFS unless approved.

# 6. Tagging and Versioning

- Semantic versioning `vMAJOR.MINOR.PATCH`, tags on `main` only: annotated tags (`git tag -a v0.3.0 -m "..."`).
- Pre-1.0 during development: `v0.x.y` — `x` tracks implementation phases/demos, `y` is fixes between demos.
- Release tags are immutable; a bad tag gets corrected by a new patch tag, never by moving/deleting a pushed tag.

# 7. Useful Working Habits (not enforced rules)

- `git status` before and after every staging; stage intentionally (`git add -p`), avoid `git add .` blindly.
- One logical change per commit even inside a feature branch.
- `git switch`/`git restore` over destructive shortcuts; `--force-with-lease` only on your own feature branch after discussion.
- Never use `--no-verify` to skip hooks; fix the underlying check instead.
