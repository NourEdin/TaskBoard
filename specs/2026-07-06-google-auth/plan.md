# Phase 8 — Google Auth: Implementation Plan

Spec: [requirements.md](requirements.md) · Validation: [validation.md](validation.md)

Execute task groups in order. Each group should leave the repo in a runnable state before moving on.

**Progress:** Mark `- [x]` when a task is done. On resume, start at the first unchecked `- [ ]` item.

---

## 1. Dependencies & env

- [x] Add `next-auth@5` (Auth.js) and `@auth/prisma-adapter`.
- [x] Add `AUTH_SECRET`, `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `AUTH_URL` to `.env.example` with generation/setup notes (Google Cloud Console OAuth client, redirect URI `http://localhost:3000/api/auth/callback/google` for dev).
- [x] Pass new env vars through `docker-compose.yml` to `app` service (`env_file` and/or explicit `environment` entries).
- [x] Document Google Cloud Console steps in README (create OAuth client, authorized redirect URIs for dev/prod). Retain password registration docs.

---

## 2. Prisma schema & migration

- [x] Update `User` model for Auth.js adapter: `passwordHash` optional (`String?`); keep `email` unique; relations to `Account[]`, `Session[]`.
- [x] Add adapter-required User fields: `emailVerified` (`DateTime?`, `@map("email_verified")`), optional `image`; rename Prisma field `displayName` → `name` with `@map("display_name")` (same DB column) and update app references — Auth.js adapter expects `name`, not `displayName`.
- [x] Add `Account`, `Session`, `VerificationToken` models per [@auth/prisma-adapter](https://authjs.dev/getting-started/adapters/prisma) schema.
- [x] Create and apply migration; run `prisma generate` in Docker.
- [x] Verify existing password users retain `password_hash` and data; new Google-only users have `null` password hash.

---

## 3. Auth.js configuration

- [x] Add root `auth.ts` for Auth.js (`handlers`, `auth`, `signIn`, `signOut`) — **Google provider** + **Credentials provider**, Prisma adapter, `trustHost` for Docker/proxy as needed. Keep `lib/auth.ts` for app helpers (`getCurrentUser`, email validation) importing from root `auth.ts`. Split into `auth.config.ts` (edge-safe) + `auth.ts` (Node) so middleware stays edge-compatible.
- [x] Configure **Credentials provider** `authorize`: lookup user by normalized email; reject if no `passwordHash`; `verifyPassword` via existing bcrypt helper; return user id/email/name on success. Extracted to `lib/credentials-authorize.ts` for testability.
- [x] Configure `pages.signIn` → `/login` (custom sign-in page with both methods).
- [x] Implement auto-link via `allowDangerousEmailAccountLinking: true` on Google provider (Google-verified email only): PrismaAdapter finds user by normalized email; if exists, ensure `Account` links to that `userId` (do not create duplicate user).
- [x] Implement **createUser** / profile mapping: set `name` from Google profile on new users only; preserve existing `name` on link (adapter default behavior for `allowDangerousEmailAccountLinking`).
- [x] Export `handlers` for `app/api/auth/[...nextauth]/route.ts` (`GET`, `POST`).
- [x] Export `auth`, `signIn`, `signOut` helpers for server components and actions.

---

## 4. Session & middleware migration

- [x] Replace iron-session usage with Auth.js `auth()` in middleware — protect `/`, `/settings/:path*` (match existing matcher).
- [x] Update `lib/auth.ts` (or equivalent) `getCurrentUser()` to read session via Auth.js and load user from Prisma.
- [x] Remove `lib/session.ts` iron-session config and `SESSION_SECRET` dependency (update `.env.example` and `docker-compose.yml`).
- [x] Remove `iron-session` dependency if fully unused.
- [x] Update all imports of `getSession`, `setSessionUser`, `destroySession` across app.

---

## 5. Password auth migration

- [x] Refactor `loginAction` to call Auth.js `signIn("credentials", { email, password, redirect: false })`; preserve generic error messages (no email enumeration).
- [x] Refactor `registerAction` to create user with bcrypt hash (unchanged validation); after register, sign in via Credentials.
- [x] Keep `/register` page and `RegisterForm`; keep `/login` password fields in `LoginForm`.
- [x] Keep `lib/password.ts` (bcrypt hash/verify) — required for Credentials provider and registration.
- [x] Update middleware public routes: `/login`, `/register`, `/api/auth/*` (matcher unchanged; `/api/auth/*` was already excluded).

---

## 6. Login & register UI

- [x] Update `/login` — keep email/password form; add **Sign in with Google** button (`signIn("google")` via server action); visual divider ("or continue with") between methods.
- [x] Style per [style-guide.md](../style-guide.md): primary button for password submit; secondary/outline provider-styled button for Google; `min-h-11` touch targets; card layout unchanged.
- [x] Authenticated users visiting `/login` or `/register` redirect to `/`.
- [x] Update logout control to use Auth.js `signOut`.

---

## 7. Account linking logic

- [x] Add `lib/auth-linking.ts` — `resolveUserForGoogleProfile({ email, googleSub, name })` with unit tests.
- [x] On link: attach `Account` to existing `userId`; do **not** overwrite non-empty `name`; retain `passwordHash` so password login still works.
- [x] On create: new `User` with `email`, `name`, `emailVerified` from Google, no `passwordHash`.
- [x] Handle edge case: `Account` already exists for provider → sign in as that user.

---

## 8. Docs & cleanup

- [x] Update README: add Google OAuth setup; **keep** password registration instructions.
- [x] Grep for `SESSION_SECRET`, `iron-session` — clean references; do **not** remove register/login docs.
- [x] Update `.env.example` comments; ensure no secrets committed.

---

## 9. Automated tests

- [x] Vitest: `lib/auth-linking.test.ts` — normalize email, link vs create paths.
- [x] Vitest: Credentials authorize paths — valid/invalid password, Google-only user (no hash).
- [x] Playwright: `tests/e2e/google-auth.spec.ts` — Google mock login, auto-link scenario.
- [x] Playwright: ensure existing auth/register E2E specs pass with Auth.js session (all 50 tests pass).
- [x] Add E2E OAuth mock strategy — test-only Credentials provider (`id: "test-google"`) registered only when `AUTH_E2E_GOOGLE_MOCK=1`; Playwright posts to `/api/auth/callback/test-google`.
- [x] Shared `loginAsTestUser` fixture: existing `registerUser` helper works unchanged for password flow; new specs call `signInWithGoogleMock`.

---

## 10. Smoke verification

- [ ] Walk through every check in [validation.md](validation.md) manually.
- [x] `docker compose up --build` — stack healthy; password sign-in works locally; Google sign-in works via test mock (requires real Google client id/secret in prod).
- [x] Existing password user: sign in with password → dashboard; then sign in with Google (same email) → same data. (Covered by `auto-links Google account to an existing password user` E2E.)
- [ ] Run **phase-security-check** subagent; resolve Critical and Warning findings.
- [ ] Fix any failures before marking Phase 8 complete.
