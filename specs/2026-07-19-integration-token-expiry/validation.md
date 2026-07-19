# Phase 10.1 — Integration token expiry: Validation

Merge gate for Phase 10.1 implementation. All checks must pass before merging `phase-10-1-integration-token-expiry` (implementation branch — no `-spec` suffix) and starting Phase 11 spec work. Spec docs merge separately on `phase-10-1-integration-token-expiry-spec`.

Spec: [requirements.md](requirements.md) · Plan: [plan.md](plan.md)

See also: [mission.md](../mission.md) · [tech-stack.md](../tech-stack.md) · [roadmap.md](../roadmap.md) · [style-guide.md](../style-guide.md)

---

## Prerequisites

- Docker and Docker Compose installed
- Working tree on branch **`phase-10-1-integration-token-expiry`**
- Env configured for integration base URLs and encryption:

```bash
# .env file
# ENCRYPTION_KEY — 32+ random bytes (openssl rand -base64 32)
# JIRA_SITE_URL, GITLAB_BASE_URL, KIMAI_BASE_URL — per prior phases
```

- Automated tests use existing E2E mock headers (`x-playwright-jira-mock`, `x-playwright-gitlab-mock`, `x-playwright-kimai-mock`) plus new auth-failure mock modes from plan group 7 — no live Jira/GitLab/Kimai required in CI.

---

## Checklist

| # | Check | How to verify | Pass criteria |
|---|--------|---------------|---------------|
| 1 | Compose starts | `docker compose up --build` | `app` and `db` running; `db` **healthy** |
| 2 | Settings route protected | Logged out: open `/settings/integrations` | Redirects to **`/login`** |
| 3 | No validate-on-save | Save Jira/Kimai/GitLab token (mock or real) | Success without outbound API call on submit; token encrypted in DB |
| 4 | Jira test connection UI | Log in → `/settings/integrations` with saved Jira token | **Test connection** button present |
| 5 | Jira test connection success | Mock or valid token → **Test connection** | Success shows Jira display name; token never echoed |
| 5b | Jira test connection auth failure | Mock **401/403 on `/myself`** on test connection | Generic permission/connectivity error; token never echoed |
| 6 | Kimai test connection UI | Saved Kimai token on integrations page | **Test connection** button present |
| 7 | Kimai test connection success | Mock or valid token → **Test connection** | Success shows Kimai username; token never echoed |
| 7b | Kimai test connection auth failure | Mock 401/403 on test connection | Generic permission/connectivity error; token never echoed |
| 8 | GitLab test connection regression | Saved GitLab token → **Test connection** | Still works as in Phase 9; token never echoed |
| 9 | Jira section auth error | E2E mock or manual: Jira search returns **empty** and **`GET /rest/api/3/myself` returns 401/403** with token saved | Section shows **Token expired or revoked** + link to **`/settings/integrations`**; **not** “No open issues assigned to you” |
| 9b | Jira nonempty search skips `/myself` | Unit test (plan §2): mock search returns **≥1 issue** with a valid token; assert `getJiraUser`/`/myself` is not invoked | Issues render normally; unit test asserts `/myself` is **not** called (mock `fetchFn` call count) |
| 10 | GitLab section auth error | E2E mock or manual: GitLab API returns 401/403 | **Token expired or revoked** + link to **`/settings/integrations`**; **not** empty MR list copy |
| 11 | Kimai section auth error | E2E mock or manual: Kimai API returns 401/403 | **Token expired or revoked** + link to **`/settings/integrations`**; **not** “No recent timesheet entries” |
| 12 | Non-auth errors unchanged | Mock 500/timeout for one provider | Generic section error (no false “expired token” copy unless 401/403) |
| 13 | Focus unchanged | Open `/` while Jira section shows auth error (empty search + `/myself` 401 mock); Focus uses its own fetch path | Focus section behavior **unchanged** from pre-10.1 — no new auth-error component; **`fetchFocusJiraIssues`** does **not** call `/myself` |
| 14 | Kimai timer unchanged | Play/stop on row with mock Kimai 401 | Timer UX **unchanged** from pre-10.1 (out of scope) |
| 15 | Credential retained | After dashboard 401, reload integrations page | Token still saved (not auto-deleted) |
| 16 | Unit tests | `docker compose exec app npm test` | All pass, including Jira empty-result **`/myself`** fallback check, auth-classification, and verify helpers |
| 17 | E2E tests | `docker compose exec app npm run test:e2e` | New/updated token-expiry specs pass with mock headers |

---

## Security checks

Phase-specific security merge gate. The **phase-security-check** subagent runs these plus [security-baseline.md](../security-baseline.md) (OWASP Top 10:2025 + B1–B8).

| # | Check | How to verify | Pass criteria |
|---|--------|---------------|---------------|
| S1 | Token encryption at rest | DB: `SELECT encrypted_token FROM integration_credentials LIMIT 3` | Ciphertext only — not plaintext tokens |
| S2 | Fixed outbound hosts | Grep `lib/jira`, `lib/gitlab`, `lib/kimai` for fetch URL construction | Base URLs from env only; no user-supplied host segments |
| S3 | Tokens server-only | Grep client components for API tokens / auth headers | Tokens never in `"use client"` files or client bundles |
| S4 | Test actions scoped | Call test-connection actions without session | Reject unauthenticated; no credential leak |
| S5 | Error hygiene | Trigger 401 on test connection and dashboard section | UI generic; logs omit tokens and upstream bodies |
| S6 | Credential IDOR | User B cannot test or read User A's stored tokens | Actions scoped by session `userId` only |

---

## Merge criteria

- All checks above pass.
- Spec docs present under `specs/2026-07-19-integration-token-expiry/`.
- `docker compose up` serves dashboard with improved auth-error UX.
- Branch **`phase-10-1-integration-token-expiry`** ready for review; Phase 11 spec can begin after merge.

---

## Notes

- Primary regression to avoid: treating auth failure as an **empty inbox** — always prefer auth error + Integrations link in the three dashboard sections.
- **Jira-specific:** do not rely on search/JQL HTTP status for auth — bad credentials often get **200 + empty**. The **`GET /rest/api/3/myself`** check runs only as a fallback when a Jira search returns zero issues (any load, filter, sort, search, or page) — not before every search — because a nonempty result already proves the token is valid. E2E Jira auth-failure mocks must pair an **empty search fixture** with **`/myself` 401**, not mock 401 on search itself.
- Manual validation with real expired/revoked Jira tokens is recommended once (confirm `/myself` → 401 while search → 200 empty, and confirm `/myself` is *not* called when the token is valid and issues exist); E2E mocks remain the CI gate.
- Focus, Kimai timer, and customization/waiting-columns auth UX remain follow-up work outside this phase.
