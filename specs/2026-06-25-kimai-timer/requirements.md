# Phase 6 — Kimai timer: Requirements

Roadmap phase: **6 — Kimai timer** · Spec date: 2026-06-25

See also: [mission.md](../mission.md) · [tech-stack.md](../tech-stack.md) · [roadmap.md](../roadmap.md) · [style-guide.md](../style-guide.md) · [plan.md](plan.md) · [validation.md](validation.md)

---

## Summary

Phase 6 connects the dashboard to **Kimai** (self-hosted) so engineers can **start and stop time tracking** on tasks without leaving Task Board. Each user stores a **Kimai API token** on `/settings/integrations`; the Kimai instance base URL is a **deployment-wide env var** (`KIMAI_BASE_URL`). Timer controls appear on **Jira inbox rows**, **Focus (Top Priority) rows**, and **manual todo rows**.

Starting a timer creates a Kimai timesheet entry mapped via **per-user Jira project → Kimai project/activity** rules saved on `/settings/customization`. When no mapping exists for the task's Jira project, a **modal** lets the user pick Kimai project and activity before the timer starts; the user may optionally **save that choice** as the mapping for that Jira project. **Manual todos always open the modal** — project and activity are chosen each time; no saved mapping for manual tasks.

Each eligible row shows a **play icon** to start; when that task is the active timer, the icon becomes **stop**. A **global stop** control lives in the top nav header. An **active-timer banner** in the nav shows the tracked task label and **live elapsed time**, refreshed by polling Kimai about every **30 seconds**. Only one timer runs at a time — starting on a new task **stops the current Kimai entry, then starts the new one**.

A dedicated **Kimai** dashboard section (below Jira) shows the user's **most recent timesheet entries** in a scrollable card with **load more**, **search**, **filters**, and **sort** — using whatever `GET /api/timesheets` supports server-side (`term`, `projects[]`, `activities[]`, `active`, `begin`/`end`, `orderBy`, `order`, `page`/`size`). Each Kimai entry row also has **play/stop** controls so the user can **restart** a previous entry (same Kimai project/activity/description via Kimai's restart API) or **stop** a running entry directly from the list.

This satisfies the roadmap done-when: **select task → start/stop Kimai timer; show active timer state**, and reduces tab-switching to Kimai for recent time entries ([mission.md](../mission.md)).

---

## In scope

