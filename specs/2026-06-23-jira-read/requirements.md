# Phase 4 — Jira read: Requirements

Roadmap phase: **4 — Jira read** · Spec date: 2026-06-23

See also: [mission.md](../mission.md) · [tech-stack.md](../tech-stack.md) · [roadmap.md](../roadmap.md) · [style-guide.md](../style-guide.md) · [plan.md](plan.md) · [validation.md](validation.md)

---

## Summary

Phase 4 connects the dashboard to **Jira Cloud** so engineers see their assigned open issues without leaving Task Board. Each user stores a **Jira API token** on a minimal integrations settings page (reachable from a **profile dropdown** in the top nav). The Jira site URL is a **deployment-wide env var** (`JIRA_SITE_URL`); the user's Jira account email is assumed to match their Task Board login email for Basic auth (`email:api_token`).

On dashboard load, the app fetches issues with JQL `assignee = currentUser() AND statusCategory != Done`, renders them in a dedicated **Jira** section below **My Checklist** (manual todos unchanged). Rows are read-only: show key, summary, status, and priority, with a link that opens the issue in Jira. Project is available via the list toolbar filter, not on each row.

The Jira section includes **list controls**: load-more pagination, filters and sort order (project, priority, status/column), and a search field (issue key or summary/title). Controls apply **server-side** via JQL and the Jira search API so large backlogs stay usable. The Top Priority section stays a placeholder until Phase 5.

This satisfies the roadmap done-when: **user stores Jira token; fetch assigned/open tickets; display in a paginated, filterable, searchable list**.

---

## In scope

