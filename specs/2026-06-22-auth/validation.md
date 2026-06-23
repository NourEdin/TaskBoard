# Phase 1 — Auth & users: Validation

Merge gate for Phase 1. All checks must pass before merging `phase-1-auth` and starting Phase 2 spec work.

Spec: [requirements.md](requirements.md) · Plan: [plan.md](plan.md)

See also: [mission.md](../mission.md) · [tech-stack.md](../tech-stack.md) · [roadmap.md](../roadmap.md)

---

## Prerequisites

- Docker and Docker Compose installed
- Working tree on branch **`phase-1-auth`**
- Copy env and set a real session secret locally:

```bash
cp .env.example .env
# Edit .env: set SESSION_SECRET to a long random string (32+ bytes)
```

- Run migrations after first stack start (per README / plan):

```bash
docker compose exec app npx prisma migrate deploy
# or equivalent documented one-time migrate command
```

- Use a **private/incognito** browser window for cookie checks, or `curl` with cookie jar as noted below.

---

## Checklist

| # | Check | How to verify | Pass criteria |
|---|--------|---------------|---------------|
| 1 | Compose starts | `docker compose up --build` from repo root | `app` and `db` running; `db` **healthy** |
| 2 | DB reachable from app | Register or login once (check #4) | No connection errors; user row persists after restart |
| 3 | Unauthenticated redirect | Private window: open `http://localhost:3000/` | Redirects to **`/login`** (HTTP 307/308 or browser lands on login page) |
| 4 | Register | Visit `/register`; submit new email + password (≥8 chars) | Redirects to **`/`**; session cookie set (`HttpOnly`); user visible on home |
| 5 | Logout | Click logout on `/` | Redirects to **`/login`**; session cookie cleared; `/` redirects to login again |
| 6 | Login | `/login` with registered credentials | Redirects to **`/`**; session cookie set; home shows signed-in user |
| 7 | Bad credentials | `/login` with wrong password | Stays on login with error; **no** session cookie |
| 8 | Password hashing | Inspect DB: `docker compose exec db psql -U taskboard -d taskboard -c "SELECT email, password_hash FROM users LIMIT 1;"` | `password_hash` is bcrypt (`$2a$` / `$2b$` prefix); **not** equal to plaintext password |
| 9 | Duplicate email | Register again with same email | Registration fails with clear error; no duplicate row |
| 10 | Public auth pages | Unauthenticated visit to `/login` and `/register` | Pages load **200** without redirect loop |
| 11 | Authenticated auth pages | While logged in, visit `/login` | Redirects to **`/`** (no duplicate login) |
| 12 | Roadmap alignment | Compare to [roadmap Phase 1](../roadmap.md) | Register, login, logout work; password hashed; session cookie used |
| 13 | Compose still runnable | Full flow after `docker compose down && docker compose up` | Stack starts; existing user can log in (data persisted in volume) |

---

## Security checks

Phase-specific gate for **phase-security-check**; baseline in [security-baseline.md](../security-baseline.md).

| # | Check | How to verify | Pass criteria |
|---|--------|---------------|---------------|
| S1 | HttpOnly session cookie | Browser devtools → Application → Cookies after login | Session cookie has **HttpOnly**; not accessible via `document.cookie` |
| S2 | Password hashing | DB query on `users.password_hash` (validation check #8) | bcrypt hash; never equals plaintext |
| S3 | No password in logs | Register/login with test password; read `docker compose logs app` | No plaintext password or hash in log output |
| S4 | Session secret required | Unset `SESSION_SECRET`; restart app; attempt login | App fails fast or rejects sessions — no hardcoded default secret in source |
| S5 | Auth fail closed | Wrong password; unauthenticated `/` | No session issued; redirect to `/login`; no user context leaked |
| S6 | Registration validation | Submit short password or invalid email | Server rejects; no user row with weak/invalid data |

---

## Merge criteria

- All thirteen checks above pass.
- Spec docs present under `specs/2026-06-22-auth/` (`requirements.md`, `plan.md`, `validation.md`).
- Branch **`phase-1-auth`** ready for review; Phase 2 (Manual todos) spec can begin after merge.

---

## Notes

- Manual validation is sufficient for this phase; automated auth tests optional.
- Check #8 is the definitive proof passwords are hashed at rest.
- After Phase 1, the app **depends** on Postgres for `/` — unlike Phase 0, stopping `db` should cause auth-protected routes to fail (expected).
