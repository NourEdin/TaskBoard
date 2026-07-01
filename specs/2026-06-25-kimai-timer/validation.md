# Phase 6 — Kimai timer: Validation

Merge gate for Phase 6 implementation. All checks must pass before merging `phase-6-kimai-timer` (implementation branch — no `-spec` suffix) and starting Phase 7 spec work. Spec docs merge separately on `phase-6-kimai-timer-spec`.

Spec: [requirements.md](requirements.md) · Plan: [plan.md](plan.md)

See also: [mission.md](../mission.md) · [tech-stack.md](../tech-stack.md) · [roadmap.md](../roadmap.md) · [style-guide.md](../style-guide.md)

---

## Prerequisites

- Docker and Docker Compose installed
- Working tree on branch **`phase-6-kimai-timer`**
- `.env` includes `SESSION_SECRET`, `ENCRYPTION_KEY`, `JIRA_SITE_URL`, `KIMAI_BASE_URL`
- Migrations applied after schema changes:

```bash
docker compose exec app npm run db:migrate
```

- For optional real-Kimai checks: Kimai instance reachable from `app` container, API token saved on integrations. Automated tests use mocks and must pass without real Kimai.

---

## Checklist

| # | Check | How to verify | Pass criteria |
|---|--------|---------------|---------------|
| 1 | Compose starts | `docker compose up --build` | `app` and `db` running; `db` **healthy** |
| 2 | Migrations applied | `docker compose exec app npm run db:migrate` | `kimai_project_mappings` table exists |
| 3 | Env documented | Read `.env.example` | `KIMAI_BASE_URL` documented with example |
| 3b | Compose env pass-through | Grep `docker-compose.yml` | `KIMAI_BASE_URL` passed to `app` service |
| 4 | Integrations — Kimai token | Log in → `/settings/integrations` | Kimai API token field present; save masks value |
| 5 | Customization — Kimai section | `/settings/customization` with Kimai token (mock or real) | Jira project → Kimai mapping table; add/save/delete persists |
| 6 | No Kimai token | User without Kimai token on dashboard | Play controls disabled with tooltip; no active banner |
| 7 | Jira row — start | Configured mapping; click play on Jira inbox row | Kimai timesheet started (mock or real); row shows stop; banner appears |
| 8 | Focus row — start | Same on Focus Jira row | Timer starts; Focus row reflects active state |
| 9 | Manual todo — start | Kimai token saved; click play on manual todo | Modal opens every time; pick project/activity; timer starts with todo title as description |
| 10 | Modal — missing mapping | Jira row without mapping; click play | Modal with Kimai project/activity; Start begins timer; optional remember saves mapping |
| 11 | Row stop | Click stop on active row | Timesheet stopped; banner hides; play icon returns |
| 12 | Global header stop | Start timer; click header stop | Active entry stopped; banner hides |
| 13 | Switch task | Start on task A; play on task B | A stopped, B active (single active entry) |
| 13b | Switch partial failure | Mock Kimai stop failure on switch | Clear error shown; UI does not claim B active if start failed |
| 14 | Active banner | Timer running from Jira/manual row | Nav shows **task label** + elapsed **`HH:MM`**; updates within ~30s poll |
| 14b | Active banner — Kimai restart | Restart from Kimai list row | Banner shows **timesheet description** (no task ref) + elapsed **`HH:MM`** |
| 14c | Elapsed after refresh | Active timer running; reload dashboard | Elapsed unchanged (not reset to ~0); still **`HH:MM`** |
| 15 | Description content | Inspect mock/real Kimai entry | Jira: `KEY: summary`; manual: todo title |
| 16 | Kimai API error | Invalid token or bad base URL | Clear error on action; dashboard sections otherwise usable |
| 17 | Per-user isolation | User A starts timer; log in as User B | B sees no active banner; B's mappings independent |
| 18 | Kimai list isolation | User A has timesheets; log in as User B | B sees only B's entries (Kimai token scopes data) |
| 19 | Roadmap alignment | Compare to [roadmap Phase 6](../roadmap.md) | Select task → start/stop; active timer state visible |
| 20 | Kimai section visible | Dashboard with Kimai token (mock or real) | **Kimai** section below Jira with recent entries |
| 21 | Kimai list — default sort | Open Kimai section unfiltered | Entries ordered by start time, most recent first |
| 22 | Kimai list — search | Enter text in Kimai search | Results narrow via `term` (description); resets to page 1 |
| 23 | Kimai list — filters | Filter by project, activity, or running/stopped | List updates server-side; count summary updates; **activity filter disabled until project selected** ("Select a project first") |
| 23b | Kimai list — activity load scope | Dashboard with Kimai token (large instance or mock) | Page loads without tab freeze/crash; network shows **no** paginated `GET /api/activities?visible=1` sweep on initial `/` load; activities fetched only after project filter chosen |
| 24 | Kimai list — date range | Select Last 7 days / Last 30 days | Only entries in range shown |
| 25 | Kimai list — load more | >25 entries (mock or real) | First 25 shown; Load more appends next page |
| 26 | Kimai list — running row | Active timesheet exists | Row shows **Running (`HH:MM`)** in Kimai section |
| 26b | Kimai list — stopped duration | Stopped entry in list | Duration shown as **`HH:MM`** (no seconds) |
| 26b | Kimai list — UI link | Click Kimai link on a row | Opens Kimai UI for that timesheet in new tab (`KIMAI_BASE_URL` + path) |
| 27 | Kimai list — restart | Click play on a stopped Kimai row | New active entry with same project/activity/description; banner updates; row shows stop |
| 28 | Kimai list — stop | Click stop on running Kimai row | Entry stopped; banner hides; row shows play |
| 29 | Kimai list — restart while active | Timer running on task A; play on stopped Kimai row B | A stopped; B restarted and active |
| 30 | Kimai list — no token | User without Kimai token | Kimai section connect prompt; timer controls prompt; Jira unaffected |
| 31 | Kimai list — error isolation | Invalid Kimai token | Kimai section error only; Jira + My Checklist work |
| 32 | Unit tests | `docker compose exec app npm test` | All tests pass (Kimai helpers, mapping, description, list query) |
| 33 | E2E tests | `docker compose exec app npm run test:e2e` | `kimai-timer` spec passes with Kimai mock |
| 34 | Compose still runnable | `docker compose down && docker compose up` | Stack starts; mappings and credentials persist |

