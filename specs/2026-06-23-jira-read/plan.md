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

- [ ] Add `lib/jira.ts` (server-only): `buildAssigneeOpenJql()` → `assignee = currentUser() AND statusCategory != Done`.
- [ ] `fetchAssignedOpenIssues({ siteUrl, email, apiToken })` — POST `/rest/api/3/search` with JQL; request fields: `summary`, `status`, `priority`.
- [ ] Map response to `JiraIssue` type: `{ key, summary, status, priority, url }` where `url` = `{JIRA_SITE_URL}/browse/{key}`.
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
- [ ] If credential present: call `fetchAssignedOpenIssues` with login email + decrypted token + `JIRA_SITE_URL`.
- [ ] On API error: section-level destructive message; do not break Inbox.
- [ ] On success: render list or "no open issues" empty copy.
- [ ] Insert Jira section **below** Inbox in `app/page.tsx`; focus section unchanged above Inbox.

---

## 9. Jira issue row component

- [ ] Add `app/components/jira-issue-row.tsx`: Jira badge (blue accent per style guide), key, summary, status, priority metadata (`text-sm text-muted-foreground`).
- [ ] Key and/or summary link to issue URL in new tab.
- [ ] Row styling consistent with todo rows (`border-b border-border`, hover `bg-muted/50`); responsive wrap on narrow viewports.

---

## 10. Automated tests

- [ ] Add `lib/jira.test.ts`: JQL builder, response mapper (fixture JSON from Jira search API).
- [ ] Add encryption or credential helper unit tests with fixed test key.
- [ ] Add `tests/e2e/jira-read.spec.ts`: mock Jira search endpoint via Playwright `route`; cover no-token state, save token, dashboard list with mocked issues, user isolation.
- [ ] Document mock setup in test file or README snippet.
- [ ] Verify `docker compose exec app npm test` and `npm run test:e2e` pass.

---

## 11. Developer experience

- [ ] Update root [README.md](../../README.md): Phase 4 env vars, integrations settings flow, Jira section behavior, pointer to this spec.
- [ ] Note manual validation steps for real Jira (optional) in README — automated tests use mocks.

---

## 12. Smoke verification

- [ ] Walk through every check in [validation.md](validation.md) manually.
- [ ] Run **phase-security-check** subagent; resolve Critical and Warning findings.
- [ ] Fix any failures before marking Phase 4 complete.
