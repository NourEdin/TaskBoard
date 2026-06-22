# RTG Task Board

Unified inbox and focus view for RTG engineers — Jira, GitLab, Calendar, Kimai, and manual todos. See [specs/mission.md](specs/mission.md) for scope and [specs/roadmap.md](specs/roadmap.md) for build phases.

## Local development (Phase 0)

**Prerequisites:** Docker and Docker Compose.

First run (builds images):

```bash
docker compose up --build
```

Subsequent runs:

```bash
docker compose up
```

Open **http://localhost:3000** — you should see a minimal "Task Board" page with no login.

Postgres runs in the `db` service (port `5432` on the host for optional debugging). The app does not connect to the database until Phase 1.

Copy env placeholders if you customize credentials:

```bash
cp .env.example .env
```

Phase 0 spec: [specs/2026-06-22-scaffold/](specs/2026-06-22-scaffold/)

## Vision

- Lists tasks from GitLab MRs, Jira tickets, Google Calendar, manual todos, and (future) chat-assisted todos
- Focus view for in-progress Jira, MRs pending review, stale reviews, and upcoming calendar events
- Kimai timer integration from the dashboard