---

## Security checks

Phase-specific gate for **phase-security-check**; baseline in [security-baseline.md](../security-baseline.md).

| # | Check | How to verify | Pass criteria |
|---|--------|---------------|---------------|
| S1 | Timer action auth | Unauthenticated POST to start/stop timer | Rejected; no Kimai API calls |
| S2 | Kimai URL fixed | Grep Kimai client | Base URL from `KIMAI_BASE_URL` env only; no user-supplied host |
| S3 | Token server-only | Grep client components for Kimai token | Token never in client bundle or poll responses |
| S4 | Mapping isolation | User A saves mappings; inspect as User B | B cannot read or overwrite A's rows |
| S5 | Task ref validation | Server actions for start | Reject unknown `source`, empty `externalId`, oversized `label` |
| S6 | Kimai ID validation | Save mapping / modal start | Project/activity IDs validated as positive integers; reject garbage |
| S7 | No token leakage | Kimai API errors in UI | No API token or Bearer value in messages or logs |
| S8 | Per-user timer scope | Start as User A; poll as User B | B's poll shows no active timer from A's session |
| S9 | List query validation | Inspect Kimai list query builder | `term` length-capped; project/activity IDs positive integers; `orderBy`/`order` whitelisted; datetimes HTML5 format |
| S10 | List fetch auth | Unauthenticated load-more / list action | Rejected; no Kimai API calls |
| S11 | Restart/stop timesheet id | Server actions for restart/stop by id | Reject non-numeric or empty id; Kimai API enforces ownership |

---

## Merge criteria

- All checks above pass (Kimai checks may use E2E mocks; optional real-Kimai spot-check recommended).
- Spec docs present under `specs/2026-06-25-kimai-timer/`.
- Branch **`phase-6-kimai-timer`** ready for review; Phase 7 (MVP polish) spec can begin after merge.

---

## Notes

- Kimai allows **one active timesheet** per user — switching tasks stops the previous entry server-side.
- Polling interval ~**30s** for banner elapsed time; exact cadence may vary slightly.
- Manual todos **always** use the start modal — no saved Kimai mapping for manual tasks.
- Kimai list uses **`GET /api/timesheets`** with server-side `term`, `projects[]`, `activities[]`, `active`, `begin`/`end`, `orderBy`, `order`, `page`, `size` — see [Kimai REST API](https://www.kimai.org/documentation/rest-api.html).
- Kimai list rows support **restart** (`PATCH /api/timesheets/{id}/restart` on play) and **stop** on the running row.
- **Activity dropdowns** (Kimai list toolbar, start modal, customization mappings) must **not** load the full Kimai activity catalog on page open. Load projects first; fetch activities for the selected project only. Loading thousands of `<option>` elements caused browser tab crashes in production.
- **List row datetimes** render in the **browser's local timezone** after hydration (SSR placeholder avoids UTC vs local mismatch in Docker). No React hydration warnings on Kimai timesheet rows.
- Phase 6 does not add manual dashboard refresh or GitLab/Calendar timer controls.
