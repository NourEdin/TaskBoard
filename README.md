# RTG Task Board

Unified inbox and focus view for RTG engineers — Jira, GitLab, Calendar, Kimai, and manual todos. See [specs/mission.md](specs/mission.md) for scope, [specs/roadmap.md](specs/roadmap.md) for build phases, and [specs/style-guide.md](specs/style-guide.md) for RTG branding.

## Local development (Phase 1 — Auth)

**Prerequisites:** Docker and Docker Compose.

Copy env placeholders and set a real session secret locally:

```bash
cp .env.example .env
# Edit .env: SESSION_SECRET must be 32+ characters (e.g. openssl rand -base64 32)
```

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

### Auth flow

1. Open **http://localhost:3000** — unauthenticated visitors are redirected to `/login`.
2. **Register** at `/register` with email and password (≥8 characters); optional display name defaults to the email local-part.
3. After register or login, you land on `/` with a signed-in indicator and **Sign out**.
4. Logout clears the session and returns to `/login`.

Postgres runs in the `db` service (port `5432` on the host for optional debugging). User accounts persist in the `users` table via Prisma.

Phase 1 spec: [specs/2026-06-22-auth/](specs/2026-06-22-auth/) · Phase 0 scaffold: [specs/2026-06-22-scaffold/](specs/2026-06-22-scaffold/)

## Vision

- Lists tasks from GitLab MRs, Jira tickets, Google Calendar, manual todos, and (future) chat-assisted todos
- Focus view for in-progress Jira, MRs pending review, stale reviews, and upcoming calendar events
- Kimai timer integration from the dashboard
