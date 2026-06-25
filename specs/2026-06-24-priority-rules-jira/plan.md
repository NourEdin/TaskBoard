# Phase 5 — Priority rules (Jira): Implementation Plan

Spec: [requirements.md](requirements.md) · Validation: [validation.md](validation.md)

Execute task groups in order. Each group should leave the repo in a runnable state before moving on.

**Progress:** Mark `- [x]` when a task is done. On resume, start at the first unchecked `- [ ]` item.

---

## 1. Constants & types

- [x] Add `STALE_REVIEW_DAYS` (default `3`) to `.env.example` with comment; read in server code (env override optional).
- [x] Extend `JiraIssue` type with `updated: string` (ISO); update mapper to request/parse Jira `updated` field.
- [x] Add `FocusItem` / `FocusJiraIssue` type with `rule: "in_progress" | "stale_waiting"` for grouping and tests.
- [x] Add `FocusDismissalKind` enum or union: `hide` | `snooze`.

---

## 2. Prisma schema & migration

- [x] Add `JiraWaitingColumn` model: `id`, `userId` (FK), `projectKey`, `statusName`, timestamps; unique `[userId, projectKey, statusName]`; cascade on user delete.
- [x] Add `FocusDismissal` model: `id`, `userId` (FK), `source` (e.g. `jira`), `externalId` (issue key), `kind`, `snoozeUntil` (nullable DateTime), timestamps; unique `[userId, source, externalId]`; cascade on user delete.
- [x] Create and apply migration; run `prisma generate` in Docker.

---

## 3. Data access helpers

- [x] Add `lib/jira-waiting-columns.ts`: `getWaitingColumns(userId)`, `replaceWaitingColumns(userId, selections)`, scoped by `userId`.
- [x] Add `lib/focus-dismissals.ts`: `getDismissals(userId)`, `hideItem`, `snoozeItem`, `restoreItem`; filter active snoozes (`snoozeUntil > now`); scoped by `userId`.
- [x] Add unit tests for dismissal active/expired logic and column persistence.

---

## 4. Focus JQL & fetch

- [x] Add `buildInProgressFocusJql()` → base assignee-open + `statusCategory = "In Progress"`.
- [x] Add `buildStaleWaitingFocusJql(waitingColumns, staleDays)` → status IN per-project marked columns + `updated <= -Nd`; return empty/no-op when no columns configured.
- [x] Add `fetchFocusJiraIssues({ siteUrl, email, apiToken, waitingColumns, staleDays })` — two searches (or one combined query if safe), map to `FocusJiraIssue[]`, dedupe overlap (in-progress wins).
- [x] Sort: **My tasks** (`in_progress`) first, **Need follow-up** (`stale_waiting`) second; `updated DESC` within each subsection.
- [x] Vitest: JQL builders, overlap dedupe, stale date clause, sanitization of status names in JQL literals.

---

## 5. Jira project statuses API

- [x] Add `fetchJiraProjectStatuses({ siteUrl, email, apiToken })` — call Jira API for projects + statuses/columns (e.g. `/rest/api/3/project/search` + per-project statuses).
- [x] Map to `{ projectKey, projectName, statuses: string[] }[]` for customization UI.
- [x] Handle missing token / API errors with typed results for UI.

---

## 6. Server actions

- [x] Add `app/actions/customization.ts`: `saveJiraWaitingColumnsAction` — require session; validate project keys and status names; replace user's waiting column rows; `revalidatePath` for `/settings/customization` and `/`.
- [x] Add `app/actions/focus.ts`: `hideFocusItemAction`, `snoozeFocusItemAction` (preset key: `eod` | `tomorrow` | `next_week`), `restoreFocusItemAction` — require session; validate `source` + `externalId`; upsert/delete dismissal; `revalidatePath` `/`.
- [x] Add `lib/snooze-presets.ts`: compute `snoozeUntil` from preset + client timezone offset or explicit timezone param from form.

---

## 7. Customization settings page

- [x] Add `app/settings/customization/page.tsx` — auth-protected; server component loads project/status tree when Jira token present.
- [x] Add `app/components/jira-waiting-columns-form.tsx` — checkbox grid per project/status; save action; empty state when no token (link to integrations).
- [x] Add **Customization** link to profile dropdown → `/settings/customization`.
- [x] Ensure `/settings/integrations` stays token-only (no waiting-column UI).

---

## 8. Focus section UI

- [x] Refactor `app/components/focus-section.tsx` to async server component (or server wrapper + client tab/actions) that loads Focus items + dismissals.
- [x] Add `app/components/focus-issue-row.tsx` — Jira row styling + primary left border; hide/snooze icon buttons with `aria-label` and tooltips.
- [x] Main Focus list: render **My tasks** and **Need follow-up** subsections (headings + grouped rows by `rule`); preserve sort within each subsection.
- [x] Empty states: no token, no matches, all dismissed (optional copy pointing to hidden tab).
- [x] Error state: Jira failure message; other sections unaffected.

---

## 9. Hidden items tab

- [x] Add tab UI inside Focus card: default **Top Priority** view + **"N hidden items"** tab when N > 0.
- [x] Hidden tab lists dismissed rows with restore action; show snooze-until for snoozed items.
- [x] Client component for tab switch + icon button interactions calling server actions.
- [x] Touch-friendly icon targets (`min-h-11 min-w-11`) per style guide.

---

## 10. Dashboard integration

- [x] Wire `FocusSection` in `app/page.tsx` with session user + Jira credential check (same pattern as Jira section).
- [x] Confirm Jira inbox section unchanged (no priority border on inbox rows).
- [x] On dashboard load, expired snoozes excluded from dismissal filter automatically.

---

## 11. E2E fixture extension

- [x] Extend Playwright Jira mock: issues with varied `statusCategory`, `updated`, projects/statuses for waiting-column tests.
- [x] Fixture endpoint or header variant for project status tree on customization page.
- [x] Optional test hook to set `snoozeUntil` in past for expiry test.

---

## 12. Automated tests

- [x] Vitest: all new helpers (JQL, stale, dismissals, snooze presets, overlap).
- [x] Playwright: `tests/e2e/focus-priority.spec.ts` (or extend `dashboard-shell` / `jira-read`) — **My tasks** / **Need follow-up** subsections, customization, hide, snooze tab, isolation.
- [x] Update `dashboard-shell.spec.ts` if placeholder assertion must change to conditional Focus content.

---

## 13. Smoke verification

- [x] Walk through every check in [validation.md](validation.md) manually.
- [x] Run **phase-security-check** subagent; resolve Critical and Warning findings.
- [x] Fix any failures before marking Phase 5 complete.
