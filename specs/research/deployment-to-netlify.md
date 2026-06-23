# Deployment to Netlify (research)

Research notes for hosting RTG Task Board outside the current Docker Compose stack. Covers Netlify constraints, database options, migration strategies, and concrete configuration/code changes per approach.

**Status:** Research only — not implemented in the repo. Local development remains Docker-first per [tech-stack.md](../tech-stack.md).

**Related:** [mission.md](../mission.md) targets a single self-hosted internal deployment for RTG; Netlify free tier is better suited to demos/prototypes unless paired with proper access controls.

---

## Summary

| Question | Answer |
|----------|--------|
| Can we deploy to free Netlify? | **Yes** for the Next.js app |
| Does Netlify host PostgreSQL? | **No** (any tier) |
| What blocks a drop-in deploy? | Database must live elsewhere; serverless needs connection pooling |
| Smallest change path | Netlify + external Postgres (e.g. Supabase) + env vars |
| Recommended migration strategy (when ready) | **Option B** — GitHub Actions runs `prisma migrate deploy`, then triggers Netlify via deploy hook |

---

## Current stack (what we're deploying)

| Piece | In repo today |
|-------|----------------|
| Framework | Next.js 15 App Router + React + TypeScript |
| ORM | Prisma (`prisma/schema.prisma`, migrations under `prisma/migrations/`) |
| Database | PostgreSQL 16 (Docker `db` service locally) |
| Auth | `iron-session` HTTP-only cookie; users in `users` table |
| Server features | Server Actions (`app/actions/auth.ts`), middleware (`middleware.ts`) |
| Local orchestration | Docker Compose (`app` + `db`) |
| Build | `prisma generate && next build` (`package.json`) |
| Migrations (prod) | `npm run db:migrate` → `prisma migrate deploy` |

Netlify can run this Next.js app. It cannot run the `db` container or replace Postgres with an on-platform database.

---

## Platform fit

### What works on Netlify without rewrites

- Next.js 15 App Router
- Server Actions
- Middleware
- `iron-session` (set `SESSION_SECRET`; HTTPS is automatic on Netlify)
- Prisma against an **external** Postgres URL

### What does not work on Netlify as-is

- Docker Compose (`docker-compose.yml` is local/self-hosted only)
- Bundled PostgreSQL (`db` service)
- SQLite on disk (serverless filesystem is ephemeral)
- `DATABASE_URL=...@db:5432/...` (Docker hostname)

### Product / security note

The mission spec describes an **internal** RTG deployment with per-user encrypted integration tokens. Netlify free tier is public cloud with cold starts and usage limits. Acceptable for demos; production internal hosting should prefer self-hosted Docker or a private VPS (Railway, Render, Fly, RTG infra).

---

## Database options when using Netlify

### Option 1 — External PostgreSQL (recommended)

Keep Prisma + Postgres. Host the database on a managed provider.

| Provider | Notes |
|----------|--------|
| **Supabase** | Free Postgres tier; direct + pooler URLs; good Netlify pairing |
| **Neon** | Free tier; serverless-friendly pooling; Netlify has optional Neon integration |
| **Netlify DB** | Neon-backed; check current free-tier limits |

**Code changes:** Minimal — env vars + optional `directUrl` in Prisma (see below).

**Configuration:**

| Variable | Purpose |
|----------|---------|
| `DATABASE_URL` | **Pooled** connection string (app runtime on Netlify) |
| `DIRECT_DATABASE_URL` | **Direct** connection string (migrations) |
| `SESSION_SECRET` | ≥ 32 characters (`openssl rand -base64 32`) |

**Prisma schema change** (not yet in repo):

```prisma
datasource db {
  provider  = "postgresql"
  url       = env("DATABASE_URL")
  directUrl = env("DIRECT_DATABASE_URL")
}
```

**Why two URLs:** Netlify runs serverless functions. A pooler (Supabase transaction mode on port `6543`, or Neon pooled URL) avoids exhausting Postgres connection limits. Migrations need a direct connection (`db.<ref>.supabase.co:5432`).

