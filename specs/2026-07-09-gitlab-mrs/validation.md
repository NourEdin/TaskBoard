# Phase 9 — GitLab MRs: Validation

Merge gate for Phase 9 implementation. All checks must pass before merging `phase-9-gitlab-mrs` (implementation branch — no `-spec` suffix) and starting Phase 10 spec work. Spec docs merge separately on `phase-9-gitlab-mrs-spec`.

Spec: [requirements.md](requirements.md) · Plan: [plan.md](plan.md)

See also: [mission.md](../mission.md) · [tech-stack.md](../tech-stack.md) · [roadmap.md](../roadmap.md) · [style-guide.md](../style-guide.md) · [ADR 0002: Link task sources to Kimai](../adr/0002-link-task-sources-to-kimai.md)

---

## Prerequisites

- Docker and Docker Compose installed
- Working tree on branch **`phase-9-gitlab-mrs`**
- Copy env and configure integration vars:

```bash
# .env file
# AUTH_SECRET / SESSION — per existing auth setup
# ENCRYPTION_KEY — 32+ random bytes (openssl rand -base64 32)
# GITLAB_BASE_URL — e.g. https://gitlab.example.com (no trailing slash)
# JIRA_SITE_URL, KIMAI_BASE_URL — unchanged from prior phases
```

- Run migrations after schema changes:

```bash
docker compose exec app npm run db:migrate
```

- For optional manual checks with a real GitLab instance: PAT with **`read_api`** scope and at least one open MR in each queue (reviewer + authored awaiting review). Automated `npm test` / `npm run test:e2e` use mocks and must pass without live GitLab.

---

## Checklist

| # | Check | How to verify | Pass criteria |
|---|--------|---------------|---------------|
| 1 | Compose starts | `docker compose up --build` | `app` and `db` running; `db` **healthy** |
| 2 | Env wired | Inspect `app` container env | `GITLAB_BASE_URL` and `ENCRYPTION_KEY` present |
| 3 | Migrations applied | `docker compose exec app npm run db:migrate` | `integration_credentials` supports `gitlab`; `kimai_source_mappings` exists; Jira rows migrated from legacy table |
| 4 | Settings route protected | Logged out: open `/settings/integrations` | Redirects to **`/login`** |
| 5 | GitLab token form | Log in → `/settings/integrations` | GitLab PAT field present; documents **`read_api`** scope; save shows success |
| 6 | Save GitLab PAT | Submit PAT on integrations page | Token **not** shown in plaintext on reload; DB row encrypted (not equal to plaintext) |
| 6b | Test GitLab connection | Saved PAT → **Test connection** on `/settings/integrations` | Success shows GitLab username; invalid/missing **`read_api`** shows permission error; token never echoed |
| 7 | No token empty state | New user, no GitLab token: open `/` | GitLab section shows connect/settings prompt; Jira/Kimai/manual sections still work |
| 8 | GitLab MR list (mock or real) | User with token + fixture or real MRs | GitLab section lists MRs with title, project path, author/review meta, state/WIP |
| 9 | Both queues | Fixture or real data with reviewer + author MRs | Queue filter shows reviewer MRs (including MRs user did not author) and authored awaiting-review MRs correctly |
| 10 | Link to GitLab | Click MR title/link | Opens MR in GitLab (`{GITLAB_BASE_URL}/…/merge_requests/{iid}`) in new tab |
| 11 | List toolbar | View GitLab section with MRs | Search; queue/project/state filters; sort; MR counts; load-more when >25 |
| 12 | Search | Query by title, MR reference (`!iid`, `project!iid`, suffix fragments, bare iid), or project-path substring (e.g. `backend` matches `group/techie-backend`) | List narrows; clearing restores full list |
| 13 | Load more | Fixture with >25 MRs | **Load more** appends next batch; button hides on last page |
| 14 | Drafts excluded | Fixture includes draft MR | Draft rows **not** shown in default lists |
| 15 | Kimai on GitLab row | Kimai token set; play on GitLab MR row | Timer starts (mock or real Kimai); row shows stop/active state |
| 16 | GitLab Kimai mapping | Start without mapping → modal → remember | Next start on same project path uses saved mapping without modal |
| 17 | Jira Kimai mapping regression | After migration: existing Jira mapping on `/settings/customization`; play on Jira row | Jira project → Kimai mapping still resolves; timer start works (mock or real Kimai) |
| 18 | Customization mappings | `/settings/customization` | GitLab project path → Kimai project/activity table editable |
| 19 | Focus unchanged | Open `/` | Top Priority section unchanged; no GitLab stale/focus rules |
| 20 | Unit tests | `docker compose exec app npm test` | All pass, including GitLab + Kimai GitLab helpers |
| 21 | E2E tests | `docker compose exec app npm run test:e2e` | GitLab spec passes with mock header |
| 22 | User isolation | User A saves GitLab PAT; log in as User B | B cannot see A's token or MR data scoped to A |

---

## Security checks

Phase-specific security merge gate. The **phase-security-check** subagent runs these plus [security-baseline.md](../security-baseline.md) (OWASP Top 10:2025 + B1–B8).

| # | Check | How to verify | Pass criteria |
|---|--------|---------------|---------------|
| S1 | Token encryption at rest | DB: `SELECT encrypted_token FROM integration_credentials WHERE provider = 'gitlab' LIMIT 1` | Value is ciphertext — not plaintext PAT |
| S2 | Fixed outbound host | Grep `lib/gitlab` for fetch URL construction | Base URL from `GITLAB_BASE_URL` env only; no user-supplied host segments |
| S3 | PAT server-only | Grep client components for GitLab token / `PRIVATE-TOKEN` | Token never in client bundles or `"use client"` files |
| S4 | Credential IDOR | User B cannot read/update User A's `gitlab` credential via actions | Upsert/get scoped by session `userId` only |
| S5 | List param injection | Pass malformed `gitlabSearch` / filter values in URL | Server rejects or sanitizes; no unhandled errors; GitLab API not called with attacker-controlled host |
| S6 | MR title XSS | Fixture MR with HTML/script in title | Rendered as plain text in DOM; no script execution |
| S7 | Error hygiene | Trigger invalid PAT or GitLab 401/403 | UI shows generic section error; logs omit PAT; no stack trace in browser |
| S8 | Kimai action scope | Start timer on GitLab MR as User A; User B session | B cannot start/stop A's timer or read A's GitLab mappings |

---

## Merge criteria

- All checks above pass.
- Spec docs present under `specs/2026-07-09-gitlab-mrs/`.
- `docker compose up` serves dashboard with GitLab section runnable.
- Branch **`phase-9-gitlab-mrs`** ready for review; Phase 10 (GitLab priority rules) spec can begin after merge.

---

## Notes

- Automated tests use `x-playwright-gitlab-mock: 1` — no live GitLab required in CI.
- Manual validation with real GitLab is optional but recommended before team rollout.
- Phase 9 does not add focus/stale highlighting — confirm Top Priority section behavior unchanged.
- Re-check MR queue semantics against your GitLab version if approval API fields differ (reviewer-approved exclusion). Reviewer fetch must use `scope=reviews_for_me` (or `scope=all` + `reviewer_id`) — default `created_by_me` omits MRs where you are reviewer but not author.
