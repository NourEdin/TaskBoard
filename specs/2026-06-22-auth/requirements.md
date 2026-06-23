# Phase 1 — Auth & users: Requirements

Roadmap phase: **1 — Auth & users** · Spec date: 2026-06-22

See also: [mission.md](../mission.md) · [tech-stack.md](../tech-stack.md) · [roadmap.md](../roadmap.md) · [style-guide.md](../style-guide.md) · [plan.md](plan.md) · [validation.md](validation.md)

---

## Summary

Phase 1 adds per-user authentication on top of the Phase 0 scaffold. The app connects to PostgreSQL via Prisma, stores users with bcrypt-hashed passwords, and issues an HTTP-only session cookie after login. Engineers can self-register with email and password, sign in, and sign out. The home route `/` is protected: unauthenticated visitors are redirected to `/login`. After authentication, `/` remains a minimal page (heading + signed-in context and logout) until Phase 3 builds the dashboard shell.

This satisfies the roadmap done-when: **register/login/logout; password hashing; session cookie**.

---

## In scope

- **PostgreSQL connection** — App connects to `db` via `DATABASE_URL`; Compose stack remains runnable with `docker compose up`.
- **Prisma ORM** — Schema, migrations, and generated client for the `users` table.
- **`users` table** — `email` (unique login identifier), `password_hash`, `display_name` (optional), timestamps.
- **Password hashing** — bcrypt before persist; never store or log plaintext passwords.
- **Session cookie** — HTTP-only encrypted cookie via **iron-session** (spec default where user deferred library choice); session holds user id; cleared on logout.
- **Register** — Open self-registration at `/register` (email, password, optional display name).
- **Login / logout** — `/login` form; successful login sets session and redirects to `/`; logout clears session and redirects to `/login`.
- **Route protection** — Middleware (or equivalent App Router guard) redirects unauthenticated requests for `/` to `/login`; `/login` and `/register` remain public.
- **Minimal authenticated home** — `/` shows "Task Board" (or existing heading) plus signed-in indicator (e.g. email or display name) and a logout control.
- **Env & docs** — `DATABASE_URL`, session secret in `.env.example`; README updated for auth flow and first-user registration.

---

## Out of scope

| Item | Deferred to |
|------|-------------|
| Manual todos CRUD | Phase 2 — Manual todos |
| Dashboard layout, nav shell, task list | Phase 3 — Dashboard shell |
| Google OAuth sign-in | Phase 13 — Google Auth (stakeholder-gated) |
| Password reset, email verification, invite codes | Later / ops |
| Admin user management, deactivate/delete users | Later |
| Rate limiting, CAPTCHA, account lockout | Later (basic validation only in Phase 1) |
| `user_settings`, `integration_credentials` tables | Phases 4+ / 11 |
| Per-user data on `/` beyond auth context | Phase 2+ |
| Full RTG branding (fonts, dark theme, design tokens) | Phase 3 — Dashboard shell ([style-guide.md](../style-guide.md)) |

---

## Decisions

| Decision | Choice | Rationale |
|----------|--------|-----------|
| ORM & migrations | **Prisma** | User choice; typed client, migration workflow fits solo iteration |
| Password hashing | **bcrypt** | User choice; aligns with [tech-stack.md](../tech-stack.md) |
| Session mechanism | **iron-session** (encrypted HTTP-only cookie) | User deferred; tech-stack prefers session cookie over Basic auth; minimal deps; phase 13 OAuth can layer without rewriting data access |
| Login identifier | **Email** | User choice; unique constraint on `users.email` |
| Registration | **Open self-registration** at `/register` | User choice; internal deployment, no invite gate for MVP |
| Route protection | **Protect `/`** — redirect to `/login` | User choice; authenticated home becomes the entry point |
| Display name | **Optional on register**; default to email local-part if omitted | Matches tech-stack `display_name`; keeps register form small |
| Session secret | **`SESSION_SECRET` env var** (32+ random bytes) | Required for iron-session; documented in `.env.example` |
| Password rules (Phase 1) | **Min 8 characters**; no complexity rules | Boring default; tighten later if policy requires |
| App→DB in Compose | **Required** — app fails fast if DB unreachable on auth routes | Phase 0 intentionally had no DB coupling; Phase 1 owns the connection |
| Google OAuth prep | **None in Phase 1** | Tech-stack upgrade path in phase 13; keep auth module replaceable at the boundary |
| Auth page styling | **Minimal / unstyled OK** | Full RTG theme lands in Phase 3; avoid off-brand colors if styling early |

---

## Security considerations

- **Trust boundary** — Session cookie and password handling; `/` protected by middleware.
- **Sensitive data** — `password_hash` (bcrypt); session payload (user id only in iron-session).
- **Attack surface** — `/register`, `/login`, logout server actions; primary risks: weak session secret, plaintext passwords, session fixation, auth bypass on `/`.

Validation: [validation.md § Security checks](validation.md#security-checks) · Baseline: [security-baseline.md](../security-baseline.md)

---

## References

- [Roadmap Phase 1](../roadmap.md) — Done when: register/login/logout; password hashing; session cookie
- [Mission](../mission.md) — Security at trust boundaries; per-user data isolation (foundation for later phases)
- [Tech stack](../tech-stack.md) — PostgreSQL `users` table; bcrypt/argon2; HTTP-only session cookie
- [Style guide](../style-guide.md) — Branding deferred to Phase 3; auth forms should not block later token adoption
- [Phase 0 scaffold](../2026-06-22-scaffold/requirements.md) — Prior art; app had no DB connection until this phase
