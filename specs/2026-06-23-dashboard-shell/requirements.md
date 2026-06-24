# Phase 3 — Dashboard shell: Requirements

Roadmap phase: **3 — Dashboard shell** · Spec date: 2026-06-23

See also: [mission.md](../mission.md) · [tech-stack.md](../tech-stack.md) · [roadmap.md](../roadmap.md) · [style-guide.md](../style-guide.md) · [plan.md](plan.md) · [validation.md](validation.md)

---

## Summary

Phase 3 refactors the authenticated home (`/`) into a unified **dashboard shell**: top navigation with RTG branding, a **focus** section placeholder at the top, and the **unified inbox** (manual todos from Phase 2) below. Design tokens, fonts, and manual todo CRUD remain from Phase 2; this phase is primarily layout and shell structure per [style-guide.md](../style-guide.md) (dark theme, `max-w-7xl`, nav blur, focus-then-inbox hierarchy). No sidebar.

The Top Priority section shows a styled empty card with muted copy (e.g. "Top priority items will appear here") until Phase 5 priority rules land. Source badges stay **manual-only** on real todo rows — no placeholder badges for Jira, GitLab, Kimai, or Calendar.

This satisfies the roadmap done-when: **task list UI, empty states, source badges, in-app "focus" section placeholder; RTG branding** (tokens/fonts from Phase 2; Phase 3 adds nav logo/wordmark and dashboard layout).

---

## In scope

- **Dashboard layout component** — Shared shell for authenticated `/`: `max-w-7xl` centered content, `px-4 sm:px-6`, vertical stack (focus → inbox).
- **Top navigation** — `bg-background/80 backdrop-blur` bar with bottom `border-border`; RTG logo asset + "Task Board" wordmark; signed-in user label; sign-out control (secondary/ghost per style guide).
- **Logo asset** — Store official RTG mark under `public/` (source from corporate site or brand kit per style guide); do not stretch or recolor.
- **Focus section** — Card/panel (`bg-card border border-border`, optional `rounded-2xl` for large panel); section heading **Top Priority** with `font-display`; empty-state inner content: centered `muted-foreground` copy — e.g. "Top priority items will appear here".
- **My Checklist section** — Section heading **My Checklist**; contains existing Phase 2 todo list (CRUD, empty state, row styling unchanged in behavior).
- **Manual source badge** — Keep neutral "Manual" chip on todo rows only (Phase 2 behavior).
- **Responsive shell** — Mobile-first; no horizontal page scroll at 320px+; nav and sections stack cleanly on narrow viewports per [style-guide.md](../style-guide.md#responsive-design).
- **Auth unchanged** — Register/login/logout and route protection from Phase 1; todo data model and server actions from Phase 2 unchanged.
- **Playwright E2E** — Extend or add spec: logged-in `/` shows top nav (logo + wordmark), focus section, and inbox/todo area.

---

## Out of scope

| Item | Deferred to |
|------|-------------|
| Left sidebar navigation | Later (style guide: optional; not in Phase 3) |
| Focus priority rules, highlighted Jira rows | Phase 5 — Priority rules (Jira) |
| Jira / GitLab / Kimai / Calendar task data or API | Phases 4+ |
| Placeholder or legend badges for future integration sources | Phase 4+ (when real rows exist) |
| Reusable `SourceBadge` component for all sources | Phase 4+ unless needed for Manual only |
| Unified task row abstraction for Jira rows | Phase 4 — Jira read |
| Kimai timer UI | Phase 6 — Kimai timer |
| Sorting, manual refresh, loading/error states across all integration sections | Phase 7 — MVP polish |
| Jira-section pagination, filter, sort, search | Phase 4 — Jira read |
| User settings, integration token UI | Phase 11 — User settings |
| Footer with company name | Later polish |
| New unit tests for layout-only changes | E2E shell coverage only per decision |

---

## Decisions

| Decision | Choice | Rationale |
|----------|--------|-----------|
| Phase | **3 — Dashboard shell** | Next un-specced roadmap phase after Phase 2 |
| Spec branch | **`phase-3-dashboard-shell-spec`** | User-confirmed naming |
| Implementation branch | **`phase-3-dashboard-shell`** | Standard split: specs on `-spec`, code on implementation branch |
| Spec directory | **`specs/2026-06-23-dashboard-shell/`** | ISO date + short name |
| Layout | **Top nav + focus section + unified inbox below; no sidebar** | User choice; matches style guide dashboard shell without optional sidebar |
| Content width | **`max-w-7xl mx-auto`** on dashboard main | Style guide dashboard shell; replaces Phase 2 `max-w-3xl` on home |
| Focus placeholder | **Empty card with muted copy** (e.g. "Top priority items will appear here") | User choice; no skeleton rows or hidden shell |
| Source badges | **Manual only on real todos** | User choice; Phase 2 badge retained; no future-source placeholders |
| Branding | **Top nav with RTG logo + "Task Board" wordmark** | User choice; blur navbar per style guide |
| Footer | **None in Phase 3** | User did not select footer branding option |
| Todo CRUD / data model | **No changes** to Phase 2 behavior | Shell refactor only |
| Section titles | **"Top Priority"** and **"My Checklist"** with optional leading emoji (⭐ / 📋) | Clear hierarchy; user-facing labels updated post-MVP polish |
| Nav user + logout | **Retain in top nav** (relocate from inline page header) | Daily-driver access; consistent chrome |
| Automated tests | **Playwright E2E** — assert nav, focus section, inbox visible when logged in | User choice; extend existing E2E suite |
| Unit tests | **No new Vitest required** for layout-only work | Existing Phase 2 unit tests must still pass |
| Test gate | **`npm test` and `npm run test:e2e` pass** before merge | [tech-stack.md](../tech-stack.md#testing) |

---

## References

- [Roadmap Phase 3](../roadmap.md) — Done when: task list UI, empty states, source badges, focus section placeholder, RTG branding
- [Mission](../mission.md) — Unified inbox and focus view principles; ship smallest useful slice
- [Tech stack](../tech-stack.md) — Next.js App Router, Tailwind v4, responsive UI, Playwright E2E
- [Style guide](../style-guide.md) — Dashboard shell layout, nav, focus/inbox hierarchy, logo rules, source badge table (Manual)
- [Phase 2 spec](../2026-06-23-manual-todos/requirements.md) — Todo CRUD, tokens, and manual badge baseline
