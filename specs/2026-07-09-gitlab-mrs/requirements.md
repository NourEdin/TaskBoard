# Phase 9 — GitLab MRs: Requirements

Roadmap phase: **9 — GitLab MRs** · Spec date: 2026-07-09

See also: [mission.md](../mission.md) · [tech-stack.md](../tech-stack.md) · [roadmap.md](../roadmap.md) · [style-guide.md](../style-guide.md) · [ADR 0002: Link task sources to Kimai](../adr/0002-link-task-sources-to-kimai.md) · [plan.md](plan.md) · [validation.md](validation.md)

---

## Summary

Phase 9 connects the dashboard to **GitLab** as a second external task source. Each user stores a **GitLab Personal Access Token (PAT)** on `/settings/integrations`; the GitLab instance base URL is a **deployment-wide env var** (`GITLAB_BASE_URL`) and may point at RTG self-managed GitLab or `gitlab.com`. The app resolves the signed-in engineer's GitLab identity via **`GET /api/v4/user`** using the stored PAT.

On dashboard load, the app fetches two MR queues and renders them in a dedicated **GitLab** section (below Kimai): **MRs that need your review** and **your open MRs awaiting review**. Rows are read-only with GitLab source badges, title, project path, author/review context, state/WIP, and links that open the MR in GitLab. The section mirrors the Jira list UX: **load-more pagination (25)**, **search**, **filters**, and **sort** — applied server-side via GitLab REST query parameters.

**Kimai timer controls** on GitLab MR rows reuse the Phase 6 timer stack: play/stop icon, active-row state, start-without-mapping modal, and **per-user GitLab project path → Kimai project/activity** mappings on `/settings/customization` (same remember pattern as Jira).

This satisfies the roadmap done-when: **per-user GitLab token; MRs pending your review + owned MRs awaiting review**. Focus/stale highlighting remains Phase 10.

---

## In scope

- **Env configuration** — `GITLAB_BASE_URL` (e.g. `https://gitlab.rtg.internal` or `https://gitlab.com`, no trailing slash) in `.env.example` with notes; pass through Docker Compose to `app`.
- **GitLab credential** — Extend `integration_credentials` with `provider = gitlab`; per-user **PAT** field on `/settings/integrations` (masked when set); `PRIVATE-TOKEN` auth on GitLab REST calls; encrypt at rest (reuse existing credential helpers).
- **PAT scopes** — Document required scope **`read_api`** (sufficient for `/user`, merge request lists, and MR metadata).
- **Test connection** — When a GitLab token is saved, `/settings/integrations` shows a **Test connection** button that calls GitLab with the stored PAT: `GET /api/v4/user` (identity) plus a lightweight `GET /api/v4/merge_requests?per_page=1` (list access). Success shows the resolved GitLab username; failure shows a generic permission or connectivity error (no token in UI or logs).
- **GitLab API client** — Server-only module: `getGitLabUser`, list merge requests for reviewer and author queues, map responses to typed in-app `GitLabMergeRequest` shape; fixed base URL from env only.
- **GitLab user identity** — Resolve current user from PAT via `/api/v4/user` (`id`, `username`); no separate GitLab username field in settings.
- **MR queues** — Two logical queues merged in one GitLab section list (with queue filter):
  - **Reviewer** — Opened MRs where the user is a reviewer and **still needs their review** (exclude MRs the user has already approved when API data allows). Fetch via `scope=reviews_for_me` (or `scope=all` + `reviewer_id`) — GitLab defaults to `created_by_me` without an explicit scope.
  - **Author** — Opened, **non-draft** MRs **authored by the user** (`author_id` + `state=opened`). Prefer `approved=no` when the GitLab instance supports it; otherwise include all opened non-draft authored MRs (approved-but-not-merged may appear).
