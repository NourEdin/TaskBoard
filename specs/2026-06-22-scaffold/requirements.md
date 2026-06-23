# Phase 0 — Scaffold: Requirements

Roadmap phase: **0 — Scaffold** · Spec date: 2026-06-22

See also: [mission.md](../mission.md) · [tech-stack.md](../tech-stack.md) · [roadmap.md](../roadmap.md) · [style-guide.md](../style-guide.md)

---

## Summary

Phase 0 is the first runnable slice of RTG TaskBoard. It establishes the repository as a locally runnable Docker Compose stack with a Next.js application and a healthy PostgreSQL container, aligned with [mission.md](../mission.md) ("ship the smallest useful slice") and [tech-stack.md](../tech-stack.md) (App Router, TypeScript, Tailwind, Compose services `app` + `db`). The user sees a minimal home page at `/` with no login. The app does not connect to Postgres yet; the database container runs alongside the app so later phases can wire credentials and schema without reworking orchestration.

---

## In scope

- **Docker Compose** with two services:
  - `app` — Next.js application
  - `db` — PostgreSQL with persistent volume and healthcheck
- **Next.js** App Router + React + TypeScript + Tailwind CSS (per tech-stack)
- **Root route `/`** — minimal page showing "Task Board" (or "RTG Task Board"); no authentication
- **Postgres healthcheck** — `db` reports healthy via Compose; app does **not** require DB to serve `/`
- **Env pattern** — `.env.example` stubbing future variables (DB URL, secrets); no real credentials committed
- **Run instructions** — README section or pointer: prerequisites (Docker), `docker compose up`, expected local URL

---

## Out of scope

| Item | Deferred to |
|------|-------------|
| Register/login/logout, password hashing, sessions | Phase 1 — Auth & users |
| `users` table, ORM, migrations, app→Postgres connection | Phase 1+ |
| Manual todos CRUD | Phase 2 |
| Dashboard layout shell, task list, badges, focus placeholder | Phase 3 |
| RTG branding (fonts, dark theme, design tokens) | Phase 3 — [style-guide.md](../style-guide.md) |
| Jira, Kimai, GitLab, Calendar, LLM integrations | Phases 4+ |
| TLS / reverse proxy / production hostname | Ops (placeholder: `taskboard.rtg.internal`) |
| CI pipeline | Optional; manual validation sufficient for Phase 0 |

---

## Decisions

| Decision | Choice | Rationale |
|----------|--------|-----------|
| App→DB connection | **None in Phase 0** | Postgres container + healthcheck only; schema and wiring land in Phase 1 |
| Dashboard route | **`/` minimal page** | Phase 3 owns layout shell and `/dashboard`-style structure |
| Package manager | **npm** | No existing repo standard; default for Next.js bootstrap |
| File count | **Minimal** | Mission "boring over clever"; no abstractions not yet needed |
| App bind address | **`0.0.0.0` in container** | Required for Docker port mapping to host |
| Compose ports | App `3000`, DB `5432` (optional host map) | Standard local dev; DB host map optional for debugging |

---

## References

- [Roadmap Phase 0](../roadmap.md) — Done when: `docker compose up` serves Next.js; Postgres healthy; empty dashboard without login
- [Mission principles](../mission.md) — Smallest shippable slice; security at trust boundaries (stub env only here)
- [Tech stack](../tech-stack.md) — Next.js, Tailwind, Docker Compose (`app` + `db`), PostgreSQL; branding in [style-guide.md](../style-guide.md)