**Supabase connection strings** (Project Settings → Database):

- **Direct** — migrations (`prisma migrate deploy`)
- **Pooler → Transaction mode** — app runtime

URL-encode special characters in the database password.

---

### Option 2 — All-in-one platforms (skip Netlify)

Run app + Postgres on one provider; closest to current Docker mental model.

| Platform | Fit |
|----------|-----|
| **Railway** | App + Postgres in one project; Docker-friendly |
| **Render** | Web service + managed Postgres (free tiers may sleep) |
| **Fly.io** | Can run existing `Dockerfile` + Postgres |

**Code changes:** Mostly deployment config (Dockerfile or platform buildpack). Prisma schema can stay PostgreSQL-only without `directUrl` if the platform gives a single long-lived Node process (not strict serverless).

**Configuration:** `DATABASE_URL` pointing at provider Postgres; `SESSION_SECRET`; run `prisma migrate deploy` on deploy or in CI.

---

### Option 3 — Replace PostgreSQL (not recommended for this project)

| Alternative | Trade-off |
|-------------|-----------|
| **Turso (LibSQL)** | Prisma supports it; requires schema migration off Postgres |
| **Netlify Blobs / KV** | Not relational; poor fit for users, sessions, future integrations |
| **SQLite on Netlify** | **Does not work** — no persistent disk |

Given roadmap (users, encrypted tokens, manual todos, per-user isolation), staying on Postgres with an external host is the right call if using Netlify.

---

## Migration deployment strategies

Prisma owns migrations in `prisma/migrations/`. Supabase is Postgres — **do not** maintain a parallel `supabase/migrations/` unless abandoning Prisma.

| Command | When |
|---------|------|
| `prisma migrate dev` | **Local only** — creates migration files |
| `prisma migrate deploy` | **Production** — applies pending SQL to target DB |

State is tracked in `_prisma_migrations` on the target database.

### Option A — Migrate during Netlify build

**Flow:** `git push` → Netlify build runs `prisma migrate deploy` then `next build`.

**`netlify.toml` example:**

```toml
[build]
  command = "npx prisma migrate deploy && npm run build"
```

**Netlify env vars:** `DATABASE_URL` (pooler), `DIRECT_DATABASE_URL` (direct), `SESSION_SECRET`.

| Pros | Cons |
|------|------|
| Automatic; no extra CI | Build fails if DB down; every deploy needs DB access |
| Single pipeline | Netlify build and DB coupled |

**Code changes:** `directUrl` in `schema.prisma`, `netlify.toml`.

---

### Option B — GitHub Actions migrate, then Netlify deploy (chosen approach)

**Flow:** `git push` → GitHub Actions `prisma migrate deploy` → on success, POST Netlify deploy hook → Netlify builds app only.

```mermaid
flowchart LR
  Push[push to main] --> GA[GitHub Actions]
  GA --> Migrate[prisma migrate deploy]
  Migrate --> Supabase[(Supabase Postgres)]
  Migrate --> Hook[Netlify deploy hook]
  Hook --> Netlify[Netlify build + deploy]
```

**Why disable Netlify auto-build on push:** Otherwise Netlify and GitHub Actions run in parallel; the app could deploy before migrations finish.

| Pros | Cons |
|------|------|
| Migrations decoupled from frontend builds | Extra CI + Netlify hook setup |
| Easier to debug failed migrations | Two systems to configure |

**Code changes:**

1. `directUrl` in `prisma/schema.prisma`
2. `.github/workflows/deploy.yml` (example below)
3. `netlify.toml` with build command **only** `npm run build` (no migrate)

**Example `.github/workflows/deploy.yml`:**

