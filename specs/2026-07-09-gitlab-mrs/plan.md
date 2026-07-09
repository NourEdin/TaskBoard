# Phase 9 — GitLab MRs: Implementation Plan

Spec: [requirements.md](requirements.md) · Validation: [validation.md](validation.md)

Execute task groups in order. Each group should leave the repo in a runnable state before moving on.

**Progress:** Mark `- [x]` when a task is done. On resume, start at the first unchecked `- [ ]` item.

---

## 1. Environment & GitLab config

- [x] Add `GITLAB_BASE_URL` to `.env.example` with comment (no trailing slash; RTG self-managed or `gitlab.com`).
- [x] Pass `GITLAB_BASE_URL` into the `app` service in `docker-compose.yml` (mirror `JIRA_SITE_URL` / `KIMAI_BASE_URL`).
- [x] Add `lib/gitlab/config.ts`: `getGitLabBaseUrl()` server-only; return `null` when unset.

---

## 2. Integration credential — GitLab provider

- [x] Extend `IntegrationProvider` in `lib/integration-credentials.ts` with `"gitlab"`.
- [x] Add `saveGitLabTokenAction` and `clearGitLabTokenAction` in `app/actions/integrations.ts` (mirror Jira/Kimai: validate length, encrypt, `revalidatePath`).
- [x] Add `GitLabIntegrationsForm` component; required PAT scope note **`read_api`** in UI copy.
- [x] Extend `/settings/integrations` with GitLab section (masked token, connected state, ops hint when `GITLAB_BASE_URL` unset).
- [x] Add `verifyGitLabToken()` in `lib/gitlab/client.ts` — `GET /api/v4/user` plus lightweight `GET /api/v4/merge_requests?per_page=1` to confirm **`read_api`** list access.
- [x] Add `testGitLabTokenAction` (saved token only; auth-gated; no token in response/errors).
- [x] Add **Test connection** button in `GitLabIntegrationsForm` when a token is saved; show success with GitLab username or a permission error.

---

## 3. GitLab API client

- [x] Add `lib/gitlab/client.ts` — server-only fetch wrapper: `PRIVATE-TOKEN` auth, fixed base URL from env, JSON parse, typed errors (no token in error messages).
- [x] Implement `getGitLabUser({ apiToken })` → `{ id, username, name }` via `GET /api/v4/user`.
- [x] Implement `listGitLabMergeRequests({ apiToken, userId, queue, filters, search, sort, page, perPage })` — call `GET /api/v4/merge_requests` with queue-specific params:
  - Reviewer: `scope=reviews_for_me` (or `scope=all` + `reviewer_id`), `state=opened`, exclude drafts.
  - Author: `author_id`, `state=opened`, exclude drafts; prefer `approved=no` when GitLab supports it.
  - All: fetch reviewer + author sets, merge, dedupe by MR id, then apply search/filter/sort and paginate (25).
- [x] Post-filter reviewer queue: exclude MRs current user already approved when `approved_by` / approval data is present; when approval data missing, include all `reviewer_id` matches (documented fallback).
- [x] Map GitLab JSON to `GitLabMergeRequest`: `{ id, iid, title, projectPath, authorName, queue, state, isDraft, isWip, updatedAt, webUrl }`.
- [x] Add `fetchGitLabFilterOptions({ apiToken, userId })` — distinct project paths from both queues for toolbar dropdown.
- [x] Vitest: client URL construction, auth header, queue param mapping (**`scope=reviews_for_me`**, `author_id`, combined merge), MR mapper, search/sort param sanitization.

---

## 4. GitLab list params & query builder

- [x] Add `lib/gitlab-list-params.ts` — parse/build URL params (`gitlabSearch`, `gitlabProject`, `gitlabQueue`, `gitlabState`, `gitlabSort`, `gitlabOrder`, page); constants for page size 25.
- [x] Add `lib/gitlab-list-query.ts` — map `GitLabListParams` → GitLab API query args; queue enum (`all` | `reviewer` | `author`).
- [x] Vitest: param parsing, query builder, sort/filter combinations.

---

## 5. GitLab section on dashboard

