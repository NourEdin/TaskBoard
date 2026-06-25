# Phase 5 — Priority rules (Jira): Requirements

Roadmap phase: **5 — Priority rules (Jira)** · Spec date: 2026-06-24

See also: [mission.md](../mission.md) · [tech-stack.md](../tech-stack.md) · [roadmap.md](../roadmap.md) · [style-guide.md](../style-guide.md) · [plan.md](plan.md) · [validation.md](validation.md)

---

## Summary

Phase 5 turns the **Top Priority** placeholder into a working **Focus view v1** for Jira. The app fetches two rule-driven Jira sets via **dedicated JQL** (separate from the inbox pagination fetch): tickets **in progress** (`statusCategory = "In Progress"`) and tickets in **user-configured waiting-for-review columns** that have been stale for at least **3 days** (by `updated` date). Users mark which status columns count as "waiting for review" per project on a new **`/settings/customization`** page; integration tokens stay on `/settings/integrations`.

Focus rows reuse Jira row styling with **primary left-border / priority treatment** per the style guide. The main Focus view splits into two labeled subsections — **My tasks** (in-progress) and **Need follow-up** (stale waiting-for-review) — inside the Top Priority card. Within each subsection, items sort by most recently updated first. If a ticket matches both rules, it appears **once** under **My tasks**. The Jira inbox section below is **unchanged** — highlighting is Focus-only.

Users can **hide** or **snooze** Focus items via **icon buttons with tooltips**; hidden and snoozed items move to a **"N hidden items" tab** inside the Focus card (not a separate page section). Snooze presets: **later today (EOD)**, **tomorrow**, **next week** (browser-local timezone). Dismissals persist per user in Postgres and do not write back to Jira.

Until the user configures at least one waiting column, the **stale-review rule produces no Focus items** (in-progress still works). The 3-day threshold is a **deployment constant** until Phase 11 per-user settings.

This satisfies the roadmap done-when: **highlight in-progress Jira + stale "waiting for review" (default constant until phase 11)**.

---

## In scope

- **Focus fetch (server-side)** — Dedicated Jira search calls for Focus candidates, independent of inbox load-more pagination.
- **In-progress rule** — JQL: assigned open issues where `statusCategory = "In Progress"`.
- **Waiting-for-review rule** — JQL: assigned open issues where `status` is in the user's marked waiting columns for that issue's project **and** `updated <= -3d` (3-day constant).
- **No waiting columns configured** — Stale-review rule returns empty; in-progress rule still runs.
- **Overlap** — Ticket matching both rules appears only in **My tasks**.
- **Focus subsections** — Main Focus tab shows two labeled groups inside the Top Priority card: **My tasks** (in-progress rule) above **Need follow-up** (stale waiting-for-review rule). Each subsection has its own heading; empty subsections show muted inline empty copy or are omitted when that rule has no items (implementation choice — at least one subsection must be visible when any Focus items exist).
- **Focus sort** — **My tasks** first, then **Need follow-up**; within each subsection, `ORDER BY updated DESC`.
- **Focus section UI** — Replace placeholder with real rows or appropriate empty states; outer section heading **Top Priority** unchanged.
- **Focus row** — Jira badge, key, summary, status, priority, link to Jira; primary left-border / priority styling; hide + snooze icon buttons with accessible tooltips (`aria-label`).
- **Hide / snooze** — Per-user persistence; filter dismissed items before render; items remain in Jira inbox list.
- **Snooze presets** — Later today (end of local calendar day), tomorrow (start of next local day), next week (start of same weekday + 7 days, local).
- **Backlog tab** — Inside Focus card: tab label **"N hidden items"** (N = count of active hide + snooze); main tab remains **Top Priority** and shows **My tasks** + **Need follow-up** subsections. Hidden tab shows hidden/snoozed rows with restore/unsnooze actions and snooze-until when applicable.
- **Customization settings** — New `/settings/customization` page: list Jira projects the user has access to; for each project, list workflow **status columns**; checkboxes to mark columns as **waiting for review**; save per user.
- **Settings navigation** — Profile dropdown links to **Customization** (`/settings/customization`) in addition to **Integrations**; integrations page remains API tokens only.
- **Prisma models** — `JiraWaitingColumn` (or equivalent): per-user project + status name; `FocusDismissal`: per-user `source` + `externalId`, `kind` (hide | snooze), optional `snoozeUntil`.
- **Jira status discovery** — Server-side fetch of project statuses from Jira API to populate customization UI (requires stored Jira token).
- **Stale threshold constant** — `STALE_REVIEW_DAYS=3` (env or code constant documented in `.env.example`); not user-editable until Phase 11.
- **Extended `JiraIssue` shape** — Include `updated` (ISO date) for Focus sorting and stale evaluation; request `updated` field from Jira search API where needed.
- **Empty / error states** — No Jira token: Focus shows muted connect copy + link to integrations. Token set, no matches: muted empty copy. Jira API failure: section-level error; My Checklist and Jira inbox unaffected.
- **Automated tests** — Vitest for JQL builders, stale-age helper, dismissal filtering, snooze expiry; Playwright E2E with Jira mock fixture for Focus list, customization save, hide/snooze tab.

---

## Out of scope

