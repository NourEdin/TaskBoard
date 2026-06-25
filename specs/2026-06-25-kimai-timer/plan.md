# Phase 6 — Kimai timer: Implementation Plan

Spec: [requirements.md](requirements.md) · Validation: [validation.md](validation.md)

Execute task groups in order. Each group should leave the repo in a runnable state before moving on.

**Progress:** Mark `- [x]` when a task is done. On resume, start at the first unchecked `- [ ]` item.

---

## 1. Env & types

- [ ] Add `KIMAI_BASE_URL` to `.env.example` with comment (no trailing slash; ops-assigned Kimai host).
- [ ] Pass `KIMAI_BASE_URL` into the `app` service in `docker-compose.yml` (mirror `JIRA_SITE_URL` pattern).
- [ ] Add `getKimaiBaseUrl()` helper (server-only); return `null` when unset.
- [ ] Add `TimerTaskRef`, `KimaiTimesheet`, `KimaiProject`, `KimaiActivity`, `ActiveTimerState` types in `lib/kimai/types.ts`.
- [ ] Add `buildTimesheetDescription(task: TimerTaskRef)` helper with unit tests.

---

## 2. Kimai API client

- [ ] Add `lib/kimai/client.ts` — server-only `fetch` wrapper: Bearer auth, fixed base URL from env, JSON parse, typed errors.
- [ ] Implement `listKimaiProjects`, `listKimaiActivities(projectId)`, `listKimaiTimesheets(params)`, `getActiveTimesheet`, `startTimesheet({ projectId, activityId, description })`, `stopTimesheet(timesheetId)`, `restartTimesheet(timesheetId)`.
- [ ] Map Kimai API shapes to app types; handle empty active (no running entry); parse `X-Total-Count` when present.
- [ ] Vitest: mock `fetch` for URL construction, auth header, start/stop payloads, list query string.

---

## 2b. Kimai list params & query builder

- [ ] Add `lib/kimai-list-params.ts` — parse/build URL params (`kimaiSearch`, `kimaiProject`, `kimaiActivity`, `kimaiState`, `kimaiRange`, `kimaiSort`, `kimaiOrder`, page); constants for page size 25.
- [ ] Add `lib/kimai-list-query.ts` — map `KimaiListParams` → Kimai API query (`term`, `projects[]`, `activities[]`, `active`, `begin`, `end`, `orderBy`, `order`, `page`, `size`, `full=1`); date-range presets (7d, 30d).
- [ ] Add `KimaiTimesheetRow` display type + mapper (description, project/activity names, begin, end, duration, running flag).
- [ ] Vitest: query builder, date presets, param parsing, row mapper.

---

## 2c. Kimai timesheet fetch

- [ ] Add `fetchKimaiTimesheets({ apiToken, listParams })` — call list endpoint; return rows, page, `isLast`, optional `totalCount`.
- [ ] Add `fetchKimaiFilterOptions({ apiToken })` — projects + activities for toolbar dropdowns.
- [ ] Extend E2E mock with paginated timesheet fixtures and filter behavior.

---

## 3. Prisma schema & migration

- [ ] Add `KimaiProjectMapping` model: `id`, `userId` (FK), `jiraProjectKey` (String), `kimaiProjectId` (Int), `kimaiActivityId` (Int), timestamps; unique `[userId, jiraProjectKey]`; cascade on user delete.
- [ ] Create and apply migration; run `prisma generate` in Docker.

---

## 4. Mapping data access

- [ ] Add `lib/kimai-mappings.ts`: `getMapping(userId, jiraProjectKey)`, `upsertMapping`, `deleteMapping`, `listMappings(userId)` — all scoped by `userId`.
- [ ] Add `resolveKimaiTarget(userId, task: TimerTaskRef)` → mapping or `null` (`null` always for `source: "manual"`).
- [ ] Vitest: resolver paths for Jira project hit, miss, and manual-always-modal.

---

## 5. Integrations settings — Kimai token

- [ ] Extend `/settings/integrations` with Kimai API token field (save/update/masked display); `provider = kimai`.
- [ ] Reuse existing encrypt/decrypt credential helpers; `revalidatePath` after save.
- [ ] Empty state copy when `KIMAI_BASE_URL` unset (ops misconfiguration hint).

---

## 6. Customization — Kimai mappings UI

