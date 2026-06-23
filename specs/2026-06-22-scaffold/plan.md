# Phase 0 — Scaffold: Implementation Plan

Spec: [requirements.md](requirements.md) · Validation: [validation.md](validation.md)

Execute task groups in order. Each group should leave the repo in a runnable state before moving on.

---

## 1. Repository bootstrap

- Initialize Next.js with App Router, TypeScript, Tailwind CSS, and ESLint (`create-next-app` or equivalent).
- Add `.gitignore` covering `node_modules`, `.next`, `.env`, and Docker artifacts.
- Add `.dockerignore` to keep image builds lean (exclude `node_modules`, `.git`, etc.).
- Add `.env.example` with placeholder vars for future phases (e.g. `DATABASE_URL`, `POSTGRES_USER`, `POSTGRES_PASSWORD`, `POSTGRES_DB`) — no real secrets.
- Configure the dev/production server to listen on `0.0.0.0` inside the container.

---

## 2. Minimal UI

- Implement `app/page.tsx` (or equivalent App Router entry): single heading "Task Board" or "RTG Task Board".
- Use Tailwind for basic typography/spacing; no custom layout shell, nav, or shared dashboard components.
- Do not add auth middleware, protected routes, or redirects.

---

## 3. Docker Compose

- Add `Dockerfile` for the `app` service (dev-friendly single stage acceptable for solo iteration).
- Add `docker-compose.yml` with:
  - **`app`** — build from Dockerfile; map host port `3000`; env from `.env` / `.env.example` pattern.
  - **`db`** — official PostgreSQL image; named volume for data; credentials via env.
  - **`db` healthcheck** — e.g. `pg_isready -U $POSTGRES_USER -d $POSTGRES_DB`.
  - **`app` depends_on** — `db` with `condition: service_healthy` (Compose ordering only; app does not connect).
- Document optional host mapping for Postgres (`5432`) for local debugging.

---

## 4. Developer experience

- Update root [README.md](../../README.md) with:
  - Prerequisites (Docker, Docker Compose)
  - First run: `docker compose up --build`
  - Expected URL: `http://localhost:3000`
  - Pointer to this spec directory for phase context
- Keep instructions copy-pasteable; no assumed RTG-internal tooling.

---

## 5. Smoke verification

- Walk through every check in [validation.md](validation.md) manually.
- Run **phase-security-check** subagent; resolve Critical and Warning findings.
- Fix any failures before marking Phase 0 complete.
- No automated test suite required for this phase unless added deliberately later.
