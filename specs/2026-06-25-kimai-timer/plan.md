# Phase 6 — Kimai timer: Implementation Plan

Spec: [requirements.md](requirements.md) · Validation: [validation.md](validation.md)

Execute task groups in order. Each group should leave the repo in a runnable state before moving on.

**Progress:** Mark `- [x]` when a task is done. On resume, start at the first unchecked `- [ ]` item.

---

## 1. Env & types

- [x] Add `KIMAI_BASE_URL` to `.env.example` with comment (no trailing slash; ops-assigned Kimai host).
- [x] Pass `KIMAI_BASE_URL` into the `app` service in `docker-compose.yml` (mirror `JIRA_SITE_URL` pattern).
- [x] Add `getKimaiBaseUrl()` helper (server-only); return `null` when unset.
- [x] Add `TimerTaskRef`, `KimaiTimesheet`, `KimaiProject`, `KimaiActivity`, `ActiveTimerState` types in `lib/kimai/types.ts`.
- [x] Add `buildTimesheetDescription(task: TimerTaskRef)` helper with unit tests.

---

## 2. Kimai API client

- [x] Add `lib/kimai/client.ts` — server-only `fetch` wrapper: Bearer auth, fixed base URL from env, JSON parse, typed errors.
- [x] Implement `listKimaiProjects`, `listKimaiActivities(projectId)`, `listKimaiTimesheets(params)`, `getActiveTimesheet`, `startTimesheet({ projectId, activityId, description })`, `stopTimesheet(timesheetId)`, `restartTimesheet(timesheetId)`.
- [x] Map Kimai API shapes to app types; handle empty active (no running entry); parse `X-Total-Count` when present.
- [x] Vitest: mock `fetch` for URL construction, auth header, start/stop payloads, list query string.

---

## 2b. Kimai list params & query builder

- [x] Add `lib/kimai-list-params.ts` — parse/build URL params (`kimaiSearch`, `kimaiProject`, `kimaiActivity`, `kimaiState`, `kimaiRange`, `kimaiSort`, `kimaiOrder`, page); constants for page size 25.
- [x] Add `lib/kimai-list-query.ts` — map `KimaiListParams` → Kimai API query (`term`, `projects[]`, `activities[]`, `active`, `begin`, `end`, `orderBy`, `order`, `page`, `size`, `full=1`); date-range presets (7d, 30d).
- [x] Add `KimaiTimesheetRow` display type + mapper (description, project/activity names, begin, end, duration, running flag).
- [x] Vitest: query builder, date presets, param parsing, row mapper.

---

## 2c. Kimai timesheet fetch

- [x] Add `fetchKimaiTimesheets({ apiToken, listParams })` — call list endpoint; return rows, page, `isLast`, optional `totalCount`.
- [x] Add `fetchKimaiFilterOptions({ apiToken, activityProjectId? })` — projects always; activities only when `activityProjectId` set (`listKimaiActivities`). Dashboard toolbar, start modal, and customization mappings lazy-load activities per project — never `listAllKimaiActivities` on page load.
- [x] Extend E2E mock with paginated timesheet fixtures and filter behavior.

---

## 3. Prisma schema & migration

- [x] Add `KimaiProjectMapping` model: `id`, `userId` (FK), `jiraProjectKey` (String), `kimaiProjectId` (Int), `kimaiActivityId` (Int), timestamps; unique `[userId, jiraProjectKey]`; cascade on user delete.
- [x] Create and apply migration; run `prisma generate` in Docker.

---

## 4. Mapping data access

- [x] Add `lib/kimai-mappings.ts`: `getMapping(userId, jiraProjectKey)`, `upsertMapping`, `deleteMapping`, `listMappings(userId)` — all scoped by `userId`.
- [x] Add `resolveKimaiTarget(userId, task: TimerTaskRef)` → mapping or `null` (`null` always for `source: "manual"`).
- [x] Vitest: resolver paths for Jira project hit, miss, and manual-always-modal.

---

## 5. Integrations settings — Kimai token

- [x] Extend `/settings/integrations` with Kimai API token field (save/update/masked display); `provider = kimai`.
- [x] Reuse existing encrypt/decrypt credential helpers; `revalidatePath` after save.
- [x] Empty state copy when `KIMAI_BASE_URL` unset (ops misconfiguration hint).

---

## 6. Customization — Kimai mappings UI