- [ ] Add Kimai section to `/settings/customization`: requires Kimai token + `KIMAI_BASE_URL`.
- [ ] Server-load Kimai projects/activities for dropdowns (or lazy-load activities per project).
- [ ] Form: list existing Jira project → Kimai mappings; add row (Jira project picker from user's Jira projects + Kimai project/activity selects); delete row.
- [ ] Server action `saveKimaiMappingsAction` — validate IDs, session, `userId` scope; `revalidatePath` `/settings/customization` and `/`.

---

## 7. Timer server actions & API route

- [ ] Add `startTimerAction({ task, projectId?, activityId?, rememberMapping? })` — resolve mapping or use modal-supplied IDs; stop any active timesheet first; create new entry; optional upsert mapping; on stop-then-start partial failure, return clear error without corrupting UI state.
- [ ] Add `restartTimesheetAction({ timesheetId })` — validate id; stop any other active timesheet first; call Kimai restart; return new active state.
- [ ] Add `stopTimerAction({ timesheetId? })` — stop user's active Kimai timesheet (specific id or current active).
- [ ] Add `getActiveTimerAction()` or `GET` route handler for polling — return `ActiveTimerState` (task label when `TimerTaskRef` known, else timesheet description, `begin`, elapsed seconds, timesheet id) without leaking token.
- [ ] Validate `TimerTaskRef` server-side (`source` enum, non-empty `externalId`, reasonable `label` length).
- [ ] `revalidatePath` `/` after start/stop.

---

## 8. E2E Kimai mock fixture

- [ ] Add `lib/kimai/e2e-mock.ts` + request header constant (e.g. `x-playwright-kimai-mock`).
- [ ] Mock: projects, activities, paginated timesheet list, active timesheet get, start POST, stop PATCH, restart PATCH; in-memory active state per test session.
- [ ] Wire mock in client when header present (mirror Jira mock pattern).

---

## 9. Row timer controls

- [ ] Add `app/components/timer-control-button.tsx` — client component: play/stop icon, disabled when no Kimai token, calls server actions.
- [ ] Integrate into `jira-issue-row` / Jira list row component.
- [ ] Integrate into `focus-issue-row`.
- [ ] Integrate into `todo-row`.
- [ ] Active row styling when task matches active timer (teal accent per style guide).

---

## 10. Start-without-mapping modal

- [ ] Add `app/components/kimai-start-modal.tsx` — project/activity selects (props or fetch), optional remember checkbox (Jira only), Start/Cancel.
- [ ] Open from timer control when `resolveKimaiTarget` returns null (always for manual todos).
- [ ] On confirm: call `startTimerAction` with selected IDs + remember flag (Jira only).

---

## 11. Active timer nav UI

- [ ] Add `app/components/active-timer-banner.tsx` — client component: poll `getActiveTimer` every ~30s; show Kimai chip, label (task label or timesheet description fallback), elapsed; hide when inactive.
- [ ] Add global **Stop** control in `dashboard-shell` / top nav header (visible when active).
- [ ] Wire banner + stop into authenticated layout.

---

## 12b. Kimai recent entries section

- [ ] Add `app/components/kimai-icon.tsx` (or reuse existing if present).
- [ ] Add `app/components/kimai-list-toolbar.tsx` — search, project/activity/state/range filters, sort controls, count summary.
- [ ] Add `app/components/kimai-timesheet-row.tsx` — row with teal badge, description, project/activity, times, duration/running; **link to Kimai UI** (`KIMAI_BASE_URL` + timesheet path, new tab); **play/stop** via shared timer control (restart on play for stopped entries).
- [ ] Pass `activeTimesheetId` into list/rows so the matching row shows stop + active styling.
- [ ] Add `app/components/kimai-timesheet-list.tsx` — scrollable list + load-more server action (page increment).
- [ ] Add `app/components/kimai-list-frame.tsx` — card shell mirroring Jira list frame (max-height scroll).
- [ ] Add `app/components/kimai-section.tsx` — server component: token check, initial fetch, toolbar, empty/error states.
- [ ] Add `loadMoreKimaiTimesheetsAction` server action for pagination.
- [ ] Add `kimai` slot to `dashboard-shell.tsx`; wire `KimaiSection` in `app/page.tsx` below Jira with `searchParams`.

---

## 12c. Dashboard integration

- [ ] Pass Kimai credential presence + active timer hint from `app/page.tsx` to row components where needed.
- [ ] Ensure Focus, Jira inbox, and My Checklist sections all render timer controls.
- [ ] Kimai section loads independently — Kimai list failure does not break Jira/Focus/manual sections.
- [ ] No Kimai token: muted tooltip on play ("Connect Kimai in Integrations"); Kimai section shows connect prompt.

---

## 13. Automated tests

- [ ] Vitest: description builder, mapping resolver, elapsed formatter, client helpers, list query builder, row mapper.
- [ ] Playwright: `tests/e2e/kimai-timer.spec.ts` — token, start/stop, banner, global stop, switch task, Jira modal mapping, manual always-modal, per-user isolation, Kimai list search/filter/load-more, **Kimai list restart/stop**.
- [ ] Document Kimai mock header in test helpers README or inline comment.

---

## 14. Smoke verification

- [ ] Walk through every check in [validation.md](validation.md) manually.
- [ ] Run **phase-security-check** subagent; resolve Critical and Warning findings.
- [ ] Fix any failures before marking Phase 6 complete.
