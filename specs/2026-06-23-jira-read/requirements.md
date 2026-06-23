# Phase 4 — Jira read: Requirements

Roadmap phase: **4 — Jira read** · Spec date: 2026-06-23

See also: [mission.md](../mission.md) · [tech-stack.md](../tech-stack.md) · [roadmap.md](../roadmap.md) · [style-guide.md](../style-guide.md) · [plan.md](plan.md) · [validation.md](validation.md)

---

## Summary

Phase 4 connects the dashboard to **Jira Cloud** so engineers see their assigned open issues without leaving Task Board. Each user stores a **Jira API token** on a minimal integrations settings page (reachable from a **profile dropdown** in the top nav). The Jira site URL is a **deployment-wide env var** (`JIRA_SITE_URL`); the user's Jira account email is assumed to match their Task Board login email for Basic auth (`email:api_token`).

On dashboard load, the app fetches issues with JQL `assignee = currentUser() AND statusCategory != Done`, renders them in a dedicated **Jira** section below the existing **Inbox** (manual todos unchanged). Rows are read-only: show key, summary, status, and priority, with a link that opens the issue in Jira. The focus section stays a placeholder until Phase 5.

This satisfies the roadmap done-when: **user stores Jira token; fetch assigned/open tickets; display in list**.

---

## In scope