- **`integration_credentials` table** — Prisma model for per-user encrypted tokens; `provider` discriminator (e.g. `jira`); one row per user per provider.
- **Token encryption at rest** — Encrypt API token before persist; decrypt only server-side when calling Jira ([tech-stack.md](../tech-stack.md#security)).
- **Env configuration** — `JIRA_SITE_URL` (e.g. `https://your-org.atlassian.net`) and `ENCRYPTION_KEY` in `.env.example` with generation notes; pass through Docker Compose to `app`.
- **Jira API client** — Server-only module: build JQL, call Jira Cloud REST API (`/rest/api/3/search` or `/rest/api/3/search/jql`), map issues to a typed in-app shape (key, summary, project key/name, status name, priority name, browse URL).
- **JQL filter** — Base: `assignee = currentUser() AND statusCategory != Done` (open assigned work); extend with optional user filters, search, and `ORDER BY` for sort.
- **Jira list toolbar** — Above the issue list: search input (key or summary); filter dropdowns for **project**, **priority**, and **status** (column); sort control for **project**, **priority**, or **status** with ascending/descending direction; ticket count summary (`{total} tickets · {visible} visible`).
- **Load more** — Initial fetch returns **25** issues server-side; **Load more** button below a scrollable list appends the next 25 via server action. Filter/search/sort changes reset to the first batch. No page-number labels.
- **List scroll** — Jira issue list card uses a fixed max-height with vertical scroll; the card does not grow unbounded as items load.
- **Search** — Text query matches issue **key** (exact or prefix) or **summary** (contains); applied server-side in JQL; sanitized to prevent JQL injection.
- **Filter & sort** — Optional project, priority, and status constraints appended to JQL; sort field maps to Jira `ORDER BY` (project, priority, status); "All" / default clears that dimension.
- **Filter option sources** — Dropdown values for project, priority, and status populated server-side from the user's open assigned issues (metadata or distinct-value query), not from the current page slice alone.
- **Settings UI** — `/settings/integrations`: form to save/update Jira API token (masked display when set); validation errors inline; no site URL field (env-only).
- **Profile dropdown** — Top nav: user label opens dropdown with link to **Integrations** (`/settings/integrations`); sign-out remains accessible.
- **Jira section on dashboard** — Below My Checklist on `/`: section heading "Jira" with Jira icon; list of issue rows or empty/connect states.
- **Jira issue row** — Read-only: Jira source badge (blue accent per style guide), issue key, summary, status, priority; title/key links to issue in Jira (`target="_blank"`, `rel="noopener noreferrer"`). Project is not shown on the row (filter/sort via toolbar).
- **Empty / error states** — No token: muted copy + link to integrations settings. Token set but zero issues: empty list copy. Jira API failure: section-level error message (destructive text); manual todos and My Checklist unaffected.
- **Per-user isolation** — Credentials and fetches scoped to session user only.
- **Fetch timing** — Server-side fetch on dashboard page load only (no manual refresh button; deferred to Phase 7).
- **Automated tests** — Vitest for JQL builder and response mapping; Playwright E2E with a **server-side fixture** (test-only request header; no real Jira required in CI).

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
| Manual refresh, loading skeletons | Phase 7 — MVP polish |
| Unified sorting across sources (manual + Jira + Kimai in one combined view) | Phase 7 — MVP polish |
| Global top-nav search across all integrations | [Backlog: unified search](../backlog/2026-06-23-unified-search.md) |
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
| Dashboard layout | **Separate "Jira" section below My Checklist** | User choice; manual todos stay in My Checklist only |
| Jira row UX | **Read-only** — key, summary, status, priority + link to Jira | Project filter/sort in toolbar; not duplicated on each row |
| List controls | **Load more + filter/sort + search in Jira section** | User choice; server-side JQL; URL params for filter state |
| Page size | **25 issues per batch** | Balances API payload and scannability |
| Search scope | **Issue key or summary only** (not description/comments) | Matches "name/title or key"; keeps JQL simple |
| Filter dimensions | **Project, priority, status (column)** | User choice; each optional with "All" |
| Sort dimensions | **Project, priority, status** — asc or desc | User choice; one active sort at a time |
| Filter dropdown values | **Distinct values among user's open assigned issues** | Avoids empty filters from page-only data |
| List state persistence | **URL search params** for filters/search/sort on `/` | Refresh-safe filter view; accumulated load-more batches are client-only |
| Refresh | **Page load / filter navigation** re-fetches first batch; load more appends via server action | Explicit refresh button deferred to Phase 7 |
| Automated tests | **Vitest (client/helpers) + Playwright E2E with mocked Jira API** | User choice; [tech-stack.md](../tech-stack.md#testing) |
| Focus section | **Unchanged placeholder** from Phase 3 | Phase 5 adds priority logic |
| Encryption | **Required at rest** per tech-stack; `ENCRYPTION_KEY` env var | [tech-stack.md](../tech-stack.md#security); algorithm left to implementation (e.g. AES-256-GCM) |

---

## Automated test coverage

### Unit (Vitest)

- JQL builder: base assignee-open filter; optional project, priority, status, search clauses; `ORDER BY` for each sort field and direction.
- JQL builder: search/query sanitization rejects or escapes characters that would break JQL.
- Issue mapper: Jira search JSON → in-app issue type (key, summary, project, status, priority, url).
- Credential encrypt/decrypt round-trip (or token persistence helper) with test key.

### E2E (Playwright)

- Unauthenticated `/settings/integrations` redirects to login.
- User with no token: dashboard Jira section shows connect/settings prompt.
- User saves token on integrations page (mock or test DB only — no live Jira).
- Dashboard with token + mocked Jira search: Jira section lists mocked issues with key, summary, status, priority; link `href` points at `JIRA_SITE_URL`/browse/{key}.
- Jira toolbar visible when list has issues: search field, filter controls, sort control, ticket counts, load-more when more issues exist.
- Search narrows mocked list (e.g. query by key prefix or summary substring).
- Filter by status or priority reduces mocked list to matching rows.
- Sort changes row order (mock fixture with distinguishable values).
- Load more: fixture with more than 25 issues shows **Load more**; clicking appends next batch and updates visible count; button hides on last batch.
- User A's token not visible to User B (isolation).

Mock Jira in E2E via `x-playwright-jira-mock: 1` on Playwright requests; `JiraSection` returns fixture data when that header is present and `NODE_ENV !== "production"`. No HTTP mock server and no `JIRA_SITE_URL` override for tests — browse links still use the configured site URL.

---

## Security considerations

- **Trust boundary** — Jira API token storage and outbound calls; settings page behind auth.
- **Sensitive data** — Per-user API token encrypted at rest (`integration_credentials`); `ENCRYPTION_KEY` server-only.
- **Attack surface** — Token save form, Jira HTTP client, list toolbar query params, issue title rendering; primary risks: plaintext token storage, IDOR on credentials, SSRF via URL manipulation, JQL injection via search/filter params, XSS in Jira summary display.

Validation: [validation.md § Security checks](validation.md#security-checks) · Baseline: [security-baseline.md](../security-baseline.md)

---

## References
- [Mission](../mission.md) — Unified inbox; security at trust boundaries; automated tests from Phase 2+
- [Tech stack](../tech-stack.md) — Jira Cloud REST, per-user encrypted credentials, Vitest + Playwright
- [Style guide](../style-guide.md) — Jira source badge (blue accent), card/list rows, error/destructive states
- [Phase 3 spec](../2026-06-23-dashboard-shell/requirements.md) — Dashboard shell, focus placeholder, Inbox section baseline
