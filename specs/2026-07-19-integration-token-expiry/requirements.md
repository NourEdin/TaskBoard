# Phase 10.1 — Integration token expiry: Requirements

Roadmap phase: **10.1 — Integration token expiry** · Spec date: 2026-07-19

See also: [mission.md](../mission.md) · [tech-stack.md](../tech-stack.md) · [roadmap.md](../roadmap.md) · [style-guide.md](../style-guide.md) · [plan.md](plan.md) · [validation.md](validation.md)

---

## Summary

Phase 10.1 improves **expired or revoked integration token** UX for **Jira**, **GitLab**, and **Kimai**. When a saved token fails auth at runtime, the **Jira**, **GitLab**, and **Kimai dashboard sections** show a clear **auth error** with an inline link to **`/settings/integrations`** — never a misleading empty inbox (“no tickets”, “no MRs”, “no timesheet entries”).

**Jira Cloud quirk:** many Jira endpoints (including **`POST /rest/api/3/search/jql`**) allow anonymous access. Wrong, revoked, or email-mismatched credentials often return **HTTP 200 with an empty result set** instead of **401/403** — indistinguishable from a user with no assigned issues. Because `assignee = currentUser()` cannot resolve to a real assignee under an anonymous fallback session, a **nonempty** search result already proves the token is valid — so Jira auth failure is detected via **`GET /rest/api/3/myself`** (identity endpoint; rejects anonymous access) **only when a Jira search call returns zero issues**, not on every dashboard load or search/filter/sort/pagination request. Test connection always calls `/myself` (it is the explicit verification action). GitLab and Kimai continue to surface **401/403** directly on their existing identity/list endpoints.

On **`/settings/integrations`**, **Test connection** is available for **all three** providers when a token is saved. **Jira** and **Kimai** gain new test actions mirroring the existing **GitLab** pattern (identity check + lightweight read/list call). **Save token** continues to **encrypt and persist without calling the external API** (no validate-on-save).

Invalid tokens remain in the database; the app detects auth failure **at runtime only** and does not auto-delete or flag credentials.

This satisfies the roadmap done-when: **runtime auth failure shows auth error + link to Integrations (never empty “no tickets”); test connection on `/settings/integrations` for all three; no validate-on-save**.

---

## In scope

