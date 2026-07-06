# Phase 8 — Google Auth: Implementation Plan

Spec: [requirements.md](requirements.md) · Validation: [validation.md](validation.md)

Execute task groups in order. Each group should leave the repo in a runnable state before moving on.

**Progress:** Mark `- [x]` when a task is done. On resume, start at the first unchecked `- [ ]` item.

---

## 1. Dependencies & env

- [ ] Add `next-auth@5` (Auth.js) and `@auth/prisma-adapter`.
- [ ] Add `AUTH_SECRET`, `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `AUTH_URL` to `.env.example` with generation/setup notes (Google Cloud Console OAuth client, redirect URI `http://localhost:3000/api/auth/callback/google` for dev).
- [ ] Pass new env vars through `docker-compose.yml` to `app` service (`env_file` and/or explicit `environment` entries).
- [ ] Document Google Cloud Console steps in README (create OAuth client, authorized redirect URIs for dev/prod). Retain password registration docs.

---

## 2. Prisma schema & migration

- [ ] Update `User` model for Auth.js adapter: `passwordHash` optional (`String?`); keep `email` unique; relations to `Account[]`, `Session[]`.
- [ ] Add adapter-required User fields: `emailVerified` (`DateTime?`, `@map("email_verified")`), optional `image`; rename Prisma field `displayName` → `name` with `@map("display_name")` (same DB column) and update app references — Auth.js adapter expects `name`, not `displayName`.
- [ ] Add `Account`, `Session`, `VerificationToken` models per [@auth/prisma-adapter](https://authjs.dev/getting-started/adapters/prisma) schema.
- [ ] Create and apply migration; run `prisma generate` in Docker.
- [ ] Verify existing password users retain `password_hash` and data; new Google-only users have `null` password hash.

---

## 3. Auth.js configuration

- [ ] Add root `auth.ts` for Auth.js (`handlers`, `auth`, `signIn`, `signOut`) — **Google provider** + **Credentials provider**, Prisma adapter, `trustHost` for Docker/proxy as needed. Keep `lib/auth.ts` for app helpers (`getCurrentUser`, email validation) importing from root `auth.ts`.
- [ ] Configure **Credentials provider** `authorize`: lookup user by normalized email; reject if no `passwordHash`; `verifyPassword` via existing bcrypt helper; return user id/email/name on success.
- [ ] Configure `pages.signIn` → `/login` (custom sign-in page with both methods).
- [ ] Implement auto-link via **signIn callback** + `allowDangerousEmailAccountLinking: true` on Google provider (Google-verified email only): on Google sign-in, find user by normalized email; if exists, ensure `Account` links to that `userId` (do not create duplicate user).
- [ ] Implement **createUser** / profile mapping: set `name` from Google profile on new users only; preserve existing `name` on link.
- [ ] Export `handlers` for `app/api/auth/[...nextauth]/route.ts` (`GET`, `POST`).
- [ ] Export `auth`, `signIn`, `signOut` helpers for server components and actions.

---

## 4. Session & middleware migration

- [ ] Replace iron-session usage with Auth.js `auth()` in middleware — protect `/`, `/settings/:path*` (match existing matcher).
- [ ] Update `lib/auth.ts` (or equivalent) `getCurrentUser()` to read session via Auth.js and load user from Prisma.
- [ ] Remove `lib/session.ts` iron-session config and `SESSION_SECRET` dependency (update `.env.example` and `docker-compose.yml`).
- [ ] Remove `iron-session` dependency if fully unused.
- [ ] Update all imports of `getSession`, `setSessionUser`, `destroySession` across app.

---

## 5. Password auth migration

- [ ] Refactor `loginAction` to call Auth.js `signIn("credentials", { email, password, redirect: false })` (or equivalent); preserve generic error messages (no email enumeration).
- [ ] Refactor `registerAction` to create user with bcrypt hash (unchanged validation); after register, sign in via Credentials or redirect to `/login`.
- [ ] Keep `/register` page and `RegisterForm`; keep `/login` password fields in `LoginForm`.
- [ ] Keep `lib/password.ts` (bcrypt hash/verify) — required for Credentials provider and registration.
- [ ] Update middleware public routes: `/login`, `/register`, `/api/auth/*`.

---

## 6. Login & register UI

- [ ] Update `/login` — keep email/password form; add **Sign in with Google** button (`signIn("google")` via server action or client button); visual divider ("or continue with") between methods.
- [ ] Style per [style-guide.md](../style-guide.md): primary button for password submit; secondary/outline or provider-styled button for Google; `min-h-11` touch targets; card layout unchanged.
- [ ] Authenticated users visiting `/login` or `/register` redirect to `/`.
- [ ] Update logout control to use Auth.js `signOut`.

---

## 7. Account linking logic

- [ ] Add `lib/auth-linking.ts` (or inline in auth callbacks) — `resolveUserForGoogleProfile({ email, googleSub, name })` with unit tests.
- [ ] On link: attach `Account` to existing `userId`; do **not** overwrite non-empty `name`; retain `passwordHash` so password login still works.
- [ ] On create: new `User` with `email`, `name`, `emailVerified` from Google, no `passwordHash`.
- [ ] Handle edge case: `Account` already exists for provider → sign in as that user.

---

## 8. Docs & cleanup

- [ ] Update README: add Google OAuth setup; **keep** password registration instructions.
- [ ] Grep for `SESSION_SECRET`, `iron-session` — clean references; do **not** remove register/login docs.
- [ ] Update `.env.example` comments; ensure no secrets committed.

---

## 9. Automated tests

- [ ] Vitest: `lib/auth-linking.test.ts` — normalize email, link vs create paths.
- [ ] Vitest: Credentials authorize paths — valid/invalid password, Google-only user (no hash).
- [ ] Playwright: `tests/e2e/google-auth.spec.ts` — Google mock login, auto-link scenario.
- [ ] Playwright: ensure existing auth/register E2E specs pass with Auth.js session (update helpers if needed).
- [ ] Add E2E OAuth mock strategy (e.g. test-only route or Playwright route interception for `/api/auth/callback/google`) — document in test file.
- [ ] Shared `loginAsTestUser` fixture: default to **password** register+login for existing specs; optional Google mock helper for new specs.

---

## 10. Smoke verification

- [ ] Walk through every check in [validation.md](validation.md) manually.
- [ ] `docker compose up --build` — stack healthy; Google and password sign-in work locally.
- [ ] Existing password user: sign in with password → dashboard; then sign in with Google (same email) → same data.
- [ ] Run **phase-security-check** subagent; resolve Critical and Warning findings.
- [ ] Fix any failures before marking Phase 8 complete.