```yaml
name: Deploy

on:
  push:
    branches: [main]

jobs:
  migrate:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version: "20"
          cache: npm
      - run: npm ci
      - run: npx prisma migrate deploy
        env:
          DATABASE_URL: ${{ secrets.DIRECT_DATABASE_URL }}
          DIRECT_DATABASE_URL: ${{ secrets.DIRECT_DATABASE_URL }}

  deploy:
    needs: migrate
    runs-on: ubuntu-latest
    steps:
      - run: curl -X POST -d {} ${{ secrets.NETLIFY_DEPLOY_HOOK }}
```

**GitHub secrets** (Settings → Secrets and variables → Actions):

| Secret | Value |
|--------|--------|
| `DIRECT_DATABASE_URL` | Supabase **direct** URL (port `5432`) |
| `NETLIFY_DEPLOY_HOOK` | URL from Netlify deploy hooks |

**Netlify env vars** (Site configuration → Environment variables):

| Variable | Value |
|----------|--------|
| `DATABASE_URL` | Supabase **pooler** (transaction mode, port `6543`) |
| `DIRECT_DATABASE_URL` | Supabase **direct** (optional at runtime; keep in sync) |
| `SESSION_SECRET` | `openssl rand -base64 32` |

**Netlify settings:**

- Import site from GitHub; branch `main`
- Build command: `npm run build`
- **Disable** automatic builds on push
- Create deploy hook → store URL in `NETLIFY_DEPLOY_HOOK`

---

### Option C — Manual migrations

**Flow:** Run `prisma migrate deploy` from a developer machine or one-off job; Netlify deploys separately.

```bash
export DIRECT_DATABASE_URL="postgresql://postgres.[ref]:[password]@db.[ref].supabase.co:5432/postgres"
export DATABASE_URL="$DIRECT_DATABASE_URL"
npx prisma migrate deploy
```

| Pros | Cons |
|------|------|
| Fine for first-time bootstrap | Easy to forget; not repeatable |
| No CI required | Human error risk |

Use for initial Supabase setup only; prefer A or B for ongoing work.

---

## Checklist — Option B (Supabase + GitHub Actions + Netlify)

Use when implementing deployment. Nothing below is done in the repo yet unless checked off in a future implementation PR.

### Phase 1 — Supabase

- [ ] Create Supabase project
- [ ] Save database password
- [ ] Copy **direct** connection string (`:5432`)
- [ ] Copy **pooler → transaction mode** string (`:6543`)
- [ ] URL-encode password special characters if connection fails

### Phase 2 — Code changes

- [ ] Add `directUrl` to `prisma/schema.prisma`
- [ ] Add `.github/workflows/deploy.yml`
- [ ] Add `netlify.toml` (`command = "npm run build"` only)
- [ ] Commit and push to `main`

### Phase 3 — GitHub secrets

- [ ] `DIRECT_DATABASE_URL` — Supabase direct string
- [ ] `NETLIFY_DEPLOY_HOOK` — after Netlify site exists

### Phase 4 — Netlify

- [ ] Import repo from GitHub; deploy branch `main`
- [ ] Set env vars: `DATABASE_URL` (pooler), `DIRECT_DATABASE_URL`, `SESSION_SECRET`
- [ ] Disable automatic builds on push
- [ ] Create deploy hook → add to GitHub as `NETLIFY_DEPLOY_HOOK`

### Phase 5 — Verify first deploy

- [ ] GitHub Actions: `migrate` job green; `deploy` job triggers hook
- [ ] Supabase Table Editor: `users` + `_prisma_migrations` exist
- [ ] Netlify deploy succeeds; site loads over HTTPS
- [ ] Register user; row appears in Supabase `users`
- [ ] Login/logout works (secure cookies on HTTPS)

### Phase 6 — Ongoing schema changes

- [ ] Local: `docker compose exec app npm run db:migrate:dev -- --name <description>`
- [ ] Commit `prisma/migrations/*`
- [ ] Merge to `main` → Actions migrate → deploy hook → Netlify

**Never** run `prisma migrate dev` against Supabase.

---

## Checklist — Option A (migrate in Netlify build)

Shorter setup; migrations and app deploy in one step.

### Supabase