- [x] Add `app/components/gitlab-icon.tsx` (simple SVG; orange accent context in rows).
- [x] Add `app/components/gitlab-section.tsx` (server component): load `gitlab` credential; if missing, empty state with integrations link.
- [x] Resolve GitLab user via PAT; on API error, section-level destructive message without breaking other sections.
- [x] Read list state from URL search params; fetch MRs for active queue/filters/search/sort/page.
- [x] Insert GitLab section **below Kimai** in `app/page.tsx`; focus section unchanged.

---

## 6. GitLab list toolbar & rows

- [x] Add `app/components/gitlab-list-toolbar.tsx`: search, queue filter, project filter, state filter, sort + direction, MR count summary.
- [x] Add `app/components/gitlab-mr-list.tsx` + `app/actions/gitlab.ts`: **Load more** appends next 25 via server action; scrollable list with fixed max-height.
- [x] Toolbar state via URL search params (GET navigation); filter/sort changes reset to page 1.
- [x] Add `app/components/gitlab-mr-row.tsx`: GitLab badge, title, project path, author/review meta, draft/WIP, link to `webUrl`; responsive wrap at 375px.
- [x] Hide toolbar in connect/error states; show when listing (including zero results after filter).

---

## 7. Kimai — GitLab task source & source mappings

- [x] Extend `TimerTaskRef.source` with `"gitlab"`; add optional `gitlabProjectPath`; update `validateTimerTaskRef`, `timerTasksMatch`, and timer row helpers.
- [x] Extend `buildTimesheetDescription` for GitLab: `{projectPath}!{iid}: {title}`.
- [x] Adopt **source → Kimai** mappings per [ADR 0002](../adr/0002-link-task-sources-to-kimai.md): replace `KimaiProjectMapping` with `KimaiSourceMapping` (`source`, `sourceKey`, `kimaiProjectId`, `kimaiActivityId`); unique `[userId, source, sourceKey]`; migrate existing Jira rows (`source = jira`).
- [x] Refactor `lib/kimai-mappings.ts` to source-agnostic CRUD + `resolveKimaiTarget` for `jira` and `gitlab`.
- [x] Extend `/settings/customization` with **GitLab project path → Kimai** mapping section (parallel to Jira); lazy-load Kimai activities per project.
- [x] Extend `kimai-start-modal.tsx`: show **Remember for this GitLab project** when task `source === "gitlab"`.
- [x] Vitest: description builder, resolver for both sources, migration-safe mapping CRUD scoping.

---

## 8. Kimai timer on GitLab rows

- [x] Integrate `timer-control-button` into `gitlab-mr-row.tsx` with `TimerTaskRef` built from MR data.
- [x] Active-row styling when GitLab MR matches active timer (teal accent per style guide).
- [x] Open start modal when no GitLab project mapping exists (same UX as Jira).
- [x] Ensure `startTimerAction` accepts `source: "gitlab"` and optional `rememberMapping` for GitLab project path.

---

## 9. E2E GitLab mock fixture

- [x] Add `lib/gitlab/e2e-mock.ts` + request header constant `x-playwright-gitlab-mock`.
- [x] Mock: `/user`, paginated merge request lists for reviewer and author queues, distinct project paths for filters.
- [x] Wire mock in GitLab fetch path when header present and `NODE_ENV !== "production"` (mirror Jira mock).

---

## 10. Automated tests

- [x] Add `lib/gitlab/client.test.ts` and list-params/query tests.
- [x] Extend Kimai unit tests for GitLab source paths.
- [x] Add `tests/e2e/gitlab-mrs.spec.ts`: `extraHTTPHeaders` with GitLab mock; cover no-token, save PAT, dashboard list, search/filter/sort/load-more, Kimai play/stop on GitLab row, mapping modal, **Jira Kimai mapping regression after migration**, user isolation.
- [x] Verify `docker compose exec app npm test` and `npm run test:e2e` pass.

---

## 11. Developer experience

- [x] Update root [README.md](../../README.md): Phase 9 env vars, GitLab PAT + `read_api` scope, integrations flow, GitLab section behavior, Kimai mapping note for GitLab projects, pointer to this spec.

---

## 12. Smoke verification

- [ ] Walk through every check in [validation.md](validation.md) manually.
- [x] Run **phase-security-check** subagent; resolve Critical and Warning findings.
- [x] Fix any failures before marking Phase 9 complete.
