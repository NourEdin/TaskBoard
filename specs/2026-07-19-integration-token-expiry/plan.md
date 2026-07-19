# Phase 10.1 — Integration token expiry: Implementation Plan

Spec: [requirements.md](requirements.md) · Validation: [validation.md](validation.md)

Execute task groups in order. Each group should leave the repo in a runnable state before moving on.

**Progress:** Mark `- [x]` when a task is done. On resume, start at the first unchecked `- [ ]` item.

---

## 1. Shared auth-error helpers

- [ ] Add server-side helper(s) to classify integration failures as auth errors when `status` is **401** or **403** (reuse existing `{ ok: false, status?, error }` result shapes — no new `kind` field).
- [ ] Add small UI helper or component for section-level auth errors: destructive text + inline link to `/settings/integrations` using standard copy from [requirements.md](requirements.md).
- [ ] Unit tests: auth vs non-auth classification for Jira, GitLab, and Kimai client result shapes.

---

## 2. Jira identity fallback check (empty-result only)

- [ ] Add **`getJiraUser`** (or equivalent) in `lib/jira.ts`: `GET /rest/api/3/myself`; map to display name; return **401/403** auth errors using existing result shapes.
- [ ] In **`fetchAssignedOpenIssues`**, call **`getJiraUser`** only when a search call's returned `issues` array is **empty** — cover **every** empty-return branch (the main end-of-results path and the "requested page beyond last" early-return path around the pagination loop). Skip **`getJiraUser`** entirely when search returns any issues (nonempty already proves auth succeeded). Do **not** add this check to **`fetchFocusJiraIssues`** or **`fetchAssignedOpenProjects`** — out of scope.
- [ ] Apply the same empty-result fallback check inside **`loadMoreJiraIssuesAction`**'s call path (page > 1 requests use the same `fetchAssignedOpenIssues` function, so this should fall out of the change above — verify explicitly with a test).
- [ ] Propagate **`status?: number`** on **`JiraFetchResult`** / internal `{ ok: false }` paths so dashboard auth classification can distinguish **401/403** from generic errors.
- [ ] Unit tests: **`getJiraUser`** success and **401/403**; **`fetchAssignedOpenIssues`** with mock search returning **200 + empty** but **`/myself` 401** → auth error (not empty inbox); **`fetchAssignedOpenIssues`** with mock search returning **nonempty** issues → **`getJiraUser`**/`/myself` is **not called** (assert mock `fetchFn` call count).

---

## 3. Dashboard section auth-error UX

- [ ] **Jira section** — When the identity fallback check (or rare search **401/403**) returns auth failure, render auth error component (not empty-list or filter-empty copy). Legitimately empty filtered/searched views (nonempty `/myself`, empty issues) still render normal empty-state copy.
- [ ] **GitLab section** — When user or MR fetch returns auth failure (**401/403**), render auth error component with standard copy (not empty MR copy or legacy credential message alone).
- [ ] **Kimai section** — When timesheet fetch returns auth failure (**401/403**), render auth error component with standard copy (not empty timesheet copy).
- [ ] Confirm **Focus** and **Kimai timer** surfaces are unchanged (out of scope).

---

## 4. Jira test connection

- [ ] Add **`verifyJiraToken`** in `lib/jira.ts`: reuse **`getJiraUser`**, then lightweight assigned-issue search via `POST /rest/api/3/search/jql` (`maxResults: 1`).
- [ ] Add `verifyE2eJiraToken` in `lib/jira.ts` (mirror `verifyE2eGitLabToken`) for E2E mock path.
- [ ] Add `testJiraTokenAction` in `app/actions/integrations.ts` (mirror GitLab: session check, env check, read stored token, E2E mock branch, call verify helper, generic errors).
- [ ] Extend `JiraIntegrationsForm` with **Test connection** block when token saved (same UX pattern as GitLab form).
- [ ] Unit tests for `verifyJiraToken` success, **401/403 on `/myself`**, and missing env.

---

## 5. Kimai test connection

- [ ] Add `verifyKimaiToken` in `lib/kimai/client.ts`: `GET /api/users/me` then `GET /api/timesheets?size=1`.
- [ ] Add `verifyE2eKimaiToken` in `lib/kimai/e2e-mock.ts` (mirror GitLab E2E verify helper).
- [ ] Add `testKimaiTokenAction` in `app/actions/integrations.ts` (mirror GitLab: session check, env check, E2E mock branch).
- [ ] Extend `KimaiIntegrationsForm` with **Test connection** block when token saved.
- [ ] Unit tests for `verifyKimaiToken` success, 401/403, and missing env.

---

## 6. GitLab test connection alignment

- [ ] Review existing `testGitLabTokenAction` / `verifyGitLabToken`; align auth-failure messages with standard copy where shown in dashboard sections (no behavior regression).
- [ ] Confirm save actions still do not call external APIs on submit.

---

## 7. E2E tests

- [ ] Extend Jira, GitLab, and Kimai e2e-mock fixtures with an auth-failure mode (secondary header or mock value, mirroring `E2E_SNOOZE_PAST_HEADER`) so dashboard sections can return auth failure without live APIs.
- [ ] **Jira:** mock fixture returns an **empty issue list** and **`/myself` 401/403** together (production-realistic — search alone returns **200 + empty** on bad credentials; the fallback check is what surfaces the failure).
- [ ] Playwright: Jira section with mock empty search + **`/myself` 401** — auth error + Integrations link visible; no “no open issues” copy.
- [ ] Playwright: GitLab section with mock 401 — auth error + Integrations link visible; no empty MR copy.
- [ ] Playwright: Kimai section with mock 401 — auth error + Integrations link visible; no empty timesheet copy.
- [ ] Playwright: Jira and Kimai **Test connection** on `/settings/integrations` (mock success + mock auth failure); GitLab test connection regression check.

---

## 8. Smoke verification

- [ ] Walk through every check in [validation.md](validation.md) manually.
- [ ] Run **phase-security-check** subagent; resolve Critical and Warning findings.
- [ ] Fix any failures before marking Phase 10.1 complete.
