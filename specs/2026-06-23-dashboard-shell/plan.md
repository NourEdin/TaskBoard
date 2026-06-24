# Phase 3 — Dashboard shell: Implementation Plan

Spec: [requirements.md](requirements.md) · Validation: [validation.md](validation.md)

Execute task groups in order. Each group should leave the repo in a runnable state before moving on.

**Progress:** Mark `- [x]` when a task is done. On resume, start at the first unchecked `- [ ]` item.

---

## 1. Logo asset

- [x] Add RTG logo image to `public/` (e.g. `public/rtg-logo.png`) from corporate site or brand kit per [style-guide.md](../style-guide.md#logo-and-naming).
- [x] Use `next/image` (or equivalent) in nav with correct alt text; preserve aspect ratio — no stretch or recolor.

---

## 2. Dashboard layout component

- [x] Add `app/components/dashboard-shell.tsx` (or `app/components/dashboard/layout.tsx`) — server component wrapping authenticated home content.
- [x] Shell structure: top nav → `<main>` with `max-w-7xl mx-auto px-4 sm:px-6` → focus section slot → inbox section slot.
- [x] Accept `user` (display label) and `children` or named slots for focus + inbox regions.
- [x] Ensure vertical gap between sections matches style guide spacing (clear hierarchy, no heavy shadows).

---

## 3. Top navigation

- [x] Nav bar: `bg-background/80 backdrop-blur border-b border-border`; sticky or static top — pick one and stay consistent.
- [x] Left: logo + "Task Board" wordmark (`font-display`, compact on mobile if needed).
- [x] Right: signed-in label (`text-sm text-muted-foreground`) + sign-out button (secondary/ghost, `min-h-11` touch target).
- [x] Nav responsive at 375px and 320px: no horizontal overflow; wordmark may truncate or stack on very narrow widths.

---

## 4. Focus section

- [x] Add `app/components/focus-section.tsx` (or inline in shell) — section heading **Top Priority** with `font-display` and ⭐ emoji.
- [x] Panel: `bg-card border border-border rounded-2xl` (or `rounded-[var(--radius)]` if preferred for consistency).
- [x] Empty state: centered `text-muted-foreground` copy — e.g. "Top priority items will appear here" (no skeleton rows, no fake tasks).
- [x] Section visible for all authenticated users (empty until Phase 5).

---

## 5. Unified inbox section

- [x] Add checklist section wrapper with heading **My Checklist** (📋) above existing todo list.
- [x] Refactor `app/page.tsx` to use dashboard shell; pass todos into existing `TodoList` inside inbox section.
- [x] Remove duplicate page-level header (title/sign-out) now handled by nav; keep "Task Board" only in nav wordmark.
- [x] Preserve Phase 2 todo empty state, CRUD forms, row styling, and Manual badge — behavior unchanged.

---

## 6. Responsive verification

- [ ] Spot-check `/` at 375px and 768px: focus + inbox stack; nav usable; todo rows unchanged from Phase 2 responsive rules.
- [ ] Confirm auth pages (`/login`, `/register`) still use shared tokens; no regression from layout work.

---

## 7. Playwright E2E

- [x] Add or extend E2E spec (e.g. `tests/e2e/dashboard-shell.spec.ts`) for logged-in `/`:
- [x] Assert top nav visible with logo/wordmark (role or alt-based selector).
- [x] Assert Top Priority section heading and placeholder copy visible.
- [x] Assert My Checklist section and todo UI present (empty state or list).
- [x] Keep existing Phase 2 E2E tests passing (`manual-todos.spec.ts`).
- [x] Run `docker compose exec app npm run test:e2e` — exit 0.

---

## 8. Docs & smoke

- [x] Update root [README.md](../../README.md) if needed: Phase 3 dashboard shell note, pointer to this spec directory.
- [x] Run `docker compose exec app npm test` — Phase 2 unit tests still pass.

---

## 9. Smoke verification

- [ ] Walk through every check in [validation.md](validation.md) manually.
- [ ] Run **phase-security-check** subagent; resolve Critical and Warning findings.
- [ ] Fix any failures before marking Phase 3 complete.
