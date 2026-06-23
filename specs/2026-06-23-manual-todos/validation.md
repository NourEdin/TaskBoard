# Phase 2 — Manual todos: Validation

Merge gate for Phase 2 implementation. All checks must pass before merging `phase-2-manual-todos` (implementation branch — no `-spec` suffix) and starting Phase 3 spec work. Spec docs merge separately on `phase-2-manual-todos-spec`.

Spec: [requirements.md](requirements.md) · Plan: [plan.md](plan.md)

See also: [mission.md](../mission.md) · [tech-stack.md](../tech-stack.md) · [roadmap.md](../roadmap.md) · [style-guide.md](../style-guide.md)

---

## Prerequisites

- Docker and Docker Compose installed
- Working tree on branch **`phase-2-manual-todos`**
- `.env` with valid `SESSION_SECRET` (same as Phase 1)
- Migrations applied after schema change:

```bash
docker compose up -d
docker compose exec app npm run db:migrate
```

- Two registered test users (User A and User B) for isolation checks
- Automated tests runnable in the app container:

```bash
docker compose up -d
docker compose exec app npm run db:migrate
docker compose exec app npm test
docker compose exec app npm run test:e2e
```

---

## Checklist

| # | Check | How to verify | Pass criteria |
|---|--------|---------------|---------------|
| 1 | Compose starts | `docker compose up --build` from repo root | `app` and `db` running; `db` **healthy** |
| 2 | Migration applied | `docker compose exec app npx prisma migrate status` | No pending migrations; `manual_todos` table exists |
| 3 | Auth still works | Register or login as User A | `/` loads with signed-in context; logout works |
| 4 | Empty state | Fresh user with no todos on `/` | Empty-state message visible; add form present |
| 5 | Create todo | Submit title "Buy milk" on `/` | Todo appears in list; persists after page refresh |
| 6 | Title validation | Submit empty or whitespace-only title | Error or no row created; user stays on `/` |
| 7 | Toggle complete | Mark todo completed | Visual completed state; `completed` true in DB |
| 8 | Edit title | Change title to "Buy oat milk" | List shows new title; persists after refresh |
| 9 | Delete todo | Delete a todo | Row removed from list and DB |
| 10 | Sort order | Create todos "First" then "Second" | **Second** appears above **First** (newest first) |
| 11 | User isolation | As User A, note a todo id; log in as User B | User B does not see User A's todos |
| 12 | Cross-user mutation | While logged in as User B, attempt to mutate User A's todo id (devtools / crafted form if needed) | Action fails silently or with error; User A's todo unchanged |
| 13 | Unauthenticated access | Log out; visit `/` | Redirects to **`/login`**; no todo data exposed |
| 14 | Roadmap alignment | Compare to [roadmap Phase 2](../roadmap.md) | Full CRUD works; todos visible on authenticated home |
| 15 | Compose persistence | `docker compose down && docker compose up` | Stack starts; todos and users still present |
| 16 | Dark theme | Open `/` in browser | Page uses dark `bg-background`; not light/neutral Phase 1 styling |
| 17 | Semantic tokens | Inspect todo list, inputs, buttons in devtools | Classes use `bg-card`, `border-border`, `text-foreground`, `bg-primary`, etc.; no raw hex in component classNames |
| 18 | Typography | Inspect `/` heading and body text | Heading uses display font (Nunito Sans); body/UI uses Raleway |
| 19 | Manual badge | View a todo row | Small neutral "Manual" chip per [style-guide](../style-guide.md) source badges |
| 20 | Empty state | User with zero todos | Centered muted copy; primary add action visible |
| 21 | Completed styling | Toggle a todo complete | Title muted + line-through; row still readable (contrast OK) |
| 22 | Auth pages themed | Visit `/login` and `/register` unauthenticated | Same dark tokens as home; no off-brand light-only forms |
| 23 | Style guide checklist | Walk [style-guide implementation checklist](../style-guide.md#implementation-checklist) | Fonts, CSS variables, semantic Tailwind classes, shared auth/dashboard tokens, responsive spot-check satisfied |
| 24 | Mobile viewport (375px) | Browser devtools responsive mode at **375px** width on `/`, `/login`, `/register` | No horizontal page scroll; todo list and forms usable; actions reachable |
| 25 | Narrow viewport (320px) | Repeat at **320px** width on `/` | Content still readable; no overflow clipping on titles or buttons |
| 26 | Tablet width (768px) | Repeat at **768px** on `/` | Layout uses available width; add-todo form and rows comfortable (stacked or row per spec) |
| 27 | Touch targets | Inspect todo row controls on `/` at mobile width | Checkbox and action buttons have ≥44px tap area |
| 28 | Unit tests pass | `docker compose exec app npm test` | Vitest exits **0**; title validation and user-scoped CRUD cases from [requirements.md](requirements.md#automated-test-coverage) covered |
| 29 | E2E tests pass | Stack up; `docker compose exec app npm run test:e2e` | Playwright exits **0**; auth gate, create/list, toggle, delete, and user-isolation flows covered |
| 30 | Test scripts documented | Read [README.md](../../README.md) | Documents `npm test` and `npm run test:e2e` via Docker |

---

## Security checks

Phase-specific gate for **phase-security-check**; baseline in [security-baseline.md](../security-baseline.md).

| # | Check | How to verify | Pass criteria |
|---|--------|---------------|---------------|
| S1 | User-scoped queries | Read `lib/todos.ts` and server actions | Every read/write includes `userId` from session — no global `findMany` without filter |
| S2 | IDOR resistance | Validation check #12 — mutate another user's todo id | Mutation fails; victim row unchanged |
| S3 | Title validation | Submit empty, whitespace-only, and very long title (>500 chars if limited) | Server rejects or truncates safely; no DB error exposed to client |
| S4 | XSS in todo display | Create todo with `<script>alert(1)</script>` in title | Rendered as text, not executed (React escaping) |
| S5 | Unauthenticated mutations | Log out; POST to todo server action via curl/devtools | Rejected or redirect; no row created |

---

## Merge criteria

- All **thirty** checks above pass.
- Spec docs present under `specs/2026-06-23-manual-todos/` (`requirements.md`, `plan.md`, `validation.md`).
- Branch **`phase-2-manual-todos`** ready for review; Phase 3 (Dashboard shell) spec can begin after merge.

---

## Notes

- Manual checks (#1–27) and automated tests (#28–29) are both required before merge ([tech-stack.md](../tech-stack.md#testing)).
- Check #12 can use browser devtools to submit another user's todo id — must not succeed; E2E isolation test (#29) should also enforce this.
- Style checks (#16–27) apply RTG branding and responsive layout per [style-guide.md](../style-guide.md); Phase 3 adds dashboard shell layout, nav, and integration badges — not re-wiring base tokens.
