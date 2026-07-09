# Tech stack

Concrete choices for RTG TaskBoard. Boundaries and non-goals in [mission.md](mission.md). Build order in [roadmap.md](roadmap.md). Visual standards in [style-guide.md](style-guide.md).

---

## Application

- **Framework:** Next.js (App Router) + React + TypeScript.
- **UI:** Server components where sensible; client components for dashboard, timer controls, and interactive lists.
- **Styling:** Tailwind CSS v4 (minimal boilerplate, fast solo iteration). Colors, typography, and component patterns follow [style-guide.md](style-guide.md) (aligned with [robustagroup.com](https://robustagroup.com/)). **All UI must be responsive** (mobile-first; usable from ~320px up) — see style guide [Responsive design](style-guide.md#responsive-design).
- **Fonts:** Raleway (body/UI) and Nunito Sans (headings) via `next/font/google` — see style guide.
- **Theme:** Dark-first semantic tokens (`--background`, `--primary`, etc.) defined in `app/globals.css`; no light-mode toggle in v1.

---

## Runtime & deploy

- **Orchestration:** Docker Compose.
- **Services:**
  - `app` — Next.js application (`node:20-alpine`).
  - `db` — PostgreSQL 16.
- **Image:** Multi-stage `Dockerfile` — shared `npm ci` base, `dev` target (`npm run dev`), `production` target (`npm run build` + `npm start`).
- **Local dev (default):** `docker-compose.override.yml` merges automatically on `docker compose up` — source bind-mounted for hot reload; `node_modules` in a named volume (`app-node-modules`) so deps stay Linux-native inside the container.
- **Production-like run:** `docker compose -f docker-compose.yml up --build` (skips override; matches validation specs).
- **Node tooling:** Run `npm` / `npx` inside the `app` container (`docker compose exec app …`), not on the host.
- **Source control:** GitHub (application repo). CI via GitHub Actions — see [Code quality](#code-quality).
- **Access:** Self-hosted internal URL; TLS at reverse proxy when RTG infra requires it.
- **Hostname:** Placeholder until ops assigns (e.g. `taskboard.rtg.internal`).

> **GitHub vs GitLab:** This repo and its CI live on **GitHub**. **GitLab** in [phase 9](roadmap.md) is an external task source (RTG's GitLab instance for MRs) — not where this codebase is hosted.

---

## Data

PostgreSQL. High-level tables (not full schema):

| Table | Purpose |
|-------|---------|
| `users` | Email, display name; password hash (optional for Google-only users); Google account link via Auth.js `Account` |
| `manual_todos` | User-owned todos |
| `user_settings` | Stale thresholds, preferences |
| `integration_credentials` | Encrypted per-user tokens (rows added as integrations land) |
| `kimai_source_mappings` | Per-user Kimai project/activity mappings by source key (Jira project, GitLab project path) — see [ADR 0002](adr/0002-link-task-sources-to-kimai.md) |

**External tasks:** Fetch on demand for MVP.

> ponytail: optional short TTL cache (memory or DB) deferred until refresh latency is a measured problem.

---

## Auth

See [ADR 0001: Use Auth.js for authentication](adr/0001-use-auth-js-for-authentication.md) for the decision record.

- **Phase 1 (shipped):** Per-user accounts in PostgreSQL; passwords hashed (bcrypt); HTTP-only session cookie via iron-session.
- **Phase 8 (next):** Google OAuth sign-in via Auth.js / NextAuth v5 **alongside** existing email/password login and open registration; existing accounts auto-link on matching Google email. (Google Calendar OAuth in phase 11 is separate — calendar scope only.)
- Session and user identity remain the trust boundary for per-user data isolation on all routes.

---

## Integrations

Per-user API tokens stored encrypted; each user sees only their tasks and credentials.

```mermaid
flowchart LR
  User[Engineer] --> App[NextJS_App]
  App --> DB[(PostgreSQL)]
  App --> Jira[Jira_Cloud_API]
  App --> Kimai[Kimai_SelfHosted]
  App --> GitLab[GitLab_API_Phase9]
  App --> GCal[Google_Calendar_Phase11]
```

| Source | When | API | Credential |
|--------|------|-----|------------|
| **Jira Cloud** | MVP (phase 4+) | REST; JQL filtered to current user | Per-user API token |
| **Kimai** | MVP (phase 6+) | REST; start/stop active timesheet | Per-user token |
| **GitLab** | Post-MVP (phase 9+) | REST; MRs for review + owned MRs awaiting review | Per-user PAT (`read_api`) |
| **Google Calendar** | Phase 11+ | OAuth; read upcoming events | Per-user OAuth |
| **Internal LLM** | Phase 14+ | Chat UI + todo write-back | Provider TBD |

---

## Security

- Encrypt integration tokens at rest.
- Secrets via env vars / Docker secrets — never committed.
- Per-user data isolation on every query.
- After each phase implementation, run the **phase-security-check** subagent before merge ([security-baseline.md](security-baseline.md)).

---

## Observability

- Structured logs from the app container.
- No full APM in v1.

---

## Explicit non-choices

- No microservices.
- No message queue.
- No Redis unless a measured need appears.

---

## Testing

Automated tests are **required from Phase 2 onward**. Each implementation phase adds coverage for new behavior; tests run in the `app` container (`docker compose exec app npm test`) per the Docker-first workflow.

| Layer | Tool | Scope |
|-------|------|--------|
| **Unit** | [Vitest](https://vitest.dev/) | Pure helpers, validation, data-access logic (Prisma mocked or test DB) |
| **E2E** | [Playwright](https://playwright.dev/) | Critical user flows in a real browser (auth, CRUD, per-user isolation) |

**Conventions:**

- **`npm test`** — runs Vitest (`vitest run`); must pass before merging an implementation branch.
- **`npm run test:e2e`** — runs Playwright (`playwright test`); required when the phase spec lists E2E cases (Phase 2+).
- **Location** — unit tests colocated as `*.test.ts` next to source (e.g. `lib/todos.test.ts`) or under `tests/unit/`; E2E under `tests/e2e/*.spec.ts`.
- **Docker** — install test devDependencies in the app image; document any one-time Playwright browser install. Prefer running all test commands via `docker compose exec app …`.
- **CI** — GitHub Actions workflow added in [roadmap phase 15](roadmap.md); until then, run `npm test` (and `npm run test:e2e` when applicable) locally before merge.

Phases 0–1 had no test suite by design (smallest slice). Do not delete manual validation checklists — automated tests complement, not replace, merge-gate checks in phase `validation.md` files.

---

## Code quality

Minimal toolchain for formatting, static analysis, local pre-commit checks, and CI gates. Implemented in [roadmap phase 15](roadmap.md). Vitest and Playwright are introduced earlier (Phase 2+ per [Testing](#testing)); phase 15 wires the rest and enforces them in GitHub Actions.

| Layer | Tool | Scope |
|-------|------|--------|
| **Lint** | [ESLint 9](https://eslint.org/) + `eslint-config-next` | JS/TS/React; `next/core-web-vitals`, `next/typescript` (already in scaffold) |
| **Format** | [Prettier](https://prettier.io/) + `eslint-config-prettier` | Consistent TS/TSX, JSON, Markdown; no ESLint rule conflicts |
| **Tailwind sort** | `prettier-plugin-tailwindcss` | Class order in JSX (optional but recommended with Prettier) |
| **Typecheck** | `tsc --noEmit` | Explicit type gate without a full Next build |
| **Unit / E2E** | Vitest, Playwright | See [Testing](#testing); CI runs both when the phase stack is available |
| **Pre-commit** | [Husky](https://typicode.github.io/husky/) + [lint-staged](https://github.com/lint-staged/lint-staged) | ESLint + Prettier on staged files before commit |
| **CI** | [GitHub Actions](https://docs.github.com/en/actions) (`.github/workflows/*.yml`) | `npm ci` → lint → typecheck → test → build (→ E2E when Playwright browsers available) |
| **Dependencies** | `npm audit` | Lockfile vulnerability scan in CI (fail or warn per policy) |
| **Secrets** | [gitleaks](https://github.com/gitleaks/gitleaks) | Block committed secrets in CI (complements manual `.env` hygiene checks) |

**Conventions:**

- **`npm run lint`** — ESLint (existing).
- **`npm run format`** / **`npm run format:check`** — Prettier write / check.
- **`npm run typecheck`** — `tsc --noEmit`; must pass before merge once phase 15 lands.
- **`npm test`** / **`npm run test:e2e`** — unchanged; CI must run them on pull requests.
- **Docker** — All npm scripts run inside the `app` container (`docker compose exec app …`). Husky hooks run on the host at commit time but invoke the same scripts (document any host vs container nuance in the phase README).
- **Commits** — Conventional commits; optional `commitlint` deferred unless the team asks for it.

**Explicit non-choices (v1 toolchain):**

- No SonarQube, Biome, or duplicate linters alongside ESLint.
- No Lighthouse CI or axe in the minimal stack (add in a later polish phase if needed).