- **Shared auth-error classification** — Server-side helper(s) to treat HTTP **401/403** from Jira, GitLab, and Kimai outbound calls as **`auth`** failures (distinct from connectivity, misconfiguration, or generic API errors).
- **Standard auth error copy** — Per provider, section-level message pattern: **“Token expired or revoked. [Update it in Integrations](/settings/integrations).”** (destructive text, inline primary link). Generic non-auth errors keep existing copy (no integrations link required).
- **Jira identity fallback check** — In **`fetchAssignedOpenIssues`**, whenever a Jira search call returns **zero issues** (any page, any filter/search/sort combination, including `loadMoreJiraIssuesAction`'s page requests), call **`GET /rest/api/3/myself`** before treating the empty result as genuine. On **401/403** from `/myself`, return an auth error instead of an empty list. When search returns any issues, skip the identity call entirely — a nonempty result already proves the token authenticated. Extract a reusable **`getJiraUser`** (or equivalent) helper shared by this fallback path and **`verifyJiraToken`** (test connection always calls it unconditionally). Propagate **`status`** on Jira `{ ok: false }` results so sections can classify auth vs generic errors. **Do not** add this check to **`fetchFocusJiraIssues`** or **`fetchAssignedOpenProjects`** this phase (Focus and customization auth UX deferred).
- **Jira section** — On auth failure from the identity fallback check (or **401/403** from search if it occurs directly): show auth error + link; **never** show “No open issues assigned to you” or filter-empty copy when the failure was auth. Empty search results after a successful **`/myself`** remain valid empty-state UX (including legitimately empty filtered views).
- **GitLab section** — On 401/403 from GitLab user or MR fetch: show auth error + link; **never** show empty MR list copy when the failure was auth.
- **Kimai section** — On 401/403 from Kimai timesheet fetch: show auth error + link; **never** show “No recent timesheet entries” when the failure was auth.
- **Jira test connection** — When a Jira token is saved, `/settings/integrations` shows **Test connection**: `GET /rest/api/3/myself` (identity) plus a lightweight assigned-issue read (`POST /rest/api/3/search/jql` with base JQL and `maxResults: 1`, matching the existing Jira client). Success shows the resolved Jira display name; failure shows generic permission/connectivity error (no token in UI or logs).
- **Kimai test connection** — When a Kimai token is saved, `/settings/integrations` shows **Test connection**: `GET /api/users/me` (identity) plus `GET /api/timesheets?size=1` (list read). Success shows the resolved Kimai username; failure shows generic permission/connectivity error (no token in UI or logs).
- **GitLab test connection** — Keep existing **Test connection** behavior ([Phase 9](../2026-07-09-gitlab-mrs/requirements.md)); align auth-failure messages with the standard pattern where applicable.
- **No validate-on-save** — `saveJiraTokenAction`, `saveKimaiTokenAction`, and `saveGitLabTokenAction` persist encrypted tokens **without** outbound API calls on submit.
- **Runtime-only lifecycle** — Do **not** delete, invalidate, or annotate stored credentials when 401/403 is detected on dashboard load.
- **Automated tests** — Vitest for auth-error classification, Jira identity fallback check (empty search + `/myself` 401 → auth error; nonempty search skips `/myself` entirely), and test-connection helpers; Playwright E2E mocking auth failure per integration on dashboard sections and test-connection flows (Jira mocks **`/myself` 401**, not search 401).

---

## Out of scope

| Item | Deferred to |
|------|-------------|
| Focus / Top Priority auth errors | Later polish (user scoped this phase to inbox sections only; no `/myself` preflight in `fetchFocusJiraIssues`) |
| Jira waiting-columns / customization project list | Later polish (no preflight in `fetchAssignedOpenProjects`) |
| Kimai timer start/stop auth errors and active-timer banner | Later polish |
| Validate token on save | Explicitly excluded per roadmap |
| Auto-delete or “invalid” flag on stored credentials | User choice: runtime detection only |
| Google Calendar OAuth expiry (phase 11) | Phase 11 — Google Calendar |
| Per-user stale thresholds / full settings hub | Phase 12 — User settings |
| Proactive token expiry warnings before API failure | Not in roadmap |
| Email/Slack notifications on token expiry | [mission.md](../mission.md) non-goals |

---

## Decisions

| Decision | Choice | Rationale |
|----------|--------|-----------|
| Phase | **10.1 — Integration token expiry** | User-confirmed |
| Spec branch | **`phase-10-1-integration-token-expiry-spec`** | User-confirmed naming |
| Implementation branch | **`phase-10-1-integration-token-expiry`** | Standard split: specs on `-spec`, code on implementation branch |
| Spec directory | **`specs/2026-07-19-integration-token-expiry/`** | ISO date + short name |
| Runtime auth-error surfaces | **Jira, GitLab, and Kimai dashboard sections only** | User choice; Focus and Kimai timer deferred |
| Auth error copy | **Standard per-provider message + inline Integrations link** | User choice |
| Test connection (Jira/Kimai) | **Mirror GitLab — identity + lightweight list/read** | User choice |
| Jira runtime auth probe | **`GET /rest/api/3/myself` only when Jira search returns zero issues** (not before every search) | Nonempty search already proves auth succeeded (anonymous fallback can't match `currentUser()`); checking only on empty avoids an extra Jira call on every load/filter/sort/page while still catching the ambiguous **200 + empty** case ([JRACLOUD-82932](https://jira.atlassian.com/browse/JRACLOUD-82932)); Focus/customization paths unchanged |
| Jira `/myself` ADR | **Deferred — phase spec only** | Same pattern as Phase 9 GitLab verify; no cross-phase stack change |
| Save behavior | **No validate-on-save** (encrypt and persist only) | User choice; matches roadmap |
| Credential lifecycle on 401/403 | **Runtime detection only — keep token in DB** | User choice |
| Automated tests | **Vitest + Playwright E2E** | User choice; mission requires tests from Phase 2+ |

---

## Security considerations

Phase-specific security scope — controls introduced here, not the full OWASP Top 10:2025 baseline ([security-baseline.md](../security-baseline.md)).

- **Trust boundary** — Test-connection server actions and dashboard fetches use stored encrypted credentials server-side only; new actions follow existing integrations auth boundary (`getCurrentUser` required).
- **Sensitive data** — Test connection and auth-error paths must not echo API tokens, Basic auth headers, or upstream response bodies in UI or logs ([A09](../security-baseline.md), [A04](../security-baseline.md)).
- **Attack surface** — Two new test-connection server actions (Jira, Kimai); no new public routes. Outbound calls remain fixed-host from env (`JIRA_SITE_URL`, `GITLAB_BASE_URL`, `KIMAI_BASE_URL`).
- **Fail closed** — Auth errors surface as section-level alerts; other dashboard sections and manual todos remain unaffected ([A10](../security-baseline.md)).

---

## References

- [Roadmap Phase 10.1](../roadmap.md) — Done when: runtime auth failure → auth error + Integrations link; Jira `/myself` only on empty search; test connection for all three; no validate-on-save
- [Atlassian JRACLOUD-82932](https://jira.atlassian.com/browse/JRACLOUD-82932) — Wrong Jira credentials can return **200 + empty** on endpoints that allow anonymous access; nonempty results are proof of valid auth, so the `/myself` check only needs to run on empty results
- [Phase 9 — GitLab MRs](../2026-07-09-gitlab-mrs/requirements.md) — GitLab test connection precedent
- [Phase 4 — Jira read](../2026-06-23-jira-read/requirements.md) — Jira section and credential storage
- [Phase 6 — Kimai timer](../2026-06-25-kimai-timer/requirements.md) — Kimai credential and section patterns
- [Mission](../mission.md) — Security at trust boundaries; automated tests from Phase 2+
- [Tech stack](../tech-stack.md) — Encrypted `integration_credentials`; Docker-first test workflow
- [Style guide](../style-guide.md) — Destructive auth-error text; inline primary link pattern; min touch targets on Test connection buttons
