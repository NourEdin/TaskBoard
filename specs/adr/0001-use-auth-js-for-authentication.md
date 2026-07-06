# ADR 0001: Use Auth.js for authentication

**Status:** Accepted  
**Date:** 2026-07-06  
**Phase:** [8 — Google Auth](../roadmap.md)  
**Spec:** [specs/2026-07-06-google-auth/](../2026-07-06-google-auth/requirements.md)

---

## Context

RTG Task Board shipped **Phase 1** auth with **email/password**, **bcrypt**, and **iron-session** (encrypted HTTP-only cookie holding `userId`). That satisfied MVP needs: register, login, logout, and per-user data isolation for todos and integrations (phases 2–6).

The [roadmap](../roadmap.md) always planned **Google OAuth sign-in** as a later phase (originally phase 13, now **phase 8**). Phase 1 deliberately deferred OAuth to avoid Google Cloud setup, stakeholder approval, and extra schema complexity before the app had integration value.

Phase 8 adds Google sign-in while **keeping** password login and open registration. Requirements:

- **Google OAuth** — authorization code flow, callback route, token exchange, account linking by email
- **Password login** — existing bcrypt credentials path
- **One session model** — middleware and server components must treat both sign-in methods identically
- **Prisma / PostgreSQL** — users, OAuth accounts, sessions persisted in the existing database
- **Docker-first** — runs in the `app` container; secrets via env vars

Every feature after phase 1 scopes data by `userId`; only the **login boundary** changes in phase 8.

---

## Decision

Adopt **[Auth.js](https://authjs.dev/)** (`next-auth` v5) as the single authentication library for RTG Task Board, replacing **iron-session**.

Configuration:

| Concern | Choice |
|---------|--------|
| OAuth (Google) | Auth.js **Google** provider |
| Email/password | Auth.js **Credentials** provider (bcrypt verify against `users.password_hash`) |
| Persistence | **@auth/prisma-adapter** — `User`, `Account`, `Session`, `VerificationToken` models |
| Session | Auth.js session cookie via `auth()`, `signIn()`, `signOut()` |
| Account linking | Auto-link Google `Account` to existing `User` when verified email matches |
| Calendar OAuth | **Separate** OAuth client and phase (11) — not shared with sign-in |

Phase 1 iron-session code (`lib/session.ts`, `SESSION_SECRET`) is removed after migration.

Implementation is specified in [2026-07-06-google-auth](../2026-07-06-google-auth/plan.md).

---

## Alternatives considered

### 1. Keep iron-session; add custom Google OAuth

Implement Google redirect, callback, token exchange, and account linking manually (e.g. `google-auth-library` + new API routes), while password login continues on iron-session.

**Rejected because:**

- Two parallel session mechanisms (iron-session cookie vs OAuth session handling)
- Middleware and `getCurrentUser()` must branch on sign-in method
- OAuth security details (state, PKCE, callback validation) must be maintained in-house
- More code to test and audit for phase-security-check

### 2. Keep iron-session; use Auth.js only for Google

Run Auth.js for Google OAuth but leave password login on iron-session with a bridge layer.

**Rejected because:**

- Still two session cookies or a custom bridge to unify `userId`
- Logout, session refresh, and middleware stay duplicated
- Credentials provider is well-supported; unifying both paths in Auth.js is simpler long-term

### 3. Adopt Auth.js in Phase 1 (from the start)

Use Auth.js + Prisma adapter from the first auth phase, with Credentials provider only until Google shipped.

**Not chosen at the time (Phase 1) because:**

- Google OAuth was stakeholder-gated and not needed for MVP (phases 0–6)
- iron-session was the smallest slice for register/login/logout ([Phase 1 spec](../2026-06-22-auth/requirements.md))
- Auth.js would have added adapter schema and OAuth plumbing before any OAuth requirement

**Revisited in Phase 8:** OAuth is now in scope; migration cost is acceptable.

### 4. Hosted identity (Auth0, Clerk, Firebase Auth, etc.)

**Rejected because:**

- Self-hosted internal deployment is a [mission](../mission.md) constraint
- Per-user integration tokens already live in our Postgres; external IdP adds another trust boundary and cost
- Team size and solo-fast pace favor a library over a managed service

### 5. Passport.js or Lucia

Viable Node auth libraries.

**Rejected because:**

- Auth.js has first-class **Next.js App Router** integration and documented **Google + Credentials + Prisma** patterns
- Larger ecosystem and examples for Next.js OAuth callbacks (`/api/auth/[...nextauth]`)
- Phase 8 spec and team familiarity targeted Auth.js explicitly

---

## Consequences

### Positive

- **Single auth stack** for Google and password — one middleware path, one session API
- **OAuth handled by a maintained library** — state, callbacks, token storage conventions
- **Prisma adapter** aligns with existing ORM and migration workflow
- **Upgrade path honored** — task/integration code continues to key off `userId`; no rewrite of Jira/Kimai/todo logic
- **E2E** — password flows reuse register/login; Google can be mocked at the Auth.js callback boundary

### Negative / costs

- **Migration work in Phase 8** — replace iron-session, extend Prisma schema, update middleware and all session imports
- **Schema change** — `User` gains Auth.js fields (`emailVerified`, `image`, `name` mapping); new `accounts` / `sessions` tables
- **Env requirements** — `AUTH_SECRET`, `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `AUTH_URL`; Google Console redirect URIs must include `/api/auth/callback/google`
- **Dependency weight** — heavier than iron-session alone (acceptable now that OAuth is required)
- **Credentials + database sessions** — Auth.js Credentials with Prisma adapter needs careful configuration; documented in phase plan

### Neutral / follow-ups

- Google Calendar (phase 11) uses a **separate** OAuth client — do not reuse sign-in client or scopes
- Password login remains supported per product decision; retiring it later would be a new ADR
- Legacy `password_hash` rows stay in DB; column nullable for Google-only users
- Run **phase-security-check** after implementation ([security-baseline.md](../security-baseline.md))

---

## References

- [Auth.js documentation](https://authjs.dev/)
- [Prisma adapter](https://authjs.dev/getting-started/adapters/prisma)
- [Google provider](https://authjs.dev/getting-started/providers/google)
- [Phase 8 requirements](../2026-07-06-google-auth/requirements.md)
- [Phase 1 auth spec](../2026-06-22-auth/requirements.md) — superseded session mechanism only; user model intent preserved
- [Tech stack — Auth](../tech-stack.md#auth)
