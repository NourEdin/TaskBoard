# Phase 5 — Priority rules (Jira): Implementation Plan

Spec: [requirements.md](requirements.md) · Validation: [validation.md](validation.md)

Execute task groups in order. Each group should leave the repo in a runnable state before moving on.

**Progress:** Mark `- [x]` when a task is done. On resume, start at the first unchecked `- [ ]` item.

---

## 1. Constants & types

- [ ] Add `STALE_REVIEW_DAYS` (default `3`) to `.env.example` with comment; read in server code (env override optional).
- [ ] Extend `JiraIssue` type with `updated: string` (ISO); update mapper to request/parse Jira `updated` field.
- [ ] Add `FocusItem` / `FocusJiraIssue` type with `rule: "in_progress" | "stale_waiting"` for grouping and tests.
- [ ] Add `FocusDismissalKind` enum or union: `hide` | `snooze`.

---

## 2. Prisma schema & migration

- [ ] Add `JiraWaitingColumn` model: `id`, `userId` (FK), `projectKey`, `statusName`, timestamps; unique `[userId, projectKey, statusName]`; cascade on user delete.
- [ ] Add `FocusDismissal` model: `id`, `userId` (FK), `source` (e.g. `jira`), `externalId` (issue key), `kind`, `snoozeUntil` (nullable DateTime), timestamps; unique `[userId, source, externalId]`; cascade on user delete.
- [ ] Create and apply migration; run `prisma generate` in Docker.

---

## 3. Data access helpers

- [ ] Add `lib/jira-waiting-columns.ts`: `getWaitingColumns(userId)`, `replaceWaitingColumns(userId, selections)`, scoped by `userId`.
- [ ] Add `lib/focus-dismissals.ts`: `getDismissals(userId)`, `hideItem`, `snoozeItem`, `restoreItem`; filter active snoozes (`snoozeUntil > now`); scoped by `userId`.
- [ ] Add unit tests for dismissal active/expired logic and column persistence.

---

## 4. Focus JQL & fetch

- [ ] Add `buildInProgressFocusJql()` → base assignee-open + `statusCategory = "In Progress"`.
- [ ] Add `buildStaleWaitingFocusJql(waitingColumns, staleDays)` → status IN per-project marked columns + `updated <= -Nd`; return empty/no-op when no columns configured.
- [ ] Add `fetchFocusJiraIssues({ siteUrl, email, apiToken, waitingColumns, staleDays })` — two searches (or one combined query if safe), map to `FocusJiraIssue[]`, dedupe overlap (in-progress wins).
- [ ] Sort: in-progress group first, stale second; `updated DESC` within groups.
- [ ] Vitest: JQL builders, overlap dedupe, stale date clause, sanitization of status names in JQL literals.

---

## 5. Jira project statuses API

- [ ] Add `fetchJiraProjectStatuses({ siteUrl, email, apiToken })` — call Jira API for projects + statuses/columns (e.g. `/rest/api/3/project/search` + per-project statuses).
- [ ] Map to `{ projectKey, projectName, statuses: string[] }[]` for customization UI.
- [ ] Handle missing token / API errors with typed results for UI.

---

## 6. Server actions

- [ ] Add `app/actions/customization.ts`: `saveJiraWaitingColumnsAction` — require session; validate project keys and status names; replace user's waiting column rows; `revalidatePath` for `/settings/customization` and `/`.
- [ ] Add `app/actions/focus.ts`: `hideFocusItemAction`, `snoozeFocusItemAction` (preset key: `eod` | `tomorrow` | `next_week`), `restoreFocusItemAction` — require session; validate `source` + `externalId`; upsert/delete dismissal; `revalidatePath` `/`.
- [ ] Add `lib/snooze-presets.ts`: compute `snoozeUntil` from preset + client timezone offset or explicit timezone param from form.

---

## 7. Customization settings page

- [ ] Add `app/settings/customization/page.tsx` — auth-protected; server component loads project/status tree when Jira token present.
- [ ] Add `app/components/jira-waiting-columns-form.tsx` — checkbox grid per project/status; save action; empty state when no token (link to integrations).
- [ ] Add **Customization** link to profile dropdown → `/settings/customization`.
- [ ] Ensure `/settings/integrations` stays token-only (no waiting-column UI).

---

## 8. Focus section UI

- [ ] Refactor `app/components/focus-section.tsx` to async server component (or server wrapper + client tab/actions) that loads Focus items + dismissals.
- [ ] Add `app/components/focus-issue-row.tsx` — Jira row styling + primary left border; hide/snooze icon buttons with `aria-label` and tooltips.
- [ ] Main Focus list: render grouped items (in-progress, then stale) or single list preserving sort.
- [ ] Empty states: no token, no matches, all dismissed (optional copy pointing to hidden tab).
- [ ] Error state: Jira failure message; other sections unaffected.

---

## 9. Hidden items tab

- [ ] Add tab UI inside Focus card: default **Top Priority** view + **"N hidden items"** tab when N > 0.
- [ ] Hidden tab lists dismissed rows with restore action; show snooze-until for snoozed items.
- [ ] Client component for tab switch + icon button interactions calling server actions.
- [ ] Touch-friendly icon targets (`min-h-11 min-w-11`) per style guide.

---

## 10. Dashboard integration

- [ ] Wire `FocusSection` in `app/page.tsx` with session user + Jira credential check (same pattern as Jira section).
- [ ] Confirm Jira inbox section unchanged (no priority border on inbox rows).
- [ ] On dashboard load, expired snoozes excluded from dismissal filter automatically.

---

## 11. E2E fixture extension

- [ ] Extend Playwright Jira mock: issues with varied `statusCategory`, `updated`, projects/statuses for waiting-column tests.
- [ ] Fixture endpoint or header variant for project status tree on customization page.
- [ ] Optional test hook to set `snoozeUntil` in past for expiry test.

---

## 12. Automated tests

- [ ] Vitest: all new helpers (JQL, stale, dismissals, snooze presets, overlap).
- [ ] Playwright: `tests/e2e/focus-priority.spec.ts` (or extend `dashboard-shell` / `jira-read`) — Focus list, customization, hide, snooze tab, isolation.
- [ ] Update `dashboard-shell.spec.ts` if placeholder assertion must change to conditional Focus content.

---

## 13. Smoke verification

- [ ] Walk through every check in [validation.md](validation.md) manually.
- [ ] Run **phase-security-check** subagent; resolve Critical and Warning findings.
- [ ] Fix any failures before marking Phase 5 complete.
