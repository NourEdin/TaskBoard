# Phase 1 — Auth & users: Implementation Plan

Spec: [requirements.md](requirements.md) · Validation: [validation.md](validation.md)

Execute task groups in order. Each group should leave the repo in a runnable state before moving on.

**Progress:** Mark `- [x]` when a task is done. On resume, start at the first unchecked `- [ ]` item.

---

## 1. Dependencies & Prisma bootstrap

- [ ] Add dependencies: `@prisma/client`, `prisma` (dev), `bcryptjs` (+ `@types/bcryptjs` dev), `iron-session`.
- [ ] Run `npx prisma init` (or equivalent) with datasource pointing at `DATABASE_URL`.
- [ ] Add npm scripts for `prisma migrate dev` and `prisma generate` (and document when to run them).
- [ ] Add a shared Prisma client singleton (e.g. `lib/db.ts`) to avoid hot-reload connection leaks in dev.

---

## 2. User schema & migration

- [ ] Define `User` model in `prisma/schema.prisma`: `id` (cuid/uuid), `email` (unique), `passwordHash`, `displayName` (optional), `createdAt`, `updatedAt`.
- [ ] Create and apply initial migration (`users` table).
- [ ] Ensure migration runs in Docker context (document `prisma migrate deploy` for container startup or a documented one-time migrate step).

---

## 3. Password utilities

- [ ] Add `lib/password.ts` (or equivalent): `hashPassword(plain)` and `verifyPassword(plain, hash)` using bcrypt with a sensible cost factor (e.g. 10–12).
- [ ] Never log or return plaintext passwords from auth handlers.

---

## 4. Session (iron-session)

- [ ] Add `lib/session.ts`: iron-session config with cookie name, `httpOnly`, `secure` in production, `sameSite: 'lax'`, password from `SESSION_SECRET`.
- [ ] Session payload type: at minimum `{ userId: string }` (and optionally cached email/displayName for UI).
- [ ] Helpers: `getSession()`, `setSessionUser(userId)`, `destroySession()`.
- [ ] Add `SESSION_SECRET` to `.env.example` with a placeholder comment (generate real value locally).

---

## 5. Auth server actions or route handlers

- [ ] **Register** — Server action or POST handler: validate email format, password length (≥8), uniqueness of email; hash password; create user; set session; redirect to `/`.
- [ ] **Login** — Validate credentials; on success set session and redirect to `/`; on failure show generic error (no email enumeration).
- [ ] **Logout** — Clear session cookie; redirect to `/login`.
- [ ] **Current user helper** — `getCurrentUser()` loads user from DB by session `userId`; returns null if missing/invalid session.

---

## 6. Auth UI pages

- [ ] `/register` — Form: email, password, optional display name; link to login; Tailwind styling consistent with Phase 0 minimal aesthetic.
- [ ] `/login` — Form: email, password; link to register; show validation errors inline.
- [ ] Handle already-authenticated users visiting `/login` or `/register` (redirect to `/`).

---

## 7. Route protection & authenticated home

- [ ] Add Next.js middleware (or layout-level guard) protecting `/`: redirect unauthenticated users to `/login`.
- [ ] Leave `/login` and `/register` public.
- [ ] Update `app/page.tsx`: require session; show "Task Board" heading, signed-in user (email or display name), and logout button/link.
- [ ] Confirm Phase 0 check #6 no longer applies — app **should** depend on DB for `/` when auth is enabled.

---

## 8. Docker Compose & environment

- [ ] Uncomment/set `DATABASE_URL` in `.env.example` for Compose (`postgresql://...@db:5432/...`).
- [ ] Pass `DATABASE_URL` and `SESSION_SECRET` into the `app` service in `docker-compose.yml`.
- [ ] Document migration step in README (e.g. run migrate once after first `compose up`, or entrypoint script if added).
- [ ] Verify `docker compose up --build` brings up healthy `db` and serving `app` with auth wired.

---

## 9. Developer experience

- [ ] Update root [README.md](../../README.md): Phase 1 auth flow, env vars, register → login → logout walkthrough, pointer to this spec directory.
- [ ] Remove or update Phase 0 wording that says the app does not connect to Postgres.

---

## 10. Smoke verification

- [ ] Walk through every check in [validation.md](validation.md) manually.
- [ ] Fix any failures before marking Phase 1 complete.
