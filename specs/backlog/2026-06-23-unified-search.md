# Unified cross-source search

**Status:** idea  
**Captured:** 2026-06-23

See also: [mission.md](../mission.md) · [roadmap.md](../roadmap.md) · [tech-stack.md](../tech-stack.md) · [style-guide.md](../style-guide.md)

---

## Problem / opportunity

Engineers' work is spread across Jira, GitLab, Kimai, Google Calendar, and manual todos. Finding a specific ticket, MR, time entry, event, or personal item means leaving the dashboard and searching in each tool separately. That tab-switching slows down "I know this exists somewhere — where is it?" workflows.

---

## Proposed solution

Add a **search bar in the app chrome** (top navigation, visible when authenticated). As the user types, query **each connected integration's API** in parallel and aggregate matches into a **dropdown results list**. Each result shows source, title/summary, and a control that **opens the item in its native platform** (Jira issue URL, GitLab MR URL, Kimai entry, Calendar event link, or in-app focus for manual todos). Search is live (debounced), not a separate page.

---

## Value

Directly supports the mission problem: tasks buried across platforms and hard to find without tab-switching. Complements the **unified inbox** (browse what is assigned/upcoming) with **on-demand lookup** when the engineer already has a name or keyword in mind. Reduces friction for daily-driver use without replacing source tools.

---

## Rough scope

### In scope

- **Global search UI** — Input in top nav; keyboard-friendly dropdown (focus, arrow keys, Enter to open).
- **Multi-source queries** — Fan out to APIs for sources the user has configured: Jira, GitLab MRs, Kimai, Google Calendar, and local manual todos.
- **Result row** — Source badge, primary label, optional secondary context (e.g. project, status); **Open in [platform]** action (external link or in-app route for manual todos).
- **Unconfigured sources** — Skip silently or show "Connect Jira in settings" only when that source would otherwise be searched (TBD).
- **Loading / empty / error states** — Per-source or aggregate feedback in the dropdown (TBD).
- **Auth & credentials** — Reuse per-user tokens/OAuth from integration phases; no new credential model.

### Out of scope (for now)

| Item | Reason / defer to |
|------|-------------------|
| Full-text search index in Postgres | Query live APIs only; no local search index in v1 |
| Search inside task descriptions across all sources | Depends on each API's search capabilities; narrow v1 to what APIs support |
| In-app detail view for external items | Open in platform; dashboard rows remain the inbox UX |
| Search history / saved searches | Polish; add if dogfooding asks for it |
| Slack/email notifications for matches | [mission.md](../mission.md) non-goals for v1 |
| Searching Freshdesk or other omitted sources | Per mission non-goals |

---

## Dependencies

| Prerequisite | Notes |
|--------------|-------|
| Roadmap phase **3 — Dashboard shell** | Top nav chrome to host the search bar |
| Roadmap phase **2 — Manual todos** | Local DB query for manual items (shipped) |
| Roadmap phase **4 — Jira read** | Jira API client + user token storage |
| Roadmap phase **6 — Kimai timer** | Kimai API access (confirm search/list endpoints) |
| Roadmap phase **8 — GitLab MRs** | GitLab API + token |
| Roadmap phase **10 — Google Calendar** | Calendar OAuth + event fetch |
| Roadmap phase **11 — User settings** | Token management UI (may overlap if search ships before settings polish) |

**Suggested sequencing:** After phases **4, 6, 8, and 10** (or a subset for an MVP slice — e.g. manual + Jira only first).

---

## Open questions

- [ ] **MVP slice** — Ship search for manual + Jira first, then add sources incrementally?
- [ ] **Kimai search** — Does Kimai expose a search/list API suitable for typeahead, or only project-scoped lists?
- [ ] **Query semantics** — Same query string to all APIs, or source-specific query shaping (JQL vs GitLab search syntax)?
- [ ] **Debouncing & limits** — Min characters before search; max results per source; total dropdown cap
- [ ] **Rate limits** — Parallel calls on every keystroke vs debounced batch; caching recent results
- [ ] **Unconfigured source UX** — Omit from dropdown vs inline "not connected" row
- [ ] **Manual todo results** — Open in dashboard (scroll/highlight) vs edit modal vs external N/A
- [ ] **Calendar scope** — Search upcoming only vs past events too
- [ ] **Accessibility** — Combobox pattern (`aria-activedescendant`, escape to close) per style guide
- [ ] **Automated tests** — Mock per-source API responses in unit/integration tests; Playwright smoke for dropdown

---

## Done when (draft)

> Logged-in user types in the global search bar; debounced results from each configured source appear in a dropdown with source badges; choosing "Open" navigates to the correct Jira/GitLab/Kimai/Calendar URL (or in-app target for manual todos); unconfigured sources do not break the UI; `docker compose up` and tests pass.

---

## Graduation checklist

- [x] Problem and value agreed
- [x] In/out of scope sketched
- [x] Dependencies mapped to existing or new roadmap phases
- [ ] Open questions resolved or explicitly deferred
- [ ] Draft "Done when" is concrete (commands, UI states, or API behavior)

---

## Notes

- Natural home: new roadmap phase after **10 — Google Calendar** (or **11 — User settings** if token UI must land first), possibly split into incremental slices per source.
- **Phase 4** adds search/filter/sort/pagination scoped to the **Jira section** on `/` — not the global top-nav search described here.
- Reuse integration code from inbox/fetch paths where possible; avoid a second parallel integration layer.
- Consider whether inbox refresh and search can share API client modules introduced in phases 4+.
