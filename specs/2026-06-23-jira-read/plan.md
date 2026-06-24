# Phase 4 — Jira read: Implementation Plan

Spec: [requirements.md](requirements.md) · Validation: [validation.md](validation.md)

Execute task groups in order. Each group should leave the repo in a runnable state before moving on.

**Progress:** Mark `- [x]` when a task is done. On resume, start at the first unchecked `- [ ]` item.

---

## 1. Environment & encryption

- [x] Add `JIRA_SITE_URL` and `ENCRYPTION_KEY` to `.env.example` with comments (site URL example; generate key via `openssl rand -base64 32`).
- [x] Pass `JIRA_SITE_URL` and `ENCRYPTION_KEY` into the `app` service in `docker-compose.yml`.
- [x] Add `lib/encryption.ts`: encrypt/decrypt helpers using `ENCRYPTION_KEY` (e.g. AES-256-GCM); never log plaintext tokens.

---

## 2. Prisma schema & migration

- [x] Add `IntegrationCredential` model: `id`, `userId` (FK → `User`, unique with `provider`), `provider` (string, e.g. `jira`), `encryptedToken` (text), timestamps; `onDelete: Cascade`.
- [x] Add `integrationCredentials` relation on `User`.
- [x] Create and apply migration; run `prisma generate` in Docker.

---

## 3. Credential data access

- [x] Add `lib/integration-credentials.ts`: `getCredential(userId, provider)`, `upsertCredential(userId, provider, plainToken)`, `deleteCredential` (optional); encrypt on write, decrypt on read.
- [x] All queries scoped by `userId`; return null when missing.

---

## 4. Jira API client

- [x] Add `lib/jira.ts` (server-only): `buildAssigneeOpenJql()` → base `assignee = currentUser() AND statusCategory != Done`.
- [x] Add JQL helpers: append optional filters (project, priority, status), search (key/summary), and `ORDER BY` (project, priority, status; asc/desc); sanitize user input for JQL safety.
- [x] `fetchAssignedOpenIssues({ siteUrl, email, apiToken, filters, search, sort, pageToken, maxResults })` — POST Jira search endpoint with composed JQL; request fields: `summary`, `status`, `priority`, `project`.
- [x] Map response to `JiraIssue` type: `{ key, summary, project, status, priority, url }` where `url` = `{JIRA_SITE_URL}/browse/{key}`; return pagination cursor (`nextPageToken`, `isLast`) with issues.
- [x] Add helper to derive filter dropdown options (distinct project, priority, status values) for the user's open assigned issues.
- [x] Handle HTTP errors with typed result or thrown error suitable for UI messaging (no token leakage in errors).

---

## 5. Settings server actions

- [x] Add `app/actions/integrations.ts`: `saveJiraTokenAction` — require session; validate non-empty token; upsert encrypted credential; `revalidatePath` for `/` and `/settings/integrations`.
- [x] Optional: `clearJiraTokenAction` for removing stored token (nice-to-have; include if trivial).

---

## 6. Settings UI & route protection

- [x] Add `/settings/integrations` page inside dashboard shell (or minimal settings layout with same nav).
- [x] Form: Jira API token input (`type="password"` or masked); submit via server action; show success/error inline.
- [x] When token exists: show "connected" indicator and masked hint (e.g. "Token saved"); allow replace.
- [x] Protect route: unauthenticated → `/login`.
- [x] Document that `JIRA_SITE_URL` must be set by ops (display read-only site hostname on page if env set, for user confirmation).

---

## 7. Profile dropdown in top nav

- [x] Refactor top nav user area: clickable trigger opens dropdown (client component) with **Integrations** link and **Sign out**.
- [x] Dropdown accessible (keyboard, `aria-expanded`, focus trap or sensible blur-to-close).
- [x] Touch-friendly targets (`min-h-11`); works at 375px without horizontal overflow.

---

## 8. Jira section on dashboard

- [x] Add `app/components/jira-section.tsx` (server component): load credential for current user; if missing, render empty state with link to `/settings/integrations`.
- [x] Read list state from URL search params (search query, filters, sort field/direction, page cursor).
- [x] If credential present: call `fetchAssignedOpenIssues` with login email + decrypted token + `JIRA_SITE_URL` + list params.
- [x] On API error: section-level destructive message; do not break Inbox.
- [x] On success: render toolbar + list or "no open issues" empty copy (respecting active filters/search).
- [x] Insert Jira section **below** Inbox in `app/page.tsx`; focus section unchanged above Inbox.

---

## 9. Jira list toolbar

- [x] Add `app/components/jira-list-toolbar.tsx` (server or client as needed): search input; filter dropdowns for project, priority, status; sort field + direction; ticket count summary.
- [x] Add `app/components/jira-issue-list.tsx` + `app/actions/jira.ts`: **Load more** appends next 25 issues via server action; scrollable list area with fixed max-height.
- [x] Toolbar submits via URL search params (GET navigation or `useRouter` push) so state is shareable and refresh-safe.
- [x] Responsive layout at 375px: controls stack/wrap without horizontal scroll; touch-friendly targets (`min-h-11`).
- [x] Hide toolbar when Jira section is in connect/error state; show when listing issues (including zero results after filter).
- [x] Add **Active sprints only** checkbox; persist via `jiraActiveSprints=1` URL param; compose JQL with `sprint in openSprints()`.

---

## 10. Jira issue row component

- [x] Add `app/components/jira-issue-row.tsx`: Jira badge (blue accent per style guide), key, summary, status, priority metadata (`text-sm text-muted-foreground`).
- [x] Key and/or summary link to issue URL in new tab.
- [x] Row styling consistent with todo rows (`border-b border-border`, hover `bg-muted/50`); responsive wrap on narrow viewports.

---

## 11. Automated tests

- [x] Add `lib/jira.test.ts`: JQL builder (base, filters, search, sort), response mapper (fixture JSON from Jira search API), query sanitization.
- [x] Add encryption or credential helper unit tests with fixed test key.
- [x] Extend E2E Jira fixture: enough issues for pagination; varied project, priority, status for filter/sort tests.
- [x] Add `tests/e2e/jira-read.spec.ts`: send `x-playwright-jira-mock: 1` via Playwright `extraHTTPHeaders`; cover no-token state, save token, dashboard list with fixture issues, search/filter/sort/load-more, user isolation.
- [x] Document E2E fixture header in test file or README snippet.
- [x] Verify `docker compose exec app npm test` and `npm run test:e2e` pass.

---

## 12. Developer experience

- [x] Update root [README.md](../../README.md): Phase 4 env vars, integrations settings flow, Jira section behavior, pointer to this spec.
- [x] Note manual validation steps for real Jira (optional) in README — automated tests use mocks.

---

## 13. Smoke verification

- [x] Walk through every check in [validation.md](validation.md) manually.
- [x] Run **phase-security-check** subagent; resolve Critical and Warning findings. *(2026-06-23: PASS WITH WARNINGS — no Critical; see hardening notes below.)*
- [x] Fix any failures before marking Phase 4 complete.

### Security hardening (non-blocking warnings)

Track before production deploy:

1. Refuse default/dev `ENCRYPTION_KEY` in production.
2. ~~Trim Jira error response logging in `lib/jira.ts`.~~ Done — `logJiraDebug` is a no-op when `NODE_ENV=production`.
3. Cap max length on Jira list URL params in `parseJiraListParams`.
