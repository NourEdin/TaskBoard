# Phase 8 — Google Auth: Requirements

Roadmap phase: **8 — Google Auth** · Spec date: 2026-07-06

See also: [mission.md](../mission.md) · [tech-stack.md](../tech-stack.md) · [roadmap.md](../roadmap.md) · [style-guide.md](../style-guide.md) · [ADR 0001: Use Auth.js](../adr/0001-use-auth-js-for-authentication.md) · [plan.md](plan.md) · [validation.md](validation.md)

---

## Summary

Phase 8 adds **Google OAuth sign-in** via **Auth.js (NextAuth v5)** while **keeping** existing email/password login and open registration from Phase 1. Engineers can sign in at `/login` with **Sign in with Google** or the existing email/password form; new users can still register at `/register`. Existing users who registered with email/password are **auto-linked** on first Google sign-in when the Google account's verified email matches their stored `users.email` — all existing todos, integrations, and Kimai mappings remain attached to the same user row. After linking, either sign-in method works for that account.

This satisfies the roadmap done-when: **Google OAuth sign-in alongside existing email/password login; auto-link to existing accounts by email; register/login/logout still work**. Stakeholder approval for Google OAuth is **granted** — the organizational gate is removed from [roadmap.md](../roadmap.md) and [mission.md](../mission.md).

Phase 7 (MVP polish) remains **skipped** per user decision; polish continues incrementally.

---

## In scope