- [x] Add Kimai section to `/settings/customization`: requires Kimai token + `KIMAI_BASE_URL`.
- [x] Server-load Kimai **projects** for dropdowns; **lazy-load activities per selected Kimai project** via `loadKimaiActivitiesForProjectAction` (client fetch on project change).
- [x] Form: list existing Jira project → Kimai mappings; add row (Jira project picker from user's Jira projects + Kimai project/activity selects); delete row.
- [x] Server action `saveKimaiMappingsAction` — validate IDs, session, `userId` scope; `revalidatePath` `/settings/customization` and `/`.

---

## 7. Timer server actions & API route

- [x] Add `startTimerAction({ task, projectId?, activityId?, rememberMapping? })` — resolve mapping or use modal-supplied IDs; stop any active timesheet first; create new entry; optional upsert mapping; on stop-then-start partial failure, return clear error without corrupting UI state.
- [x] Add `restartTimesheetAction({ timesheetId })` — validate id; stop any other active timesheet first; call Kimai restart; return new active state.
- [x] Add `stopTimerAction({ timesheetId? })` — stop user's active Kimai timesheet (specific id or current active).
- [x] Add `getActiveTimerAction()` or `GET` route handler for polling — return `ActiveTimerState` (task label when `TimerTaskRef` known, else timesheet description, `begin`, elapsed seconds, timesheet id) without leaking token.
- [x] Validate `TimerTaskRef` server-side (`source` enum, non-empty `externalId`, reasonable `label` length).
- [x] `revalidatePath` `/` after start/stop.

---

## 8. E2E Kimai mock fixture

- [x] Add `lib/kimai/e2e-mock.ts` + request header constant (e.g. `x-playwright-kimai-mock`).
- [x] Mock: projects, activities, paginated timesheet list, active timesheet get, start POST, stop PATCH, restart PATCH; in-memory active state per test session.
- [x] Wire mock in client when header present (mirror Jira mock pattern).

---

## 9. Row timer controls

- [x] Add `app/components/timer-control-button.tsx` — client component: play/stop icon, disabled when no Kimai token, calls server actions.
- [x] Integrate into `jira-issue-row` / Jira list row component.
- [x] Integrate into `focus-issue-row`.
- [x] Integrate into `todo-row`.
- [x] Active row styling when task matches active timer (teal accent per style guide).

---

## 10. Start-without-mapping modal

- [x] Add `app/components/kimai-start-modal.tsx` — project select on open; activity select after project chosen (`loadKimaiActivitiesForProjectAction`); optional remember checkbox (Jira only), Start/Cancel.
- [x] Open from timer control when `resolveKimaiTarget` returns null (always for manual todos).
- [x] On confirm: call `startTimerAction` with selected IDs + remember flag (Jira only).

---

## 11. Active timer nav UI

- [x] Add `app/components/active-timer-banner.tsx` — client component: poll `getActiveTimer` every ~30s; show Kimai chip, label (task label or timesheet description fallback), elapsed **`HH:MM`**; hide when inactive.
- [x] Add global **Stop** control in `dashboard-shell` / top nav header (visible when active).
- [x] Wire banner + stop into authenticated layout.

---

## 12b. Kimai recent entries section

- [x] Add `app/components/kimai-icon.tsx` (or reuse existing if present).
- [x] Add `app/components/kimai-list-toolbar.tsx` — search, project/activity/state/range filters, sort controls, count summary.
- [x] Add `app/components/kimai-timesheet-row.tsx` — row with teal badge, description, project/activity, times, duration/running; **link to Kimai UI** (`KIMAI_BASE_URL` + timesheet path, new tab); **play/stop** via shared timer control (restart on play for stopped entries). Begin/end labels use `ClientLocalDateTime` (`useSyncExternalStore` + `<time dateTime>`) so browser-local formatting does not SSR-hydrate against Docker UTC.
- [x] Pass `activeTimesheetId` into list/rows so the matching row shows stop + active styling.
- [x] Add `app/components/kimai-timesheet-list.tsx` — scrollable list + load-more server action (page increment).
- [x] Add `app/components/kimai-list-frame.tsx` — card shell mirroring Jira list frame (max-height scroll).
- [x] Add `app/components/kimai-section.tsx` — server component: token check, initial fetch, toolbar, empty/error states.
- [x] Add `loadMoreKimaiTimesheetsAction` server action for pagination.
- [x] Add `kimai` slot to `dashboard-shell.tsx`; wire `KimaiSection` in `app/page.tsx` below Jira with `searchParams`.

---

## 12c. Dashboard integration

- [x] Pass Kimai credential presence + active timer hint from `app/page.tsx` to row components where needed.
- [x] Ensure Focus, Jira inbox, and My Checklist sections all render timer controls.
- [x] Kimai section loads independently — Kimai list failure does not break Jira/Focus/manual sections.
- [x] No Kimai token: muted tooltip on play ("Connect Kimai in Integrations"); Kimai section shows connect prompt.

---

## 13. Automated tests

- [x] Vitest: description builder, mapping resolver, elapsed formatter, client helpers, list query builder, row mapper.
- [x] Playwright: `tests/e2e/kimai-timer.spec.ts` — token, start/stop, banner, global stop, switch task, Jira modal mapping, manual always-modal, per-user isolation, Kimai list search/filter/load-more, **Kimai list restart/stop**, **elapsed after refresh**, **fresh start at `00:00`**, **minute-precision stopped duration**.
- [x] Document Kimai mock header in test helpers README or inline comment.

---

## 14. Smoke verification

- [ ] Walk through every check in [validation.md](validation.md) manually.
- [ ] Run **phase-security-check** subagent; resolve Critical and Warning findings.
- [ ] Fix any failures before marking Phase 6 complete.