- **`integration_credentials` table** — Prisma model for per-user encrypted tokens; `provider` discriminator (e.g. `jira`); one row per user per provider.
- **Token encryption at rest** — Encrypt API token before persist; decrypt only server-side when calling Jira ([tech-stack.md](../tech-stack.md#security)).
- **Env configuration** — `JIRA_SITE_URL` (e.g. `https://your-org.atlassian.net`) and `ENCRYPTION_KEY` in `.env.example` with generation notes; pass through Docker Compose to `app`.
- **Jira API client** — Server-only module: build JQL, call Jira Cloud REST API (`/rest/api/3/search`), map issues to a typed in-app shape (key, summary, status name, priority name, browse URL).
- **JQL filter** — `assignee = currentUser() AND statusCategory != Done` (open assigned work).
- **Settings UI** — `/settings/integrations`: form to save/update Jira API token (masked display when set); validation errors inline; no site URL field (env-only).
- **Profile dropdown** — Top nav: user label opens dropdown with link to **Integrations** (`/settings/integrations`); sign-out remains accessible.
- **Jira section on dashboard** — Below Inbox on `/`: section heading "Jira"; list of issue rows or empty/connect states.
- **Jira issue row** — Read-only: Jira source badge (blue accent per style guide), issue key, summary, status, priority; title/key links to issue in Jira (`target="_blank"`, `rel="noopener noreferrer"`).
- **Empty / error states** — No token: muted copy + link to integrations settings. Token set but zero issues: empty list copy. Jira API failure: section-level error message (destructive text); manual todos and Inbox unaffected.
- **Per-user isolation** — Credentials and fetches scoped to session user only.
- **Fetch timing** — Server-side fetch on dashboard page load only (no manual refresh button; deferred to Phase 7).
- **Automated tests** — Vitest for JQL builder and response mapping; Playwright E2E with **mocked** Jira HTTP responses (no real Jira required in CI).

---

## Out of scope

| Item | Deferred to |
|------|-------------|
| Focus section priority rules, highlighted Jira rows | Phase 5 — Priority rules (Jira) |
| Mixed unified list (manual + Jira in one Inbox) | User chose separate Jira section |
| Jira site URL per user | Env var only in Phase 4 |
| Separate Jira account email field | Assumed same as login email |
| Jira write actions (transition, comment, assign) | Later |
| Kimai timer on Jira rows | Phase 6 — Kimai timer |
| Manual refresh, loading skeletons, unified sorting across sources | Phase 7 — MVP polish |
| Full settings hub (thresholds, all integrations) | Phase 11 — User settings |
| Jira Server / Data Center | Jira Cloud only |
| Response caching / TTL | On-demand fetch; cache deferred per tech-stack |
| GitLab, Calendar, Kimai sources | Phases 6, 8, 10 |

---

## Decisions

| Decision | Choice | Rationale |
|----------|--------|-----------|
| Phase | **4 — Jira read** | User-confirmed; next un-specced roadmap phase after Phase 3 |
| Spec branch | **`phase-4-jira-read-spec`** | User-confirmed naming |
| Implementation branch | **`phase-4-jira-read`** | Standard split: specs on `-spec`, code on implementation branch |
| Spec directory | **`specs/2026-06-23-jira-read/`** | ISO date + short name |
| Jira deployment | **Jira Cloud** (`*.atlassian.net`) | User choice; aligns with [tech-stack.md](../tech-stack.md) |
| Jira site URL | **`JIRA_SITE_URL` env var** (deployment-wide) | User choice; not collected in UI |
| Jira API token | **Per-user field on `/settings/integrations`** | User choice; single token field only |
| Settings access | **Profile dropdown in top nav** → Integrations link | User choice |
| Jira account email | **Same as Task Board login email** | User choice; used for Basic auth with API token |
| JQL | **`assignee = currentUser() AND statusCategory != Done`** | User choice; roadmap "assigned/open tickets" |
| Dashboard layout | **Separate "Jira" section below Inbox** | User choice; manual todos stay in Inbox only |
| Jira row UX | **Read-only** — key, summary, status, priority + link to Jira | User choice |
| Refresh | **Page load / server render only** | User choice; refresh button in Phase 7 |
| Automated tests | **Vitest (client/helpers) + Playwright E2E with mocked Jira API** | User choice; [tech-stack.md](../tech-stack.md#testing) |
| Focus section | **Unchanged placeholder** from Phase 3 | Phase 5 adds priority logic |
| Encryption | **Required at rest** per tech-stack; `ENCRYPTION_KEY` env var | [tech-stack.md](../tech-stack.md#security); algorithm left to implementation (e.g. AES-256-GCM) |

---

## Automated test coverage

### Unit (Vitest)

- JQL builder returns expected string for assignee-open filter.
- Issue mapper: Jira search JSON → in-app issue type (key, summary, status, priority, url).
- Credential encrypt/decrypt round-trip (or token persistence helper) with test key.

### E2E (Playwright)

- Unauthenticated `/settings/integrations` redirects to login.
- User with no token: dashboard Jira section shows connect/settings prompt.
- User saves token on integrations page (mock or test DB only — no live Jira).
- Dashboard with token + mocked Jira search: Jira section lists mocked issues with key, status, priority; link `href` points at `JIRA_SITE_URL`/browse/{key}.
- User A's token not visible to User B (isolation).

Mock Jira via `page.route()` or MSW-style intercept in Playwright — document pattern in plan.

---

## Security considerations

- **Trust boundary** — Jira API token storage and outbound calls; settings page behind auth.
- **Sensitive data** — Per-user API token encrypted at rest (`integration_credentials`); `ENCRYPTION_KEY` server-only.
- **Attack surface** — Token save form, Jira HTTP client, issue title rendering; primary risks: plaintext token storage, IDOR on credentials, SSRF via URL manipulation, XSS in Jira summary display.

Validation: [validation.md § Security checks](validation.md#security-checks) · Baseline: [security-baseline.md](../security-baseline.md)

---

## References
- [Mission](../mission.md) — Unified inbox; security at trust boundaries; automated tests from Phase 2+
- [Tech stack](../tech-stack.md) — Jira Cloud REST, per-user encrypted credentials, Vitest + Playwright
- [Style guide](../style-guide.md) — Jira source badge (blue accent), card/list rows, error/destructive states
- [Phase 3 spec](../2026-06-23-dashboard-shell/requirements.md) — Dashboard shell, focus placeholder, Inbox section baseline