- **Env configuration** — `KIMAI_BASE_URL` (e.g. `https://kimai.rtg.internal`, no trailing slash) in `.env.example` with notes; pass through Docker Compose to `app`.
- **Kimai credential** — Reuse `integration_credentials` with `provider = kimai`; per-user API token field on `/settings/integrations` (masked when set); Bearer auth on Kimai REST calls.
- **Kimai API client** — Server-only module: list projects/activities, list timesheets (`GET /api/timesheets`), get active timesheet(s), create timesheet (start), patch timesheet (stop with `end` = now), **restart timesheet** (`PATCH /api/timesheets/{id}/restart` — new entry with same customer/project/activity/description, `begin` = now). Base URL from env only; request `full=1` on timesheet list when needed for project/activity names.
- **Kimai list query builder** — Map app list params to Kimai query string: `page`, `size` (25), `term`, `projects[]`, `activities[]`, `active` (`0` stopped / `1` running), `begin`/`end` (HTML5 `YYYY-MM-DDThh:mm:ss`), `orderBy` (`begin` | `end`, default `begin`), `order` (`ASC` | `DESC`, default `DESC`). Sanitize/validate all values server-side.
- **Kimai list params** — URL search params with `kimai` prefix (e.g. `kimaiSearch`, `kimaiProject`, `kimaiActivity`, `kimaiState`, `kimaiRange`, `kimaiSort`, `kimaiOrder`) — mirror [Jira list params](../2026-06-23-jira-read/requirements.md) pattern; filter/sort changes reset to page 1.
- **Date range presets** — Toolbar preset: **All time** (no `begin`/`end`), **Last 7 days**, **Last 30 days** — converted to `begin` datetime server-side.
- **Kimai section on dashboard** — Below Jira on `/`: section heading **Kimai** with Kimai icon; list card matching Jira shell (fixed max-height scroll, toolbar, load more).
- **Kimai list toolbar** — Search (`term` → description); filter dropdowns for **project**, **activity** (enabled only after project selected; shows "Select a project first" otherwise), **state** (all / running / stopped); date-range preset; sort by **started** (`begin`) or **ended** (`end`) with asc/desc; entry count summary (`{total} entries · {visible} visible` when `X-Total-Count` available, else `{visible} shown`).
- **Load more** — Initial fetch **25** entries; **Load more** appends next page via server action; no page-number labels.
- **Kimai timesheet row** — Kimai source badge (teal per style guide), description, project + activity names, started/ended times (browser-local locale, **minute precision** — no seconds; hydration-safe — see Decisions), duration as **`HH:MM`** (or **Running (`HH:MM`)** when active); optional link to Kimai UI (`KIMAI_BASE_URL`) in new tab; **play/stop icon button** on the row.
- **Kimai list row — restart** — Play on a **stopped** entry calls Kimai **restart** for that timesheet id (reuses project/activity/description). If another timer is active, **stop it first, then restart** (same switch-task rule).
- **Kimai list row — stop** — Stop on the **running** entry (or the row matching the active timesheet id) stops that timesheet; banner and task-row controls update.
- **Kimai list row — active state** — Row whose timesheet id matches the active Kimai entry shows stop icon + active styling; other stopped rows show play.
- **Kimai list empty / error states** — No token: muted connect copy + integrations link. Token set, zero entries: empty list copy. Kimai API failure: section-level error; other dashboard sections unaffected.
- **Filter option sources** — Project dropdown values from Kimai projects API (user-visible entities), not from the current page slice alone. **Activity** dropdown options load **only after a project is selected** (via `listKimaiActivities(projectId)`), never the full activity catalog on dashboard load — large Kimai instances can have thousands of activities; loading/rendering them all crashes the browser tab.
- **Task source identity** — Typed `TimerTaskRef`: `{ source: "jira" | "manual"; externalId: string; label: string; jiraProjectKey?: string }` for server actions and active-timer display.
- **Timesheet description** — Jira: `{issueKey}: {summary}`; manual todo: todo title.
- **Project/activity mapping** — Prisma model `KimaiProjectMapping`: per-user `jiraProjectKey`, `kimaiProjectId`, `kimaiActivityId`; unique per user per `jiraProjectKey`. **Jira only** — manual todos are not mapped.
- **Customization UI** — New **Kimai time tracking** section on `/settings/customization`: table of saved Jira project → Kimai project/activity mappings; add/edit/remove rows; requires Kimai token to populate Kimai project dropdowns; **activities lazy-load per selected Kimai project** (same scoped fetch as dashboard toolbar and start modal).
- **Start without mapping** — Modal on play click when mapping missing (always for manual todos; for Jira when no saved mapping): Kimai project picker loads on open; **activity picker loads after project selection**; primary action **Start timer**; optional checkbox **Remember for this Jira project** (Jira rows only — hidden for manual todos).
- **Row timer controls** — Play/stop icon button on Jira inbox rows, Focus Jira rows, and manual todo rows; `aria-label` + tooltip; `min-h-11 min-w-11` touch targets per style guide.
- **Active row state** — Row whose task matches the active Kimai entry shows stop icon (not play); subtle active indicator (e.g. teal left border or Kimai badge accent).
- **Global stop** — Stop icon/button in top nav header (visible when any timer active); stops Kimai entry without navigating away.
- **Active timer banner** — In top nav (below or beside main bar): Kimai source chip, truncated label, live elapsed **`HH:MM`** (minute precision, matching Kimai). Label = **task label** when `TimerTaskRef` is known (started from Jira/manual row); otherwise **timesheet description** (e.g. Kimai-list restart). Client polls server every ~30s while active; hidden when no active timer.
- **Switch task** — Starting timer on task B while A is active: server stops A in Kimai, then starts B (atomic from user perspective; handle partial failure with clear error).
- **No Kimai token** — Play buttons disabled with tooltip linking to integrations; banner hidden.
- **Kimai API errors** — Inline/toast on row action failure; banner shows last-known state or error; Jira/Focus/manual sections otherwise unaffected.
- **Per-user isolation** — Credentials, mappings, and timer actions scoped to session user only.
- **Automated tests** — Vitest for Kimai client helpers, mapping resolution, description builder; Playwright E2E with server-side Kimai mock fixture (`x-playwright-kimai-mock` header pattern mirroring Jira).

