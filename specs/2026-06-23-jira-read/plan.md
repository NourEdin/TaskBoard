# Phase 4 — Jira read: Implementation Plan

Spec: [requirements.md](requirements.md) · Validation: [validation.md](validation.md)

Execute task groups in order. Each group should leave the repo in a runnable state before moving on.

**Progress:** Mark `- [x]` when a task is done. On resume, start at the first unchecked `- [ ]` item.

---

## 1. Environment & encryption

- [ ] Add `JIRA_SITE_URL` and `ENCRYPTION_KEY` to `.env.example` with comments (site URL example; generate key via `openssl rand -base64 32`).
- [ ] Pass `JIRA_SITE_URL` and `ENCRYPTION_KEY` into the `app` service in `docker-compose.yml`.
- [ ] Add `lib/encryption.ts`: encrypt/decrypt helpers using `ENCRYPTION_KEY` (e.g. AES-256-GCM); never log plaintext tokens.

---

## 2. Prisma schema & migration

- [ ] Add `IntegrationCredential` model: `id`, `userId` (FK → `User`, unique with `provider`), `provider` (string, e.g. `jira`), `encryptedToken` (text), timestamps; `onDelete: Cascade`.
- [ ] Add `integrationCredentials` relation on `User`.
- [ ] Create and apply migration; run `prisma generate` in Docker.

---

## 3. Credential data access

- [ ] Add `lib/integration-credentials.ts`: `getCredential(userId, provider)`, `upsertCredential(userId, provider, plainToken)`, `deleteCredential` (optional); encrypt on write, decrypt on read.
- [ ] All queries scoped by `userId`; return null when missing.

---

## 4. Jira API client

- [ ] Add `lib/jira.ts` (server-only): `buildAssigneeOpenJql()` → base `assignee = currentUser() AND statusCategory != Done`.
- [ ] Add JQL helpers: append optional filters (project, priority, status), search (key/summary), and `ORDER BY` (project, priority, status; asc/desc); sanitize user input for JQL safety.
- [ ] `fetchAssignedOpenIssues({ siteUrl, email, apiToken, filters, search, sort, pageToken, maxResults })` — POST Jira search endpoint with composed JQL; request fields: `summary`, `status`, `priority`, `project`.
- [ ] Map response to `JiraIssue` type: `{ key, summary, project, status, priority, url }` where `url` = `{JIRA_SITE_URL}/browse/{key}`; return pagination cursor (`nextPageToken`, `isLast`) with issues.
- [ ] Add helper to derive filter dropdown options (distinct project, priority, status values) for the user's open assigned issues.
- [ ] Handle HTTP errors with typed result or thrown error suitable for UI messaging (no token leakage in errors).

---

## 5. Settings server actions

- [ ] Add `app/actions/integrations.ts`: `saveJiraTokenAction` — require session; validate non-empty token; upsert encrypted credential; `revalidatePath` for `/` and `/settings/integrations`.
- [ ] Optional: `clearJiraTokenAction` for removing stored token (nice-to-have; include if trivial).

---

## 6. Settings UI & route protection

- [ ] Add `/settings/integrations` page inside dashboard shell (or minimal settings layout with same nav).
- [ ] Form: Jira API token input (`type="password"` or masked); submit via server action; show success/error inline.
- [ ] When token exists: show "connected" indicator and masked hint (e.g. "Token saved"); allow replace.
- [ ] Protect route: unauthenticated → `/login`.
- [ ] Document that `JIRA_SITE_URL` must be set by ops (display read-only site hostname on page if env set, for user confirmation).

---

## 7. Profile dropdown in top nav

- [ ] Refactor top nav user area: clickable trigger opens dropdown (client component) with **Integrations** link and **Sign out**.
- [ ] Dropdown accessible (keyboard, `aria-expanded`, focus trap or sensible blur-to-close).
- [ ] Touch-friendly targets (`min-h-11`); works at 375px without horizontal overflow.

---

## 8. Jira section on dashboard

- [ ] Add `app/components/jira-section.tsx` (server component): load credential for current user; if missing, render empty state with link to `/settings/integrations`.
- [ ] Read list state from URL search params (search query, filters, sort field/direction, page cursor).
- [ ] If credential present: call `fetchAssignedOpenIssues` with login email + decrypted token + `JIRA_SITE_URL` + list params.
- [ ] On API error: section-level destructive message; do not break Inbox.
- [ ] On success: render toolbar + list or "no open issues" empty copy (respecting active filters/search).
- [ ] Insert Jira section **below** Inbox in `app/page.tsx`; focus section unchanged above Inbox.

---

## 9. Jira list toolbar

- [ ] Add `app/components/jira-list-toolbar.tsx` (server or client as needed): search input; filter dropdowns for project, priority, status; sort field + direction; pagination prev/next with page indicator.
- [ ] Toolbar submits via URL search params (GET navigation or `useRouter` push) so state is shareable and refresh-safe.
- [ ] Responsive layout at 375px: controls stack/wrap without horizontal scroll; touch-friendly targets (`min-h-11`).
- [ ] Hide toolbar when Jira section is in connect/error state; show when listing issues (including zero results after filter).

---

## 10. Jira issue row component

- [ ] Add `app/components/jira-issue-row.tsx`: Jira badge (blue accent per style guide), key, summary, project, status, priority metadata (`text-sm text-muted-foreground`).
- [ ] Key and/or summary link to issue URL in new tab.
- [ ] Row styling consistent with todo rows (`border-b border-border`, hover `bg-muted/50`); responsive wrap on narrow viewports.

---

## 11. Automated tests

- [ ] Add `lib/jira.test.ts`: JQL builder (base, filters, search, sort), response mapper (fixture JSON from Jira search API), query sanitization.
- [ ] Add encryption or credential helper unit tests with fixed test key.
- [ ] Extend E2E Jira fixture: enough issues for pagination; varied project, priority, status for filter/sort tests.
- [ ] Add `tests/e2e/jira-read.spec.ts`: send `x-playwright-jira-mock: 1` via Playwright `extraHTTPHeaders`; cover no-token state, save token, dashboard list with fixture issues, search/filter/sort/pagination, user isolation.
- [ ] Document E2E fixture header in test file or README snippet.
- [ ] Verify `docker compose exec app npm test` and `npm run test:e2e` pass.

---

## 12. Developer experience

- [ ] Update root [README.md](../../README.md): Phase 4 env vars, integrations settings flow, Jira section behavior, pointer to this spec.
- [ ] Note manual validation steps for real Jira (optional) in README — automated tests use mocks.

---

## 13. Smoke verification

- [ ] Walk through every check in [validation.md](validation.md) manually.
- [ ] Run **phase-security-check** subagent; resolve Critical and Warning findings.
- [ ] Fix any failures before marking Phase 4 complete.
