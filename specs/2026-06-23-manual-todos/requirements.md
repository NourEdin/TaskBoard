# Phase 2 — Manual todos: Requirements

Roadmap phase: **2 — Manual todos** · Spec date: 2026-06-23

See also: [mission.md](../mission.md) · [tech-stack.md](../tech-stack.md) · [roadmap.md](../roadmap.md) · [style-guide.md](../style-guide.md) · [plan.md](plan.md) · [validation.md](validation.md)

---

## Summary

Phase 2 adds a personal todo list for each authenticated user. Manual todos are stored in PostgreSQL via Prisma (`manual_todos` table), scoped to the signed-in user. Engineers can create, read, update (toggle complete, edit title), and delete todos on the authenticated home route `/`. The list appears on `/` styled per [style-guide.md](../style-guide.md) — dark theme, RTG fonts, semantic color tokens, and task-list component patterns — on the same page that Phase 1 uses for the signed-in shell. Phase 3 adds the full dashboard layout (nav, focus section, integration badges); Phase 2 establishes shared design tokens and on-brand todo UI.

This satisfies the roadmap done-when: **CRUD manual todos; appear on dashboard** (interpreted as the authenticated home surface that becomes the dashboard in Phase 3).

---

## In scope

- **`manual_todos` table** — Prisma model with `userId` foreign key, `title`, `completed`, timestamps; migration applied in Docker.
- **Per-user isolation** — Every query and mutation filters by session `userId`; users never see or modify another user's todos.
- **Create** — Add a todo with a non-empty title (inline form or equivalent on `/`).
- **Read** — List the current user's todos on `/` (newest first by `createdAt` unless empty).
- **Update** — Toggle `completed`; edit `title` (inline or small edit control).
- **Delete** — Remove a todo permanently.
- **Empty state** — When the user has no todos, show centered `muted-foreground` copy and a primary add action per [style-guide.md](../style-guide.md) empty-state pattern.
- **Server-side mutations** — Server actions (consistent with Phase 1 auth) with basic validation and revalidation of `/`.
- **Auth unchanged** — Register/login/logout and route protection from Phase 1 remain intact.
- **Design tokens** — Semantic CSS variables in `app/globals.css` (`--background`, `--foreground`, `--primary`, `--card`, `--border`, etc.) wired into Tailwind `@theme`; no hard-coded hex in todo components.
- **Typography** — Raleway (body/UI) and Nunito Sans (headings) via `next/font/google` in `app/layout.tsx`; page title uses `font-display`, body copy uses `font-sans`.
- **Dark-first layout** — Page background `bg-background`, text `text-foreground`; todo surfaces use `bg-card border border-border rounded-[var(--radius)]`.
- **Todo list UI** — Task rows follow style-guide list patterns: border-separated rows, hover `bg-muted/50`, completed titles visually muted (`text-muted-foreground` + line-through or equivalent).
- **Forms & buttons** — Add-todo input and actions use style-guide input/button variants (primary submit, ghost/secondary row actions, destructive delete).
- **Manual source badge** — Neutral `muted-foreground` chip on each row per style-guide source-badge table (integration colors deferred until Phase 4+).
- **Shared tokens with auth** — Login/register pages updated to use the same tokens (style guide: auth and dashboard share one theme); remove Phase 1 neutral/light-only styling where present.
- **Responsive layout** — Home, auth forms, and todo list follow [style-guide.md](../style-guide.md#responsive-design): mobile-first, no horizontal scroll at 320px+, touch-friendly controls, stacked forms on narrow viewports.
- **Automated tests** — Vitest unit tests for todo validation and data-access isolation; Playwright E2E for CRUD and cross-user boundaries per [tech-stack.md](../tech-stack.md#testing).

---

## Out of scope

| Item | Deferred to |
|------|-------------|
| Dashboard shell, nav, focus section | Phase 3 — Dashboard shell |
| Integration source badges (Jira, GitLab, Kimai, Calendar) | Phases 4+ / Phase 3 shell |
| Top nav bar, logo wordmark, `max-w-7xl` dashboard layout | Phase 3 — Dashboard shell |
| Due dates, priorities, tags, descriptions | Later |
| Drag-and-drop reorder, manual sort order | Later |
| Jira / GitLab / Kimai / Calendar tasks | Phases 4+ |
| Bulk actions (select all, clear completed) | Later |
| LLM-assisted todo creation | Phase 14 — Internal LLM todos |
| Sharing todos between users | Never in v1 (per-user isolation) |
| Soft delete / archive | Later |

---

## Decisions

| Decision | Choice | Rationale |
|----------|--------|-----------|
| Todo fields | **`title` (required), `completed` (boolean, default false)** | Smallest useful slice; matches tech-stack `manual_todos` intent |
| Sort order | **`createdAt` descending** (newest first) | Boring default; custom order deferred |
| UI location | **`/` authenticated home** — todo list below signed-in header | Roadmap "appear on dashboard"; Phase 3 refactors into dashboard shell without changing data model |
| Mutations | **Next.js server actions** | Matches Phase 1 auth pattern; keeps secrets and DB access server-side |
| Title validation | **Trim whitespace; min 1 char, max 500 chars** | Prevent empty todos; cap length for sanity |
| Complete toggle | **Immediate server action** (no separate "save" for boolean) | Fast daily-driver UX |
| Title edit | **Inline edit or small form per row** | Full modal/over-engineering deferred |
| Styling | **[style-guide.md](../style-guide.md) semantic tokens + fonts** on `/`, auth pages, and todo components | Establishes shared theme before Phase 3 dashboard shell; avoids rework and off-brand Phase 1 neutrals |
| Completed todo appearance | **`text-muted-foreground` + line-through** on title | Quiet chrome; content state clear without animation |
| Delete control | **Ghost or outline + `destructive` text** | Style-guide destructive pattern; not a large red fill |
| Focus rings | **`ring-2 ring-ring ring-offset-2 ring-offset-background`** on inputs and interactive controls | Matches style-guide input focus spec |
| Responsive layout | **Mobile-first per style guide** — stack forms/rows on narrow screens; `px-4` gutters; 44px min touch targets | Daily driver on laptop and phone; no desktop-only todo UI |
| Cascade delete | **`onDelete: Cascade` from User → ManualTodo** | Orphan rows avoided if user deleted later (user delete not in scope yet) |
| API routes | **None** — server actions only | No public REST surface needed for MVP |
| Unit tests | **Vitest** — `lib/todos` validation + scoped CRUD with mocked Prisma | Fast regression guard; runs in Docker via `npm test` |
| E2E tests | **Playwright** — auth + todo CRUD + user isolation smoke | Covers trust boundaries manual checks are easy to skip |
| Test gate | **`npm test` and `npm run test:e2e` pass** before merge | Project standard from Phase 2 ([tech-stack.md](../tech-stack.md#testing)) |

---

## Automated test coverage

Per [tech-stack.md](../tech-stack.md#testing). Implement in Phase 2; extend in later phases.

### Unit (`lib/todos.test.ts` or equivalent)

| Area | Cases |
|------|--------|
| Title validation | Rejects empty, whitespace-only, and titles over 500 chars; trims valid titles |
| `createTodo` | Persists with correct `userId`; returns created row |
| `listTodos` | Returns only the requesting user's todos; newest-first by `createdAt` |
| `updateTodo` | Updates title and `completed` when `id` + `userId` match; no update when `userId` mismatches |
| `deleteTodo` | Deletes when `id` + `userId` match; no delete when `userId` mismatches |

Use a mocked Prisma client or in-memory test double — no running browser required.

### E2E (`tests/e2e/manual-todos.spec.ts` or equivalent)

Requires Compose stack up (`app` + `db` migrated). Base URL `http://localhost:3000` (or `PLAYWRIGHT_BASE_URL`).

| Flow | Cases |
|------|--------|
| Auth gate | Unauthenticated visit to `/` redirects to `/login` |
| Create & list | Register or login, add todo, assert visible on `/` |
| Toggle complete | Mark todo done; assert completed styling or state |
| Delete | Remove todo; assert absent after reload |
| Isolation | User A creates todo; User B logs in; todo not visible |

Optional in Phase 2: edit-title E2E if inline edit is implemented; title validation error E2E.

---

## Security considerations

- **Trust boundary** — Todo CRUD server actions; all data scoped to session user.
- **Sensitive data** — Todo titles (user-generated content); no integration tokens in this phase.
- **Attack surface** — Create/update/delete server actions; primary risks: IDOR via todo id, missing `userId` filter, XSS in title display, unvalidated input length.

Validation: [validation.md § Security checks](validation.md#security-checks) · Baseline: [security-baseline.md](../security-baseline.md)

---

## References

- [Roadmap Phase 2](../roadmap.md) — Done when: CRUD manual todos; appear on dashboard
- [Mission](../mission.md) — Manual todos alongside synced tasks; per-user data isolation
- [Tech stack](../tech-stack.md) — PostgreSQL `manual_todos` table; Prisma; Vitest + Playwright testing conventions
- [Style guide](../style-guide.md) — Dark theme, typography, semantic tokens, responsive design, buttons/inputs/cards/lists, manual badge, empty/error states; implementation checklist items
- [Phase 1 auth](../2026-06-22-auth/requirements.md) — Session, `getCurrentUser()`, protected `/`
