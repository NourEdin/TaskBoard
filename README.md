# RTG Task Board

Unified inbox and focus view for RTG engineers — Jira, GitLab, Calendar, Kimai, and manual todos. See [specs/mission.md](specs/mission.md) for scope, [specs/roadmap.md](specs/roadmap.md) for build phases, and [specs/style-guide.md](specs/style-guide.md) for RTG branding.

## Local development

**Prerequisites:** Docker and Docker Compose.

Copy env placeholders and set secrets locally:

```bash
cp .env.example .env
# Edit .env:
#   AUTH_SECRET — 32+ characters (openssl rand -base64 32)
#   AUTH_URL — public base URL of the app (default http://localhost:3000)
#   GOOGLE_CLIENT_ID / GOOGLE_CLIENT_SECRET — leave blank to hide the "Sign in with Google" button; see Google OAuth setup below to enable it
#   AUTH_E2E_GOOGLE_MOCK — leave unset in production; local override defaults to 1 for Playwright Google mock
#   ENCRYPTION_KEY — 32+ characters (openssl rand -base64 32)
#   JIRA_SITE_URL — your Jira Cloud site, e.g. https://your-org.atlassian.net (no trailing slash)
#   KIMAI_BASE_URL — your Kimai instance (no trailing slash)
#   GITLAB_BASE_URL — your GitLab instance, e.g. https://gitlab.com (no trailing slash)
```

### Google OAuth setup (optional but recommended)

1. Open the [Google Cloud Console](https://console.cloud.google.com/) → **APIs & Services** → **Credentials**.
2. Create an **OAuth 2.0 Client ID** of type **Web application**.
3. Add these **Authorized redirect URIs**:
   - `http://localhost:3000/api/auth/callback/google` (local dev — adjust the port to match `AUTH_URL`)
   - `<your-production-url>/api/auth/callback/google` (production deployments)
4. Copy the client id and secret into `.env` as `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET`.
5. On `/login`, both **email/password** and **Sign in with Google** are shown. If a Google account's verified email matches an existing account created via password registration, sign-in **auto-links** to that account (todos, integrations, and Kimai mappings remain attached).

Password registration and login stay available at `/register` and `/login` regardless of whether Google is configured.

E2E tests use server-side fixtures and do not require real Jira, Kimai, or GitLab credentials; set your real org URLs for manual validation.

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

### Auth, todos, Jira, Kimai, and GitLab

1. Open **http://localhost:3000** (or `http://localhost:<APP_PORT>` if you changed `APP_PORT` in `.env`) — unauthenticated visitors are redirected to `/login`.
2. Sign in with either method:
   - **Email/password** — **Register** at `/register` with email and password (≥8 characters); optional display name defaults to the email local-part. Then sign in on `/login`.
   - **Google** — click **Sign in with Google** on `/login` (requires `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET`). Google must report a verified email; existing password accounts auto-link when that verified email matches.
3. After register or login, you land on `/` — a dashboard with top nav (RTG logo + wordmark), a **Top Priority** placeholder section, a **My Checklist** section with your personal todo list, **Jira**, **Kimai**, and **GitLab** sections.
4. **Add todos** in the My Checklist section; toggle complete, edit the title inline, or delete rows.
5. Open the **profile dropdown** (signed-in label in the top nav) → **Integrations** to save API tokens:
   - **Jira** — site URL from `JIRA_SITE_URL` (ops-configured); auth uses your Task Board login email plus the token.
   - **Kimai** — base URL from `KIMAI_BASE_URL`; personal access token with timesheet permissions.
   - **GitLab** — base URL from `GITLAB_BASE_URL`; personal access token with the **`read_api`** scope. Use **Test connection** after saving to confirm profile and merge-request list access.
6. Reload `/` — assigned open Jira issues, recent Kimai timesheets, and open GitLab merge requests (pending your review or created by you) appear in their sections.
7. **Kimai mappings** — on `/settings/customization`, map Jira projects and GitLab project paths to default Kimai project/activity pairs. Timer controls on Jira and GitLab rows use these defaults; unmapped sources prompt a start modal with an optional **Remember** checkbox.
8. **Sign out** from the profile dropdown clears the session and returns to `/login`.

Postgres runs in the `db` service (port `5432` on the host for optional debugging). User accounts, OAuth accounts, manual todos, encrypted integration credentials, and Kimai source mappings persist via Prisma.

### Automated tests

With the stack running (`app` + `db` migrated):

```bash
docker compose exec app npm test
docker compose exec app npm run test:e2e
```

E2E tests use server-side fixtures (`x-playwright-jira-mock`, `x-playwright-kimai-mock`, `x-playwright-gitlab-mock` headers) — no real Jira, Kimai, or GitLab accounts required in CI.

Playwright browser binaries are stored in the `app-playwright-browsers` named volume (via `PLAYWRIGHT_BROWSERS_PATH`), so they survive container rebuilds. Install Chromium once per fresh volume (if E2E fails with a missing-browser error):

```bash
docker compose exec app npx playwright install chromium
```

Phase 9 GitLab MRs: [specs/2026-07-09-gitlab-mrs/](specs/2026-07-09-gitlab-mrs/) · Phase 8 Google auth: [specs/2026-07-06-google-auth/](specs/2026-07-06-google-auth/) · Phase 6 Kimai: [specs/2026-06-25-kimai-timer/](specs/2026-06-25-kimai-timer/) · Phase 5 focus: [specs/2026-06-24-priority-rules-jira/](specs/2026-06-24-priority-rules-jira/) · Phase 4 Jira: [specs/2026-06-23-jira-read/](specs/2026-06-23-jira-read/) · Phase 3 shell: [specs/2026-06-23-dashboard-shell/](specs/2026-06-23-dashboard-shell/) · Phase 2 todos: [specs/2026-06-23-manual-todos/](specs/2026-06-23-manual-todos/) · Phase 1 auth: [specs/2026-06-22-auth/](specs/2026-06-22-auth/) · Phase 0 scaffold: [specs/2026-06-22-scaffold/](specs/2026-06-22-scaffold/)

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
| `AUTH_SECRET` | `openssl rand -base64 32` |
| `AUTH_URL` | Public site URL (e.g. `https://<site>.netlify.app`) |
| `GOOGLE_CLIENT_ID` | Google OAuth client id (optional; leave blank to disable Google sign-in) |
| `GOOGLE_CLIENT_SECRET` | Google OAuth client secret (optional) |
| `AUTH_E2E_GOOGLE_MOCK` | **Do not set** on Netlify/production (dev/E2E only) |
| `ENCRYPTION_KEY` | `openssl rand -base64 32` |
| `JIRA_SITE_URL` | Your Jira Cloud site (no trailing slash) |
| `KIMAI_BASE_URL` | Public Kimai URL (optional; internal hosts won't work from Netlify) |
| `GITLAB_BASE_URL` | Your GitLab instance (no trailing slash) |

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