- **MR query edges** — **Opened only**; **exclude drafts**; no merged/closed rows. When queue filter is **all**, fetch both queues, merge, dedupe by MR id, then apply search/filter/sort and paginate (25 per page).
- **GitLab list params** — URL search params with `gitlab` prefix (e.g. `gitlabSearch`, `gitlabProject`, `gitlabQueue`, `gitlabState`, `gitlabSort`, `gitlabOrder`); filter/sort changes reset to page 1.
- **GitLab list toolbar** — Search (MR title, MR reference `!iid` / `project!iid` / suffix fragments, bare iid, or any substring of the project path); filter dropdowns for **queue** (all / needs review / awaiting review), **project path**, and **state** (opened / WIP where applicable); sort by **updated**, **created**, **project**, or **title** with asc/desc; MR count summary (`{total} MRs · {visible} visible` when total available).
- **Load more** — Initial fetch **25** MRs server-side; **Load more** appends next page via server action; no page-number labels.
- **List scroll** — GitLab MR list card uses fixed max-height with vertical scroll (same shell as Jira/Kimai).
- **Filter option sources** — Project path dropdown values derived server-side from the user's fetched MR sets (distinct paths), not from the current page slice alone.
- **GitLab section on dashboard** — Below Kimai on `/`: section heading **GitLab** with GitLab icon; list card with toolbar + rows or empty/connect states.
- **GitLab MR row** — Read-only: GitLab badge (orange accent per style guide), title, project path (`namespace/project`), author display (reviewer queue) or review-status summary (author queue), draft/WIP indicator when applicable, link to MR in GitLab (`{GITLAB_BASE_URL}/{project_path}/-/merge_requests/{iid}`, new tab).
- **Empty / error states** — No token: muted copy + integrations link. Token set, zero MRs: empty list copy per active filters. GitLab API failure: section-level destructive message; other dashboard sections unaffected.
- **Kimai timer on GitLab rows** — Extend `TimerTaskRef` with `source: "gitlab"`; play/stop on each GitLab MR row; active-row styling when that MR matches the active timer; disabled with tooltip when no Kimai token.
- **Kimai description** — GitLab: `{projectPath}!{iid}: {title}` (or equivalent compact reference + title).
- **GitLab → Kimai mapping** — Per-user mapping by **GitLab project path** (`group/project` → Kimai project/activity) on `/settings/customization`; stored in **`KimaiSourceMapping`** (`source = gitlab`, `sourceKey = project path`) per [ADR 0002](../adr/0002-link-task-sources-to-kimai.md); migrate existing Jira mappings to the same table; start-without-mapping modal when missing; optional **Remember for this GitLab project** checkbox on modal confirm.
- **Per-user isolation** — Credentials, fetches, mappings, and timer actions scoped to session user only.
- **Fetch timing** — Server-side fetch on dashboard page load / filter navigation (no manual refresh button; deferred to incremental polish).
- **Automated tests** — Vitest for GitLab query builder, response mapper, and Kimai mapping/description helpers; Playwright E2E with server-side GitLab mock fixture (`x-playwright-gitlab-mock` header pattern mirroring Jira).

---

## Out of scope

| Item | Deferred to |
|------|-------------|
| Focus section GitLab rules, stale-review highlighting | Phase 10 — Priority rules (GitLab) |
| GitLab OAuth application / OAuth token storage | Later — PAT chosen for Phase 9 |
| GitLab base URL per user | Env var only (same pattern as Jira/Kimai) |
| GitLab write actions (approve MR, comment, merge) | Later |
| Kimai timer on Google Calendar rows | Phase 11+ |
| Manual refresh, loading skeletons | Incremental polish (skipped Phase 7) |
| Unified cross-source inbox (Jira + GitLab in one list) | User chose separate GitLab section |
| Global top-nav search across GitLab | [Backlog: unified search](../backlog/2026-06-23-unified-search.md) |
| Full settings hub (thresholds, all tokens) | Phase 12 — User settings |
| Response caching / TTL | On-demand fetch; cache deferred per tech-stack |
| Google Calendar, LLM todos | Phases 11, 14 |

---

## Decisions

| Decision | Choice | Rationale |
|----------|--------|-----------|
| Phase | **9 — GitLab MRs** | User-confirmed (`1A`) |
| Spec branch | **`phase-9-gitlab-mrs-spec`** | User-confirmed naming |
| Implementation branch | **`phase-9-gitlab-mrs`** | Standard split: specs on `-spec`, code on implementation branch |
| Spec directory | **`specs/2026-07-09-gitlab-mrs/`** | ISO date + short name |
| GitLab host URL | **`GITLAB_BASE_URL` env var** (deployment-wide) | User choice (`3A`); supports RTG self-managed or `gitlab.com` (`4C`) |
| GitLab credential | **Personal Access Token** on `/settings/integrations` | User choice (PAT); encrypted at rest via `integration_credentials` |
| PAT scopes | **`read_api`** | User choice; read-only MR lists + `/user` |
| GitLab user identity | **From PAT via `GET /api/v4/user`** | User choice (`12A`); no extra username field |
| MR sets | **Reviewer queue + author awaiting-review queue** | User-confirmed (`6`) |
| MR query edges | **Opened only; exclude drafts; reviewer = still needs your review; author = awaiting review** | User-confirmed (`mr_edges OK`) |
| Reviewer queue API | **`scope=reviews_for_me`** (fallback: `scope=all` + `reviewer_id`); post-filter exclude user-approved when `approved_by` present | GitLab list API defaults to `created_by_me` without scope — required for reviewer MRs |
| Author queue filter | **Opened + non-draft** via `author_id`; prefer **`approved=no`** when supported; else all opened non-draft authored | User-confirmed intent (`mr_edges OK`); API fallback documented |
| Reviewer approval fallback | **Show all `reviewer_id` matches** when per-user approval data missing | Avoid hiding actionable MRs on older GitLab versions |
| Combined queue pagination | **Fetch both queues → merge → dedupe → sort → page (25)** when queue filter is `all` | Single list UX with queue filter |
| Dashboard layout | **Separate GitLab section** (below Kimai) | User choice (`7A`); mirrors Jira section pattern |
| List UX | **Load more (25) + search + filters + sort** (Jira-like) | User choice (`8A`) |
| MR row fields | **Badge, title, project path, author/review context, state/WIP, link** | User-confirmed (`9`) |
| Kimai on GitLab rows | **In scope** — play/stop + active state | User choice (`10B` / `kimai_ux yes`) |
| Kimai mapping | **`KimaiSourceMapping`** — link GitLab project path → Kimai project/activity; modal + remember | User choice (`by_project_path`); [ADR 0002](../adr/0002-link-task-sources-to-kimai.md) |
| Focus / stale rules | **Out of scope** | User-confirmed (`11`); Phase 10 |
| Automated tests | **Vitest + Playwright with GitLab mock header** | User choice (`15A`) |
| Success criteria | **Roadmap done-when + compose + tests + phase-security-check** | User choice (`default`) |
| Security controls | **Encrypted token; auth-gated settings; per-user isolation; fixed base URL; no tokens in logs/client; safe MR title rendering** | User-confirmed (`14`) |