| Item | Deferred to |
|------|-------------|
| Per-user stale threshold UI | Phase 11 — User settings |
| GitLab / Calendar focus rules | Phases 8–10 |
| Highlighting rows in Jira inbox section | User chose Focus-only |
| Manual todos in Focus | User chose Jira-only |
| Kimai timer on Focus rows | Phase 6 — Kimai timer |
| Manual refresh, loading skeletons across sections | Phase 7 — MVP polish |
| Unified cross-source sorting | Phase 7 — MVP polish |
| Custom snooze date/time picker | Preset durations only |
| Notifications when snooze expires | [mission.md](../mission.md) non-goals |
| Writes to Jira (transition status, etc.) | Later |
| Auto-clear hide when issue closes | Open for later; v1 keeps dismissal until user restores |
| Heuristic fallback for waiting columns (status name contains "review") | User chose none until configured |

---

## Decisions

| Decision | Choice | Rationale |
|----------|--------|-----------|
| Phase | **5 — Priority rules (Jira)** | User-confirmed; first unchecked un-specced roadmap phase |
| Spec branch | **`phase-5-priority-rules-jira-spec`** | User-confirmed naming |
| Implementation branch | **`phase-5-priority-rules-jira`** | Standard split: specs on `-spec`, code on implementation branch |
| Spec directory | **`specs/2026-06-24-priority-rules-jira/`** | ISO date + short name |
| In-progress detection | **`statusCategory = "In Progress"`** | User choice; workflow-agnostic |
| Waiting-for-review detection | **User marks status columns per project on `/settings/customization`** | User choice; avoids wrong RTG-wide status name guesses |
| Waiting columns default | **No stale highlights until user configures ≥1 column** | User choice |
| Customization vs integrations | **`/settings/customization` for waiting columns; `/settings/integrations` for API tokens only** | User choice |
| Stale threshold | **3 days** (`STALE_REVIEW_DAYS=3`) | User choice; constant until Phase 11 |
| Stale age field | **Issue `updated` date** | User choice; simpler v1 |
| Focus content | **Jira only** (in-progress + stale waiting-for-review) | User choice |
| Inbox highlighting | **Focus section only** | User choice |
| Overlap | **In-progress wins** — single row under **My tasks** | User choice |
| Focus subsections | **My tasks** (in-progress) + **Need follow-up** (stale waiting-for-review) inside Top Priority card | User choice |
| Focus sort | **My tasks** first, then **Need follow-up**; `updated DESC` within each subsection | User choice |
| Focus fetch | **Dedicated JQL queries** separate from inbox pagination | User choice |
| Hide / snooze | **In Phase 5 scope** | User choice |
| Hide/snooze UX | **Icon buttons with tooltips** (not text labels) | User choice |
| Snooze presets | **Later today (EOD), tomorrow, next week** (browser-local) | User choice |
| Backlog UI | **"N hidden items" tab inside Focus card** | User choice |
| Automated tests | **Vitest + Playwright E2E with Jira mock** | User choice; [tech-stack.md](../tech-stack.md#testing) |

---

## Automated test coverage

### Unit (Vitest)

- Focus JQL: in-progress clause (`statusCategory = "In Progress"`).
- Focus JQL: waiting-for-review clause from stored column config + `updated <= -Nd`.
- Stale helper: issue `updated` older than threshold → stale; newer → not stale.
- Dismissal filter: hide removes item; snooze with future `snoozeUntil` removes; expired snooze returns item.
- Snooze preset helpers: EOD today, tomorrow, next week produce expected UTC instants for a fixed timezone input.
- Overlap: issue in both sets classified as in-progress only; rendered under **My tasks**.

### E2E (Playwright)

- Logged-in user with mocked Jira: in-progress issues appear under **My tasks** with priority styling.
- User saves waiting columns on `/settings/customization` (mock project statuses); stale fixture issue appears under **Need follow-up** after config.
- Hide icon: item disappears from Focus main list; count on hidden tab increments; item still in Jira inbox.
- Restore from hidden tab: item reappears in Focus.
- Snooze icon: item hidden until expiry (test via fixture `snoozeUntil` injection or time mock hook).
- No token: Focus connect prompt; customization page explains token required for project list.
- User A dismissals not visible to User B.

Extend existing `x-playwright-jira-mock` fixture with Focus-specific issue sets (in-progress, stale waiting, overlap).

---

## Security considerations

- **Trust boundary** — New settings page (`/settings/customization`), Focus dismissal mutations, additional Jira API reads for project statuses.
- **Sensitive data** — No new secrets; reuses encrypted Jira token; dismissal records are user preferences (not credentials).
- **Attack surface** — Customization save (project key + status name arrays), hide/snooze server actions, JQL construction from stored column names; primary risks: IDOR on dismissals/column config, JQL injection via unsanitized status names, XSS in Focus row summaries.

Validation: [validation.md § Security checks](validation.md#security-checks) · Baseline: [security-baseline.md](../security-baseline.md)

---

## References

- [Roadmap Phase 5](../roadmap.md) — Done when: highlight in-progress Jira + stale waiting for review (default constant until phase 11)
- [Mission](../mission.md) — Focus view: in-progress Jira, stale reviews; security at trust boundaries
- [Tech stack](../tech-stack.md) — Jira Cloud REST, per-user encrypted credentials, Vitest + Playwright
- [Style guide](../style-guide.md) — Focus/priority: left border or badge in `primary`; icon buttons `min-h-11`
- [Phase 4 spec](../2026-06-23-jira-read/requirements.md) — Jira inbox, token storage, JQL patterns
- [Phase 3 spec](../2026-06-23-dashboard-shell/requirements.md) — Focus section shell
- [Backlog: focus hide/snooze](../backlog/2026-06-24-focus-hide-snooze.md) — Incorporated into Phase 5 scope
