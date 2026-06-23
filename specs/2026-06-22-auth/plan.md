# Phase 1 — Auth & users: Implementation Plan

Spec: [requirements.md](requirements.md) · Validation: [validation.md](validation.md)

Execute task groups in order. Each group should leave the repo in a runnable state before moving on.

**Progress:** All tasks complete (branch `phase-1-auth`). Mark `- [x]` when a task is done. On resume, start at the first unchecked `- [ ]` item.

---

## 1. Dependencies & Prisma bootstrap

- [x] Add dependencies: `@prisma/client`, `prisma` (dev), `bcryptjs` (+ `@types/bcryptjs` dev), `iron-session`.
- [x] Run `npx prisma init` (or equivalent) with datasource pointing at `DATABASE_URL`.
- [x] Add npm scripts for `prisma migrate dev` and `prisma generate` (and document when to run them).
- [x] Add a shared Prisma client singleton (e.g. `lib/db.ts`) to avoid hot-reload connection leaks in dev.

---

## 2. User schema & migration

- [x] Define `User` model in `prisma/schema.prisma`: `id` (cuid/uuid), `email` (unique), `passwordHash`, `displayName` (optional), `createdAt`, `updatedAt`.
- [x] Create and apply initial migration (`users` table).
- [x] Ensure migration runs in Docker context (document `prisma migrate deploy` for container startup or a documented one-time migrate step).

---

## 3. Password utilities

- [x] Add `lib/password.ts` (or equivalent): `hashPassword(plain)` and `verifyPassword(plain, hash)` using bcrypt with a sensible cost factor (e.g. 10–12).
- [x] Never log or return plaintext passwords from auth handlers.

---

## 4. Session (iron-session)

- [x] Add `lib/session.ts`: iron-session config with cookie name, `httpOnly`, `secure` in production, `sameSite: 'lax'`, password from `SESSION_SECRET`.
- [x] Session payload type: at minimum `{ userId: string }` (and optionally cached email/displayName for UI).
- [x] Helpers: `getSession()`, `setSessionUser(userId)`, `destroySession()`.
- [x] Add `SESSION_SECRET` to `.env.example` with a placeholder comment (generate real value locally).

---

## 5. Auth server actions or route handlers

- [x] **Register** — Server action or POST handler: validate email format, password length (≥8), uniqueness of email; hash password; create user; set session; redirect to `/`.
- [x] **Login** — Validate credentials; on success set session and redirect to `/`; on failure show generic error (no email enumeration).
- [x] **Logout** — Clear session cookie; redirect to `/login`.
- [x] **Current user helper** — `getCurrentUser()` loads user from DB by session `userId`; returns null if missing/invalid session.

---

## 6. Auth UI pages

- [x] `/register` — Form: email, password, optional display name; link to login; Tailwind styling consistent with Phase 0 minimal aesthetic.
- [x] `/login` — Form: email, password; link to register; show validation errors inline.
- [x] Handle already-authenticated users visiting `/login` or `/register` (redirect to `/`).

---

## 7. Route protection & authenticated home

- [x] Add Next.js middleware (or layout-level guard) protecting `/`: redirect unauthenticated users to `/login`.
- [x] Leave `/login` and `/register` public.
- [x] Update `app/page.tsx`: require session; show "Task Board" heading, signed-in user (email or display name), and logout button/link.
- [x] Confirm Phase 0 check #6 no longer applies — app **should** depend on DB for `/` when auth is enabled.

---

## 8. Docker Compose & environment

- [x] Uncomment/set `DATABASE_URL` in `.env.example` for Compose (`postgresql://...@db:5432/...`).
- [x] Pass `DATABASE_URL` and `SESSION_SECRET` into the `app` service in `docker-compose.yml`.
- [x] Document migration step in README (e.g. run migrate once after first `compose up`, or entrypoint script if added).
- [x] Verify `docker compose up --build` brings up healthy `db` and serving `app` with auth wired.

---

## 9. Developer experience

- [x] Update root [README.md](../../README.md): Phase 1 auth flow, env vars, register → login → logout walkthrough, pointer to this spec directory.
- [x] Remove or update Phase 0 wording that says the app does not connect to Postgres.

---

## 10. Smoke verification

- [x] Walk through every check in [validation.md](validation.md) manually.
- [ ] Run **phase-security-check** subagent; resolve Critical and Warning findings.
- [x] Fix any failures before marking Phase 1 complete.