---

## Automated test coverage

### Unit (Vitest)

- GitLab list query builder: reviewer vs author queue params; **`scope=reviews_for_me`** / `scope=all`; opened-only; exclude drafts; pagination (`page`, `per_page=25`).
- GitLab list query builder: combined queue merge + dedupe when filter is `all`.
- GitLab list query builder: search (title, `!iid`, `project!iid`, suffix reference fragments, bare iid, project-path substrings), project path filter, queue filter, sort field/direction; param sanitization (no user-controlled base URL).
- MR mapper: GitLab merge request JSON → `GitLabMergeRequest` (iid, title, project path, author, state, draft/WIP, web URL).
- `buildTimesheetDescription` for `source: "gitlab"`.
- `resolveKimaiTarget` for GitLab project path hit/miss.
- Credential encrypt/decrypt round-trip for `provider = gitlab` (or reuse existing helper tests).

### E2E (Playwright)

- Unauthenticated `/settings/integrations` redirects to login.
- User with no GitLab token: dashboard GitLab section shows connect/settings prompt.
- User saves GitLab PAT on integrations page (mock or test DB only — no live GitLab).
- Dashboard with token + mocked GitLab API: GitLab section lists mocked MRs from both queues with title, project path, and links.
- Toolbar: search, queue filter, project filter, sort, counts, load-more when fixture has >25 MRs.
- Kimai play on GitLab row: starts timer (mock Kimai); stop clears active state; row shows active styling when running.
- GitLab mapping modal: start without mapping → pick Kimai project/activity → optional remember → subsequent start uses mapping.
- **Jira Kimai regression:** after `KimaiSourceMapping` migration, existing Jira mapping still resolves; play on Jira row starts timer without modal.
- User A's GitLab token not visible to User B (isolation).

Mock GitLab in E2E via `x-playwright-gitlab-mock: 1` on Playwright requests; `GitLabSection` returns fixture data when that header is present and `NODE_ENV !== "production"`. No HTTP mock server and no `GITLAB_BASE_URL` override for tests — MR links still use the configured base URL.

---

## Security considerations

- **Trust boundary** — GitLab PAT storage and outbound calls; integrations settings behind auth; Kimai timer actions on GitLab rows reuse existing server-action boundary.
- **Sensitive data** — Per-user GitLab PAT encrypted at rest (`integration_credentials`); `ENCRYPTION_KEY` and `GITLAB_BASE_URL` server-only.
- **Attack surface** — Token save form, GitLab HTTP client, list toolbar query params, MR title rendering; primary risks: plaintext token storage, IDOR on credentials, SSRF via user-controlled fetch hosts, injection via search/filter params, XSS in MR title display.

Controls introduced in this phase:

- Fixed `GITLAB_BASE_URL` from env — outbound requests never use user-supplied hosts.
- Server-side validation/sanitization of list params before GitLab API calls.
- PAT never returned to client after save; only masked "connected" state.
- Per-user credential and mapping queries scoped by session `userId`.
- Escape or safe rendering of MR titles in React (no `dangerouslySetInnerHTML`).

Validation: [validation.md § Security checks](validation.md#security-checks) · Baseline: [security-baseline.md](../security-baseline.md)

---

## References

- [Roadmap Phase 9](../roadmap.md) — Done when: per-user GitLab token; MRs pending your review + owned MRs awaiting review
- [Mission](../mission.md) — Unified inbox; GitLab MRs in focus rules (Phase 10); security at trust boundaries; automated tests from Phase 2+
- [Tech stack](../tech-stack.md) — GitLab REST, per-user encrypted credentials, Vitest + Playwright
- [Style guide](../style-guide.md) — GitLab source badge (orange accent), card/list rows, error/destructive states
- [Phase 4 spec](../2026-06-23-jira-read/requirements.md) — Integrations page, encrypted credentials, list toolbar pattern
- [Phase 6 spec](../2026-06-25-kimai-timer/requirements.md) — Timer controls, Kimai mappings, modal + remember pattern
- [ADR 0002](../adr/0002-link-task-sources-to-kimai.md) — Link task sources to Kimai
