# Phase 0 — Scaffold: Validation

Merge gate for Phase 0. All checks must pass before merging `phase-0-scaffold` and starting Phase 1 spec work.

Spec: [requirements.md](requirements.md) · Plan: [plan.md](plan.md)

---

## Prerequisites

- Docker and Docker Compose installed
- Clean clone or working tree on branch `phase-0-scaffold`
- No `.env` with real production secrets required for these checks

---

## Checklist

| # | Check | How to verify | Pass criteria |
|---|--------|---------------|---------------|
| 1 | Compose starts | Run `docker compose up --build` from repo root | Both `app` and `db` reach running state without crash-loop |
| 2 | Postgres healthy | Inspect Compose status (`docker compose ps`) | `db` shows **healthy** (healthcheck passing) |
| 3 | App serves HTTP | `curl -s -o /dev/null -w "%{http_code}" http://localhost:3000/` | HTTP **200** |
| 4 | Minimal dashboard | `curl -s http://localhost:3000/` or open in browser | Response body includes **"Task Board"** (or agreed title from requirements) |
| 5 | No login gate | Visit `/` in a private/incognito window | Page loads with no redirect to login and no session cookie required |
| 6 | No DB coupling | With stack up, stop only `db`: `docker compose stop db`, then `curl http://localhost:3000/` | App still returns **200** and shows the heading (proves no runtime DB dependency) |
| 7 | Secrets hygiene | `git status` and repo scan | No `.env` with real secrets committed; `.env.example` exists with placeholders only |
| 8 | Roadmap alignment | Compare outcome to [roadmap Phase 0](../roadmap.md) | `docker compose up` serves Next.js; Postgres healthy; empty dashboard without login |

---

## Security checks

Phase-specific gate for **phase-security-check**; baseline in [security-baseline.md](../security-baseline.md).

| # | Check | How to verify | Pass criteria |
|---|--------|---------------|---------------|
| S1 | Secrets hygiene | `git log -p` on branch; inspect `.env.example`, `docker-compose.yml` | No real secrets committed; placeholders only in `.env.example` |
| S2 | No client secret leakage | Grep `app/` for `process.env` (excluding `NEXT_PUBLIC_`) in client components | No DB URLs or session secrets referenced in `"use client"` files |
| S3 | Docker defaults | Read `docker-compose.yml` env for `app` | No hardcoded production credentials; secrets documented as env-only |

---

## Merge criteria

- All eight checks above pass.
- Spec docs (`requirements.md`, `plan.md`, `validation.md`) present under `specs/2026-06-22-scaffold/`.
- Branch ready for review; Phase 1 (Auth & users) spec can begin after merge.

---

## Notes

- Phase 0 does not require automated tests; manual validation is sufficient per mission "smallest useful slice."
- Check #6 is the definitive proof that the app has no Postgres client or connection logic yet; if it fails after stopping `db`, remove DB coupling before merge.
