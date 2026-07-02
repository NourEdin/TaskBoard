# RTG Task Board

Unified inbox and focus view for RTG engineers — Jira, GitLab, Calendar, Kimai, and manual todos. See [specs/mission.md](specs/mission.md) for scope, [specs/roadmap.md](specs/roadmap.md) for build phases, and [specs/style-guide.md](specs/style-guide.md) for RTG branding.

## Local development (Phase 4 — Jira read)

**Prerequisites:** Docker and Docker Compose.

Copy env placeholders and set secrets locally:

```bash
cp .env.example .env
# Edit .env:
#   SESSION_SECRET — 32+ characters (openssl rand -base64 32)
#   ENCRYPTION_KEY — 32+ characters (openssl rand -base64 32)
#   JIRA_SITE_URL — your Jira Cloud site, e.g. https://your-org.atlassian.net (no trailing slash)
```

E2E tests use a server-side fixture and do not require a special `JIRA_SITE_URL`; set your real org URL for manual Jira validation.

First run (builds images):

```bash
docker compose up --build
```

After the stack is up, apply database migrations (one-time per fresh database volume):

```bash
docker compose exec app npm run db:migrate
```

Subsequent runs:

```bash
docker compose up
```

`docker-compose.override.yml` is loaded automatically: the app runs `npm run dev` with your source bind-mounted and hot reload. `node_modules` live in a named volume so they stay Linux-native inside the container.

Production-like run (built image, `npm start`, no bind mount):

```bash
docker compose -f docker-compose.yml up --build
```

### Auth, todos, and Jira

1. Open **http://localhost:3000** (or `http://localhost:<APP_PORT>` if you changed `APP_PORT` in `.env`) — unauthenticated visitors are redirected to `/login`.
2. **Register** at `/register` with email and password (≥8 characters); optional display name defaults to the email local-part.
3. After register or login, you land on `/` — a dashboard with top nav (RTG logo + wordmark), a **Top Priority** placeholder section, a **My Checklist** section with your personal todo list, and a **Jira** section below.
4. **Add todos** in the My Checklist section; toggle complete, edit the title inline, or delete rows.
5. Open the **profile dropdown** (signed-in label in the top nav) → **Integrations** to save your Jira API token. The Jira site URL comes from `JIRA_SITE_URL` (ops-configured); auth uses your Task Board login email plus the token.
6. Reload `/` — assigned open Jira issues appear in the Jira section (fetched on page load).
7. **Sign out** from the profile dropdown clears the session and returns to `/login`.

Postgres runs in the `db` service (port `5432` on the host for optional debugging). User accounts, manual todos, and encrypted integration credentials persist via Prisma (`users`, `manual_todos`, `integration_credentials` tables).

### Automated tests

With the stack running (`app` + `db` migrated):

```bash
docker compose exec app npm test
docker compose exec app npm run test:e2e
```

E2E Jira tests use a server-side fixture (`x-playwright-jira-mock` header) — no real Jira account or special `JIRA_SITE_URL` required in CI.

Playwright browser binaries are stored in the `app-playwright-browsers` named volume (via `PLAYWRIGHT_BROWSERS_PATH`), so they survive container rebuilds. Install Chromium once per fresh volume (if E2E fails with a missing-browser error):

```bash
docker compose exec app npx playwright install chromium
```

Phase 4 spec: [specs/2026-06-23-jira-read/](specs/2026-06-23-jira-read/) · Phase 3 shell: [specs/2026-06-23-dashboard-shell/](specs/2026-06-23-dashboard-shell/) · Phase 2 todos: [specs/2026-06-23-manual-todos/](specs/2026-06-23-manual-todos/) · Phase 1 auth: [specs/2026-06-22-auth/](specs/2026-06-22-auth/) · Phase 0 scaffold: [specs/2026-06-22-scaffold/](specs/2026-06-22-scaffold/)

## Deployment (Netlify + Supabase)

For a hosted demo outside Docker Compose, deploy the Next.js app to **Netlify** and Postgres to **Supabase**. Full notes: [specs/research/deployment-to-netlify.md](specs/research/deployment-to-netlify.md).

### Supabase

1. Create a Supabase project and save the database password.
2. Copy two connection strings from **Project Settings → Database**:
   - **Direct** (`db.<ref>.supabase.co:5432`) — migrations
   - **Pooler → Transaction mode** (`...:6543`) — app runtime on Netlify

Never run `prisma migrate dev` against Supabase.

### Netlify

1. Import this repo; enable automatic deploys on `main` or `master`.
2. Set environment variables:

| Variable | Value |
|----------|--------|
| `DATABASE_URL` | Supabase **pooler** (transaction mode, port `6543`) |
| `DIRECT_DATABASE_URL` | Supabase **direct** (port `5432`) |
| `SESSION_SECRET` | `openssl rand -base64 32` |
| `ENCRYPTION_KEY` | `openssl rand -base64 32` |
| `JIRA_SITE_URL` | Your Jira Cloud site (no trailing slash) |
| `KIMAI_BASE_URL` | Public Kimai URL (optional; internal hosts won't work from Netlify) |

Build settings are in `netlify.toml`: each deploy runs `prisma migrate deploy` then `npm run build` (Node 20).

All database credentials live in **Netlify environment variables** only — nothing in git, no GitHub Actions secrets required.

### Verify

- Netlify build succeeds (migrate step applies pending migrations).
- Supabase Table Editor: `users` and `_prisma_migrations` exist.
- Site loads over HTTPS; register at `/register`, sign in, save Jira token under Integrations.

Local Docker development is unchanged — `DIRECT_DATABASE_URL` matches `DATABASE_URL` in `.env` and Compose.

## Vision

- Lists tasks from GitLab MRs, Jira tickets, Google Calendar, manual todos, and (future) chat-assisted todos
- Focus view for in-progress Jira, MRs pending review, stale reviews, and upcoming calendar events
- Kimai timer integration from the dashboard
