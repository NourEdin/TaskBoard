# Focus: hide and snooze priority items

**Status:** idea  
**Captured:** 2026-06-24

See also: [mission.md](../mission.md) · [roadmap.md](../roadmap.md) · [Phase 5 — Priority rules (Jira)](../roadmap.md) · [focus-section.tsx](../../app/components/focus-section.tsx)

---

## Problem / opportunity

The **Focus** section (top of the dashboard) surfaces the highest-priority work — in-progress Jira tickets, stale reviews, and similar rule-driven items. Engineers sometimes need to **defer** an item that still matches priority rules: it is not actionable today, blocked, or simply not what they want to tackle next. Without hide/snooze, dismissed items keep reappearing on every load, which trains users to ignore Focus or work around it in source tools.

---

## Proposed solution

Add per-user **hide** and **snooze** actions on each Focus row. **Hide** removes the item from Focus until the user restores it from a collapsible **Backlog** panel below Focus (or equivalent manage view). **Snooze** removes the item until a chosen time (e.g. later today, tomorrow, next week), then it reappears automatically if it still matches priority rules. Hidden and snoozed items remain visible in the full **Inbox** / integration lists (Jira section, etc.) — only the Focus highlight is suppressed.

---

## Value

Supports the mission **focus view** without forcing engineers to fight fixed priority rules. Reduces noise in the top priority area while keeping deferred work discoverable and restorable. Complements Phase 5 rules (what *should* surface) with user agency (what to act on *now*).

---

## Rough scope

### In scope

- **Row actions on Focus items** — Accessible controls: **Hide** (immediate) and **Snooze** (preset durations via menu or picker).
- **Per-user persistence** — Store dismissals in Postgres (user-scoped); survive refresh and sessions.
- **Snooze expiry** — On dashboard load (and optional lightweight client poll), items with `snoozeUntil <= now` return to Focus if rules still match.
- **Backlog panel** — Collapsible section under Focus listing hidden and snoozed items with source badge, title, snooze-until (if any), and **Restore** / **Unsnooze** actions.
- **Stable item identity** — Key by `source` + `externalId` (e.g. `jira` + `RTG-42`, later `gitlab` + MR id) so the same ticket is not re-added as a duplicate dismissal.
- **Focus fetch integration** — When Phase 5 builds the Focus candidate list, filter out active hide/snooze records before render.
- **Automated tests** — Unit tests for dismissal helpers; Playwright smoke for hide → absent from Focus → restore; snooze → absent → reappears after mocked time (or test hook).

### Out of scope (for now)

| Item | Reason / defer to |
|------|-------------------|
| Hide/snooze from Jira inbox rows | Focus-only v1; inbox stays complete assigned list |
| Hide/snooze manual todos | Phase 5 starts with Jira focus rules; extend when manual items enter Focus |
| Custom snooze date/time picker | Preset durations first (today EOD, tomorrow, next week) |
| Cross-device sync beyond DB | Same user account already shares Postgres; no offline |
| Notifications when snooze expires | [mission.md](../mission.md) non-goals for v1 |
| Team-wide or admin dismissals | Per-user only |
| Auto-clear hide when issue status changes | Open question; may add later |

---

## Dependencies

| Prerequisite | Notes |
|--------------|-------|
| Roadmap phase **5 — Priority rules (Jira)** | Focus section must list real priority items before hide/snooze has targets |
| Roadmap phase **3 — Dashboard shell** | Focus section shell and layout (shipped / in progress) |
| Roadmap phase **4 — Jira read** | Jira issue identity and URLs for Focus rows |
| Roadmap phase **8–9 — GitLab** | Extend dismissals to GitLab MR focus items when those rules land |
| Roadmap phase **10 — Calendar** | Optional: snooze calendar events in Focus |

**Suggested sequencing:** Ship with or immediately after **Phase 5** (same milestone as first real Focus content). Can be a follow-up slice within Phase 5 or a small **Phase 5b** before Kimai timer.

---

## Open questions

- [ ] **Hide vs snooze UX** — Separate buttons vs single "Defer" menu with Hide + snooze presets?
- [ ] **Snooze presets** — Fixed set (later today, tomorrow, next Monday) vs configurable in Phase 11 settings?
- [ ] **Hidden item lifecycle** — Stay hidden forever until manual restore, or auto-restore when priority rule no longer applies (e.g. ticket moved to Done)?
- [ ] **Snooze on done items** — Drop dismissal when source item is closed/done, or keep in Backlog until user clears?
- [ ] **Backlog placement** — Subsection inside Focus card vs separate "Backlog" heading between Focus and Inbox?
- [ ] **Empty Focus copy** — When all candidates are hidden/snoozed, show "Nothing in focus" vs "N items in backlog"?
- [ ] **Data model name** — `FocusDismissal`, `TaskDeferral`, or `BacklogItem` table?
- [ ] **E2E time** — Inject `snoozeUntil` via test-only API vs mock `Date` in unit tests only?

---

## Done when (draft)

> Logged-in user with Jira connected and at least one Focus item can **Hide** or **Snooze** it; the item disappears from Focus but remains in the Jira inbox list; hidden/snoozed items appear in the Backlog panel with **Restore**; after snooze expires (verified in test with mocked time), the item reappears in Focus if still rule-eligible; dismissals are isolated per user; `docker compose exec app npm test` and relevant E2E pass.

---

## Graduation checklist

- [x] Problem and value agreed
- [x] In/out of scope sketched
- [x] Dependencies mapped to existing or new roadmap phases
- [ ] Open questions resolved or explicitly deferred
- [ ] Draft "Done when" is concrete (commands, UI states, or API behavior)

---

## Notes

- Natural home: **Phase 5 — Priority rules (Jira)** follow-up or **Phase 7 — MVP polish** if Focus rules ship first without deferral.
- Reuse row styling and source badges from inbox/focus components; action buttons should be ghost/secondary and touch-friendly (`min-h-11`) per [style-guide.md](../style-guide.md).
- Dismissal records are app-local preferences — no writes back to Jira/GitLab.
- Related: Phase 11 may add default snooze duration preferences; not required for v1.