- [ ] Same as Phase 1 above

### Code

- [ ] Add `directUrl` to `prisma/schema.prisma`
- [ ] Add `netlify.toml` with `command = "npx prisma migrate deploy && npm run build"`

### Netlify

- [ ] Import repo; enable auto-deploy on `main`
- [ ] Env vars: `DATABASE_URL` (pooler), `DIRECT_DATABASE_URL`, `SESSION_SECRET`

### GitHub

- [ ] No workflow required for migrations

---

## Checklist — Option 2 platforms (Railway / Render / Fly)

No Netlify; app and DB on one provider.

### General

- [ ] Create project; provision PostgreSQL
- [ ] Set `DATABASE_URL` from provider
- [ ] Set `SESSION_SECRET`
- [ ] Deploy via Dockerfile or platform Node build (`npm run build` + `npm start`)
- [ ] Run `prisma migrate deploy` on release (platform hook or CI)

### Fly.io (Docker-aligned)

- [ ] Use existing `Dockerfile` production target
- [ ] Attach Fly Postgres or external `DATABASE_URL`
- [ ] `fly deploy`; migrate via release command or CI

### Railway / Render

- [ ] Connect GitHub repo
- [ ] Add Postgres plugin/service
- [ ] Build: `npm run build`; start: `npm start`
- [ ] Add release/migrate step: `npx prisma migrate deploy`

**Prisma `directUrl`:** Optional if not using strict serverless; required if the platform scales to many short-lived instances without pooling.

---

## Configuration reference

### Environment variables by role

| Variable | Local (Docker) | Netlify runtime | GitHub Actions (migrate) |
|----------|----------------|-----------------|--------------------------|
| `DATABASE_URL` | `postgresql://...@db:5432/...` | Supabase **pooler** | Supabase **direct** (for migrate job) |
| `DIRECT_DATABASE_URL` | Same as above (optional locally) | Supabase **direct** | Supabase **direct** |
| `SESSION_SECRET` | `.env` | Netlify env | Not needed |
| `POSTGRES_*` | `.env` / Compose | N/A (Supabase manages) | N/A |

### Files to add or change (Netlify paths)

| File | Option A | Option B | Not in repo today |
|------|----------|----------|-------------------|
| `prisma/schema.prisma` | Add `directUrl` | Add `directUrl` | Yes |
| `netlify.toml` | Migrate + build | Build only | Yes |
| `.github/workflows/deploy.yml` | — | Migrate + hook | Yes |
| `lib/db.ts` | No change | No change | — |
| `Dockerfile` / Compose | Unchanged for local dev | Unchanged for local dev | — |

---

## Troubleshooting

| Symptom | Likely cause | Fix |
|---------|--------------|-----|
| Migrate: connection refused | Wrong URL or IPv6 | Use direct URL; check password encoding |
| App: DB errors on Netlify | `DATABASE_URL` is Docker host or direct without pooler | Use Supabase pooler (transaction mode) |
| `SESSION_SECRET must be set` | Missing on Netlify | Set ≥ 32 char secret |
| Prisma client missing at build | `postinstall` not run | Ensure `npm ci` / `npm install` on Netlify |
| App live before schema ready | Parallel Netlify + CI builds | Disable Netlify auto-build; use Option B hook |
| Duplicate migration systems | SQL editor + Prisma | Only use `prisma/migrations/` |

---

## Recommendations

| Goal | Path |
|------|------|
| Demo on free Netlify with least ongoing thought | **Option A** — migrate in Netlify build + Supabase |
| Cleaner separation (chosen) | **Option B** — GitHub Actions + deploy hook + Supabase |
| Match internal RTG hosting spec | Self-hosted Docker Compose or private VPS |
| One vendor, minimal Netlify | Railway / Render / Fly + Postgres |

When implementation starts, prefer a single PR that adds `directUrl`, `netlify.toml`, and `.github/workflows/deploy.yml` together with README deploy section — keep local Docker workflow unchanged.
