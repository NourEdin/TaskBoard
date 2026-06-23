# Phase 2 — Manual todos: Implementation Plan

Spec: [requirements.md](requirements.md) · Validation: [validation.md](validation.md)

Execute task groups in order. Each group should leave the repo in a runnable state before moving on.

**Progress:** Mark `- [x]` when a task is done. On resume, start at the first unchecked `- [ ]` item.

---

## 1. Prisma schema & migration

- [ ] Add `ManualTodo` model to `prisma/schema.prisma`: `id` (cuid), `userId` (FK → `User`), `title`, `completed` (default false), `createdAt`, `updatedAt`.
- [ ] Add `manualTodos` relation on `User`; set `onDelete: Cascade` on the FK.
- [ ] Create and apply migration for `manual_todos` table (`@@map("manual_todos")`).
- [ ] Run `prisma generate` in Docker; document migrate step if README needs an update.

---

## 2. Data access helpers

- [ ] Add `lib/todos.ts` (or equivalent) with functions scoped to `userId`: `listTodos(userId)`, `createTodo(userId, title)`, `updateTodo(userId, id, data)`, `deleteTodo(userId, id)`.
- [ ] Every query/mutation includes `where: { id, userId }` (or equivalent) so cross-user access returns not-found / no-op.
- [ ] Trim and validate title length (1–500 chars) in create/update paths.

---

## 3. Server actions

- [ ] Add `app/actions/todos.ts` (or colocate with auth actions if preferred): `createTodoAction`, `toggleTodoAction`, `updateTodoTitleAction`, `deleteTodoAction`.
- [ ] Each action: require session via `getCurrentUser()`; return/redirect with error state on validation failure.
- [ ] Call `revalidatePath('/')` after successful mutations so the home list refreshes.

---

## 4. RTG design tokens & typography

- [ ] Add Raleway + Nunito Sans via `next/font/google` in `app/layout.tsx`; expose `font-sans` / `font-display` on `<body>` (or `<html>`).
- [ ] Define semantic color variables in `app/globals.css` per [style-guide.md](../style-guide.md) (`--background`, `--foreground`, `--card`, `--primary`, `--muted`, `--border`, `--ring`, `--destructive`, `--radius`, etc.).
- [ ] Wire tokens into Tailwind v4 `@theme` so components use `bg-background`, `text-foreground`, `bg-card`, `text-muted-foreground`, etc. — no hard-coded hex in todo UI.
- [ ] Update auth pages (`/login`, `/register`) and authenticated home to use semantic classes instead of Phase 1 neutral/light utilities.
- [ ] Apply responsive page shell: `px-4 sm:px-6`, `w-full max-w-7xl mx-auto` (or narrower `max-w-lg` for auth cards if preferred); no horizontal overflow at 320px.

---

## 5. Home page UI

- [ ] Update `app/page.tsx` to load todos for the current user via server component.
- [ ] Page shell: `bg-background text-foreground`; heading "Task Board" with `font-display tracking-tight`.
- [ ] Add todo list inside a `bg-card border border-border rounded-[var(--radius)]` container.
- [ ] Add "Add todo" form with style-guide input + primary button (focus ring on input); stack vertically on mobile (`flex-col`), row layout from `sm:` when space allows.
- [ ] Render todo rows: manual badge chip, title, completed checkbox/toggle, edit control, ghost/destructive delete.
- [ ] Row layout responsive: title wraps; actions wrap to second line or stack on narrow viewports — no clipped text or horizontal scroll.
- [ ] Touch targets: checkbox and row action buttons meet 44px min tap area (padding or `min-h-11 min-w-11` where needed).
- [ ] Completed rows: muted foreground + line-through on title.
- [ ] Row hover: `bg-muted/50`; row separators via `border-b border-border`.
- [ ] Show empty state per style guide (centered `muted-foreground` copy + primary add action).
- [ ] Keep signed-in indicator and logout using secondary/ghost button patterns.

---

## 6. Client interactivity (if needed)

- [ ] Extract small client components only where needed (e.g. optimistic checkbox or inline edit) — prefer server actions + form posts for minimal scope.
- [ ] Ensure keyboard-accessible controls (native checkbox/button, labeled inputs).

---

## 7. Automated tests

- [ ] Add devDependencies: `vitest`, `@playwright/test` (and any Vitest/TS config needed).
- [ ] Add npm scripts: `test` (`vitest run`), `test:e2e` (`playwright test`); document Playwright browser install if required (`npx playwright install` once in container).
- [ ] Add `vitest.config.ts` (or `vitest.config.mts`) with `@/` path alias matching the app.
- [ ] Add `playwright.config.ts` with `baseURL` `http://localhost:3000` (or env override).
- [ ] Implement unit tests per [requirements.md — Automated test coverage](requirements.md#automated-test-coverage) (`lib/todos.test.ts`).
- [ ] Implement E2E tests per requirements (`tests/e2e/manual-todos.spec.ts`): auth gate, create/list, toggle, delete, user isolation.
- [ ] Verify `docker compose exec app npm test` passes with stack running.
- [ ] Verify `docker compose exec app npm run test:e2e` passes with `app` + `db` up and migrated.

---

## 8. Docker & developer docs

- [ ] Verify migration runs via documented `docker compose exec app npm run db:migrate` (or equivalent).
- [ ] Update root [README.md](../../README.md): Phase 2 todo CRUD walkthrough, test commands, pointer to this spec directory.
- [ ] Confirm `docker compose up --build` still serves auth + todos end-to-end.

---

## 9. Smoke verification

- [ ] Walk through every check in [validation.md](validation.md) manually.
- [ ] Fix any failures before marking Phase 2 complete.
