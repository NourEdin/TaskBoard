# Phase 8 — Google Auth: Validation

Merge gate for Phase 8 implementation. All checks must pass before merging `phase-8-google-auth` (implementation branch — no `-spec` suffix) and starting Phase 9 spec work. Spec docs merge separately on `phase-8-google-auth-spec`.

Spec: [requirements.md](requirements.md) · Plan: [plan.md](plan.md)

See also: [mission.md](../mission.md) · [tech-stack.md](../tech-stack.md) · [roadmap.md](../roadmap.md) · [style-guide.md](../style-guide.md)

---

## Prerequisites

- Docker and Docker Compose installed
- Working tree on branch **`phase-8-google-auth`**
- `.env` includes `AUTH_SECRET`, `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `AUTH_URL` (e.g. `http://localhost:3000`), plus existing `DATABASE_URL`, `ENCRYPTION_KEY`, integration vars
- Google Cloud OAuth client configured with redirect URI matching `AUTH_URL` + `/api/auth/callback/google`
- Migrations applied after schema changes:

```bash
docker compose exec app npm run db:migrate
```

- Automated tests may use mocked OAuth; manual Google checks use real credentials; password checks need no Google setup.

---

## Checklist

| # | Check | How to verify | Pass criteria |
|---|--------|---------------|---------------|
| 1 | Compose starts | `docker compose up --build` | `app` and `db` running; `db` **healthy** |
| 2 | Migrations applied | `docker compose exec app npm run db:migrate` | `accounts`, `sessions` tables exist; `users.password_hash` nullable; `users.email_verified` column present |
| 3 | Env documented | Read `.env.example` | `AUTH_SECRET`, `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `AUTH_URL` documented; `SESSION_SECRET` removed |
| 4 | Compose env pass-through | Read `docker-compose.yml` and `.env.example` | Auth/Google vars in `.env.example`; loaded into `app` via `env_file` and/or explicit `environment` block |
| 5 | Login page — both methods | Visit `/login` unauthenticated | Email/password form **and** **Sign in with Google** present |
| 6 | Register kept | Visit `/register` | Registration form loads; new user can register with email/password |
| 7 | Password login | Register or use existing user; sign in with password | Redirect to `/` (dashboard); session established |
| 8 | Google sign-in | Click Google sign-in; complete OAuth | Redirect to `/` (dashboard); session established |
| 9 | Logout | Click logout | Session cleared; `/` redirects to `/login` |
| 10 | Protected routes | Unauthenticated visit to `/` and `/settings/integrations` | Redirect to `/login` |
| 11 | Auto-link existing user | Pre-seed user with email X (password); sign in with Google account email X | Same user id; todos/integrations/Kimai data intact; password login still works afterward |
| 12 | New Google user | Sign in with Google email not in DB | New `users` row + `accounts` row; dashboard loads empty state for new user |
| 13 | Display name on create | New Google user with profile name | `name` set from Google name |
| 14 | Display name on link | Existing user with custom `name`; link via Google | `name` **unchanged** |
| 15 | Per-user isolation | User A and User B (password or Google); inspect data | A cannot see B's todos, credentials, or mappings |
| 16 | Dual sign-in after link | Linked user: sign out; sign in with password, then Google | Both methods reach same account and data |
| 17 | Roadmap alignment | Compare to [roadmap Phase 8](../roadmap.md) | Google OAuth + password login; auto-link; register/login/logout work |
| 18 | Unit tests | `docker compose exec app npm test` | All tests pass (auth linking, credentials authorize, normalization) |
| 19 | E2E tests | `docker compose exec app npm run test:e2e` | Auth, register, and Google auth specs pass |
| 20 | Compose still runnable | `docker compose down && docker compose up` | Stack starts; sessions work after restart |
| 21 | README | Read README auth section | Google setup **and** password registration documented |

---

## Security checks

Phase-specific gate for **phase-security-check**; baseline in [security-baseline.md](../security-baseline.md).

| # | Check | How to verify | Pass criteria |
|---|--------|---------------|---------------|
| S1 | OAuth secrets server-only | Grep client components for `GOOGLE_CLIENT_SECRET`, `AUTH_SECRET` | Only in server/auth config; not in client bundle |
| S2 | Callback route | Inspect `app/api/auth/[...nextauth]/route.ts` | Uses Auth.js handlers; no custom token logging |
| S3 | Session cookie flags | Inspect Auth.js cookie config / Set-Cookie in devtools | `HttpOnly`; `Secure` in production; `SameSite` appropriate |
| S4 | Auth bypass | Unauthenticated API/server actions for protected mutations | Rejected; no data leak |
| S5 | Account linking safety | Attempt sign-in with Google email matching User A while logged in as B | Does not reassign A's data to B; creates/links correct user only |
| S6 | No token leakage | Trigger OAuth or API errors | No access/refresh tokens or client secret in UI or logs |
| S7 | Open redirect | Inspect Auth.js `redirect` callback / `callbackUrl` handling | Only same-origin or allowlisted paths after sign-in |
| S8 | Password auth intact | Wrong password on login | Generic error; no session; no email enumeration |
| S9 | Google-only credentials | User with no `passwordHash`; attempt password login | Rejected; must use Google |
| S10 | Per-user scope | All data queries after migration | Still scoped by session `userId` from Auth.js |
| S11 | CSRF / state | OAuth flow inspection | Auth.js state/PKCE defaults used; no custom bypass in production |

---

## Merge criteria

- All checks above pass (E2E may use OAuth mocks; manual Google sign-in spot-check recommended before merge).
- Spec docs present under `specs/2026-07-06-google-auth/`.
- Branch **`phase-8-google-auth`** ready for review; Phase 9 (GitLab MRs) spec can begin after merge.
- **phase-security-check** subagent verdict: Pass.

---

## Notes

- Google Calendar OAuth (Phase 11) uses a **separate** OAuth client and scopes — do not conflate with sign-in client in this phase.
- Phase 7 (MVP polish) is **skipped**; loading/error polish not required for Phase 8 merge.
- Password login and open registration are **in scope** — not retired in this phase.