- **Auth.js / NextAuth v5** — Add `next-auth@5` (Auth.js) with **Google provider** and **Credentials provider** (email/password); server-only OAuth client credentials.
- **Prisma adapter** — Auth.js Prisma adapter models (`Account`, `Session`, `VerificationToken` per adapter schema); migrate `User` to adapter-compatible shape.
- **User schema migration** — `passwordHash` remains for password users, **optional** (`null`) for Google-only users; retain `email` (unique); add adapter fields `emailVerified`, optional `image`; rename Prisma `displayName` → `name` (`@map("display_name")`, same column); existing rows unchanged until linked.
- **Password login (kept)** — Email/password form on `/login`; bcrypt verify via Credentials provider; same password rules as Phase 1 (min 8 characters).
- **Open registration (kept)** — `/register` unchanged in behavior: create user with hashed password; redirect to login or auto sign-in per existing UX.
- **Auto-link by email** — On Google callback, if a `User` exists with the same normalized email and no linked Google `Account` yet, attach the new `Account` to that user (preserve `userId` and all related data).
- **New Google users** — If no user with that email exists, create `User` + `Account` on first sign-in; default `name` from Google profile name, falling back to email local-part; no `passwordHash`.
- **Session migration** — Replace **iron-session** with Auth.js session (`auth()`, `signIn`, `signOut`); middleware and server components use Auth.js session helpers for **both** Google and password sign-in.
- **Login page** — `/login` shows RTG-branded card with **email/password form** and **Sign in with Google** (divider between methods); unauthenticated protected routes redirect here.
- **Logout** — Sign out via Auth.js `signOut`; clears session; redirects to `/login`.
- **Env & docs** — `AUTH_SECRET`, `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `AUTH_URL` in `.env.example`; README updated for Google sign-in setup and Google Cloud Console redirect URI; password registration docs retained.
- **Domain policy** — **Any Google account** may sign in (no Workspace domain allowlist in v1).
- **Automated tests** — Vitest for email normalization, account-linking resolver, and credentials authorize path; Playwright E2E for password login, Google login (mocked), register, protected routes, logout, and per-user isolation.

---

## Out of scope

| Item | Deferred to |
|------|-------------|
| Google Workspace domain restriction / allowlist | Later / env-driven if policy changes |
| Retiring password login or registration | Not in this phase — both kept per user decision |
| Password reset, email verification | Later / ops |
| Linking multiple OAuth providers (GitHub, Microsoft) | Later |
| Google Calendar OAuth | Phase 11 — Google Calendar (separate OAuth client/scopes) |
| Admin user management, deactivate/delete users | Later |
| Rate limiting, CAPTCHA on OAuth or login | Later |
| MVP polish (unified sorting, manual refresh, loading states) | Skipped Phase 7 — incremental |
| Forcing Google-only for new users | Later / policy change |

---

## Decisions

| Decision | Choice | Rationale |
|----------|--------|-----------|
| Phase | **8 — Google Auth** | User-confirmed; replaces skipped Phase 7 as next work item |
| Roadmap | **Phase 7 skipped**; Google Auth promoted from old Phase 13 to **Phase 8**; GitLab+ renumbered 9–15 | User choice (`keep_7_skipped`) |
| Stakeholder gate | **Removed** — approval granted | User confirmed `approved_remove_gate` |
| Spec branch | **`phase-8-google-auth-spec`** | User-confirmed naming |
| Implementation branch | **`phase-8-google-auth`** | Standard split |
| Spec directory | **`specs/2026-07-06-google-auth/`** | ISO date + short name |
| OAuth library | **Auth.js / NextAuth v5** with Google + Credentials providers | User choice; unified session for both methods |
| Session mechanism | **Auth.js session** (replace iron-session) | Single auth stack for Google and password |
| Password login | **Kept** — email/password form on `/login` | User decision (revised from google-only) |
| Open registration | **Kept** — `/register` with bcrypt password | User decision (revised from google-only) |
| Account linking | **Auto-link** on matching verified Google email to existing `User` | User choice `auto_link` |
| Allowed sign-ins | **Any Google account** | User choice `any_google` |
| Login identifier | **Email** (normalized lowercase) for both methods | Matches Phase 1 `users.email` unique constraint |
| Display name | **Google profile name** on Google create (`name` field); preserve existing `name` on link; register form unchanged | Avoid overwriting user-customized names on link |
| Dual sign-in | **Either method** after link — password or Google for same account | Natural outcome of keeping password + auto-link |
| Auth page styling | **RTG tokens** per [style-guide.md](../style-guide.md) | Login/register already branded; add Google button + divider |
| Automated tests | **Vitest + Playwright** — password flows unchanged; Google mocked | [tech-stack.md](../tech-stack.md#testing) |

---

## Automated test coverage

### Unit (Vitest)

- Email normalization: trim, lowercase for link lookup.
- Link resolver: existing user + new Google account → same `userId`; new email → new user; already-linked Google id → existing session user.
- Reject link when Google email missing or invalid.
- Credentials authorize: valid password → user; invalid password → null; user without `passwordHash` → null (Google-only account).

### E2E (Playwright)

- Unauthenticated `/` → redirect to `/login`.
- `/login` shows **both** password form and Google sign-in control.
- Password login → dashboard (existing flow, updated session mechanism).
- Register → login → password login → dashboard.
- Mocked successful OAuth → lands on dashboard with session.
- Logout → session cleared; `/` redirects to login.
- User A session cannot access User B data (existing isolation tests still pass).
- Auto-link: password user signs in with Google (same email) → same data visible.

Use a test-only OAuth bypass or Auth.js test credentials pattern for Google — document in plan; no real Google credentials in CI. Password E2E continues to use register + login helpers.

---

## Security considerations

- **Trust boundary** — OAuth callback (`/api/auth/*`), Credentials authorize, session cookie, middleware route protection.
- **Sensitive data** — `GOOGLE_CLIENT_SECRET`, `AUTH_SECRET` server-only; OAuth tokens in `Account` table (access/refresh); `password_hash` (bcrypt) for password users — all protected at rest.
- **Attack surface** — OAuth CSRF/state, open redirect on callback, session fixation, account takeover via email collision (mitigated: Google-verified email only for auto-link), credential stuffing on password form, auth bypass on protected routes.
- **OWASP focus** — A01 (access control), A04 (crypto — secrets in env, bcrypt), A07 (auth failures — fail closed, generic login errors), A09 (no tokens in logs/UI).

Validation: [validation.md § Security checks](validation.md#security-checks) · Baseline: [security-baseline.md](../security-baseline.md)

---

## References

- [Roadmap Phase 8](../roadmap.md) — Done when: Google OAuth + password login; auto-link; register/login/logout work
- [Mission](../mission.md) — Security at trust boundaries; per-user data isolation
- [Tech stack](../tech-stack.md) — Auth.js upgrade path; PostgreSQL users
- [Style guide](../style-guide.md) — Login card, primary button, touch targets
- [Phase 1 spec](../2026-06-22-auth/requirements.md) — Password auth baseline; extended, not replaced