---

## Out of scope

| Item | Deferred to |
|------|-------------|
| Kimai timer on GitLab MR / Calendar rows | Phases 8, 10 |
| Kimai base URL per user | Env var only (same pattern as Jira site URL) |
| Edit running timer description or switch Kimai project mid-run | Later |
| Manual refresh of timer state | Phase 7 — MVP polish (polling covers v1) |
| Create Kimai projects/activities from Task Board | User picks existing Kimai entities only |
| Calendar event → Kimai entries | Phase 12 — Calendar → Kimai |
| Billing/rates/invoices in Kimai | Kimai UI |
| Notifications when timer left running overnight | [mission.md](../mission.md) non-goals |
| Edit/delete/export timesheets from Task Board | Kimai UI |
| Billable/exported filters on Kimai list | API supports them; defer unless needed |
| Unified cross-source sort including timer state | Phase 7 — MVP polish |
| Saved Kimai project/activity mapping for manual todos | User choice — modal every time |

---

## Decisions

| Decision | Choice | Rationale |
|----------|--------|-----------|
| Phase | **6 — Kimai timer** | User-confirmed; first unchecked un-specced roadmap phase |
| Spec branch | **`phase-6-kimai-timer-spec`** | User-confirmed naming |
| Implementation branch | **`phase-6-kimai-timer`** | Standard split: specs on `-spec`, code on implementation branch |
| Spec directory | **`specs/2026-06-25-kimai-timer/`** | ISO date + short name |
| Kimai base URL | **`KIMAI_BASE_URL` env var** (deployment-wide) | User choice; mirrors Jira site URL pattern |
| Kimai API token | **Per-user field on `/settings/integrations`** | User choice |
| Timer row scope | **Jira inbox + Focus + manual todos** | User choice |
| Kimai entry mapping | **Jira project key → Kimai project/activity on `/settings/customization`**; **modal picker when mapping missing** (optional save) | User choice |
| Manual todo mapping | **None** — modal on every start; user picks project/activity each time | User choice; manual tasks vary by context |
| Row timer UX | **Play icon → stop when active on that row** | User choice |
| Global stop | **Stop control in top nav header** | User choice |
| Active timer display | **Nav banner with task label + live elapsed; poll ~30s** | User choice |
| Switch task | **Stop current, then start new** | User choice; Kimai single active entry |
| Kimai auth | **Bearer token** (`Authorization: Bearer …`) | [Kimai REST API](https://www.kimai.org/documentation/rest-api.html) |
| Automated tests | **Vitest + Playwright E2E with Kimai mock** | User choice; [tech-stack.md](../tech-stack.md#testing) |
| Kimai recent entries | **Dashboard Kimai section** with load more, search, filters, sort (API-supported) | User-requested scope addition |
| Kimai list placement | **Below Jira** on dashboard | Matches source-section layout pattern |
| Kimai list default sort | **`orderBy=begin`, `order=DESC`** (most recent first) | Kimai API default; user expectation |
| Kimai list page size | **25** per fetch (Kimai `size` param) | Matches Jira inbox batch size |
| Kimai list filters (v1) | **Search** (`term`), **project**, **activity**, **state** (running/stopped), **date range** preset | Supported by `GET /api/timesheets`; omit billable/exported/tags in v1 |
| Kimai list sort (v1) | **Started** (`begin`) or **ended** (`end`) + asc/desc | Kimai `orderBy` allows `id`/`rate` too — defer unless requested |
| Kimai list timer controls | **Play** on stopped row → Kimai `restart`; **stop** on active row; stop-then-restart when switching | User-requested; mirrors Kimai "last activities" restart |
| Active banner label | **Task label when `TimerTaskRef` known; else timesheet description** | User choice; covers Kimai-list restart without linked task |
| Kimai UI link on list rows | **Per-entry link to Kimai UI** (`KIMAI_BASE_URL` + timesheet path) in new tab | User choice; optional deep link included in v1 |
| Kimai activity dropdown data | **Lazy-load per project** (`listKimaiActivities`); never `listAllKimaiActivities` on dashboard | Prevents browser tab crash/OOM when Kimai has thousands of activities; activity filter disabled until project chosen |
| Kimai list row datetime display | **Browser-local locale** after hydration (`useSyncExternalStore` + `<time dateTime>`) | Docker/SSR runs UTC; `toLocaleString` during SSR would mismatch client timezone and cause React hydration errors |
| Elapsed / duration display | **`HH:MM` (minute precision)** for banner, running rows, and stopped durations; begin/end timestamps without seconds | Matches Kimai stored precision; avoids implying second accuracy Kimai does not provide |

---

## Automated test coverage

### Unit (Vitest)

- Description builder: Jira issue key + summary; manual todo title.
- Mapping resolver: Jira project key hit → stored mapping; miss → `null` (triggers modal path).
- Mapping resolver: `source: "manual"` → always `null` (always triggers modal).
- Elapsed formatter: seconds → **`HH:MM`** display string (`formatElapsedMinutes`; floors sub-minute remainder).
- Running elapsed resolver: use Kimai `duration` when > 0; else elapsed from `begin`; fresh start/restart forces **0**.
- Kimai client request builder: correct paths, Bearer header, base URL from env (mocked `fetch`).
- List query builder: maps filters to `projects[]`, `activities[]`, `active`, `begin`/`end`, `term`, `orderBy`, `order`, `page`, `size`; date presets produce valid HTML5 datetimes.
- Filter options fetch: `fetchKimaiFilterOptions` returns projects only by default; with `activityProjectId`, returns scoped activities via `listKimaiActivities` (not full catalog).
- Timesheet row mapper: duration from Kimai `duration` or `begin`/`end`; running when `end` null.

### E2E (Playwright)

- User without Kimai token: play buttons disabled with tooltip; no banner.
- User saves Kimai token; start on Jira row with preconfigured mapping → mock active timesheet; banner shows label + elapsed.
- Row play → stop on same row clears active state.
- Global header stop ends active timer; banner hides.
- Start on task B while A active: A stopped, B active (mock sequence).
- Manual todo: play always opens modal; pick project/activity and start; no remember checkbox; subsequent play on another todo opens modal again.
- Jira row without mapping: modal pick + remember → subsequent start skips modal.
- User A timer state not visible to User B.
- Kimai section: recent entries render; search/filter narrows list; load more appends; running entry shows **Running (`HH:MM`)**; stopped duration shows **`HH:MM`** only.
- Page refresh with active timer: elapsed reflects time since Kimai `begin` (not reset to zero).
- Fresh start: banner shows **`00:00`**.
- Kimai list row play: restart creates new active entry; banner shows **timesheet description** (no task ref); list row shows stop.
- Kimai list row stop: active entry stopped; play icon returns.
- Kimai list restart while another timer active: previous stopped, restarted entry active.
- No Kimai token: Kimai section connect prompt; Jira section still works.

Extend or add `x-playwright-kimai-mock` fixture for projects, activities, timesheet list pages, active timesheet, start/stop responses.

---

## Security considerations

- **Trust boundary** — New Kimai outbound API calls, timer server actions, timesheet list fetches, mapping CRUD on customization page, nav banner polling endpoint.
- **Sensitive data** — Kimai API token encrypted at rest (reuse `integration_credentials`); token never sent to client bundles or logs.
- **Attack surface** — Start/stop/restart actions (task ref and timesheet id validation), mapping save (numeric Kimai IDs), modal project/activity lists, list query params (`term`, IDs, datetimes); primary risks: IDOR on mappings/restart by guessed timesheet id, injection via unsanitized `term`, SSRF via user-controlled Kimai URL (mitigated: env-only base URL), token leakage in errors.

Validation: [validation.md § Security checks](validation.md#security-checks) · Baseline: [security-baseline.md](../security-baseline.md)

---

## References

- [Roadmap Phase 6](../roadmap.md) — Done when: select task → start/stop Kimai timer; show active timer state
- [Mission](../mission.md) — Kimai timer from dashboard; security at trust boundaries
- [Tech stack](../tech-stack.md) — Kimai REST, per-user encrypted credentials, Vitest + Playwright
- [Style guide](../style-guide.md) — Kimai teal badge; icon buttons `min-h-11`
- [Phase 4 spec](../2026-06-23-jira-read/requirements.md) — Integrations page, credential storage, list toolbar + load-more pattern
- [Phase 5 spec](../2026-06-24-priority-rules-jira/requirements.md) — Focus rows, customization page pattern
