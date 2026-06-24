# Phase 4 — Jira read: Validation

Merge gate for Phase 4 implementation. All checks must pass before merging `phase-4-jira-read` (implementation branch — no `-spec` suffix) and starting Phase 5 spec work. Spec docs merge separately on `phase-4-jira-read-spec`.

Spec: [requirements.md](requirements.md) · Plan: [plan.md](plan.md)

See also: [mission.md](../mission.md) · [tech-stack.md](../tech-stack.md) · [roadmap.md](../roadmap.md) · [style-guide.md](../style-guide.md)

---

## Prerequisites

- Docker and Docker Compose installed
- Working tree on branch `**phase-4-jira-read**`
- Copy env and configure integration vars:

```bash
# .env file
# SESSION_SECRET — 32+ random bytes
# ENCRYPTION_KEY — 32+ random bytes (openssl rand -base64 32)
# JIRA_SITE_URL — e.g. https://your-org.atlassian.net (no trailing slash)
```

- Run migrations after schema changes:

```bash
docker compose exec app npm run db:migrate
```

- For checks involving real Jira (optional rows in table): a Jira Cloud account with API token and at least one open assigned issue. Automated `npm test` / `npm run test:e2e` use mocks and must pass without real Jira.

---

## Checklist


| #   | Check                      | How to verify                                                    | Pass criteria                                                                                                        |
| --- | -------------------------- | ---------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------- |
| 1   | Compose starts             | `docker compose up --build`                                      | `app` and `db` running; `db` **healthy**                                                                             |
| 2   | Env wired                  | Inspect `app` container env                                      | `JIRA_SITE_URL` and `ENCRYPTION_KEY` present                                                                         |
| 3   | Migrations applied         | `docker compose exec app npm run db:migrate`                     | `integration_credentials` table exists                                                                               |
| 4   | Settings route protected   | Logged out: open `/settings/integrations`                        | Redirects to `**/login`**                                                                                            |
| 5   | Profile dropdown           | Log in; open profile dropdown in top nav                         | **Integrations** link visible; navigates to `/settings/integrations`                                                 |
| 6   | Save Jira token            | On integrations page, submit API token                           | Success feedback; token **not** shown in plaintext on reload; row in DB has encrypted value (not equal to plaintext) |
| 7   | No token empty state       | New user, no token: open `/`                                     | Jira section shows connect/settings prompt; My Checklist/manual todos still work                                            |
| 8   | Jira list (real or mocked) | User with token + open assigned issues (or E2E mock)             | Jira section lists issues with key, summary, status, priority                                                        |
| 9   | Link to Jira               | Click issue key/summary link                                     | Opens `{JIRA_SITE_URL}/browse/{KEY}` in new tab                                                                      |
| 10  | List toolbar               | View Jira section with issues                                    | Search field; filters for project, priority, status; sort control; ticket counts; load-more when applicable                       |
| 11  | Search                     | Enter issue key or summary substring in search; submit/navigate  | List narrows to matching issues; clearing search restores full list                                                  |
| 12  | Filter                     | Select project, priority, or status filter                        | List shows only matching issues; "All" clears that filter                                                            |
| 13  | Sort                       | Change sort field (project / priority / status) and direction    | Row order updates per selection (visible on mock or real data)                                                       |
| 14  | Load more                  | Open assigned issues spanning more than 25 items (or E2E mock)   | **Load more** appends next batch; visible count increases; no page-number labels; button hides on last batch                |
| 15  | Separate sections          | View `/` with todos + Jira issues                                | **My Checklist** contains manual todos only; **Jira** section is separate below                                             |
| 16  | Top Priority unchanged            | View `/`                                                         | Top Priority section still placeholder empty card (Phase 3)                                                                 |
| 17  | Jira badge                 | Inspect Jira row                                                 | Blue-accent **Jira** source badge per style guide                                                                    |
| 18  | API error handling         | Temporarily set invalid token or bad `JIRA_SITE_URL`; reload `/` | Jira section shows error message; My Checklist unaffected                                                                   |
| 19  | Per-user isolation         | User A saves token; log in as User B                             | User B does not see User A's issues or token state                                                                   |
| 20  | Unit tests                 | `docker compose exec app npm test`                               | All tests pass (JQL, mapper, sanitization, encryption helpers)                                                         |
| 21  | E2E tests                  | `docker compose exec app npm run test:e2e`                       | Jira-read spec passes with server-side fixture (no real Jira HTTP; any `JIRA_SITE_URL` is fine)                    |
| 22  | Roadmap alignment          | Compare to [roadmap Phase 4](../roadmap.md)                      | User stores Jira token; assigned/open tickets fetched; paginated filterable searchable list displayed               |
| 23  | Compose still runnable     | `docker compose down && docker compose up`                       | Stack starts; saved token persists; dashboard loads                                                                  |


---

## Security checks

Phase-specific gate for **phase-security-check**; baseline in [security-baseline.md](../security-baseline.md).


| #   | Check                    | How to verify                                                     | Pass criteria                                                                                                         |
| --- | ------------------------ | ----------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------- |
| S1  | Token encryption at rest | DB: `SELECT encrypted_token FROM integration_credentials LIMIT 1` | Value is ciphertext — not plaintext API token                                                                         |
| S2  | Encryption key from env  | Grep source for `ENCRYPTION_KEY`                                  | Read from `process.env` only; documented in `.env.example`; no hardcoded key                                          |
| S3  | Token never client-side  | Save token; view page source / Network tab                        | Token not in HTML, props to client components, or API responses                                                       |
| S4  | Credential isolation     | User A saves token; inspect as User B                             | User B has no row or empty state; cannot read A's token                                                               |
| S5  | JQL injection            | Read Jira client — JQL construction                               | JQL from fixed template + server-derived user identity; search/filter/sort params sanitized; no raw unsanitized user string in JQL |
| S6  | External link safety     | Inspect Jira issue links in DOM                                   | `target="_blank"` with `rel="noopener noreferrer"`                                                                    |
| S7  | Outbound URL control     | Read outbound Jira HTTP client                                    | Base URL from `JIRA_SITE_URL` env only; no user-controlled host. E2E fixture header ignored in production. |


---

## Merge criteria

- All checks above pass (checks 8–14 may use E2E mocks; optional real-Jira spot-check recommended before merge).
- Spec docs present under `specs/2026-06-23-jira-read/`.
- Branch `**phase-4-jira-read`** ready for review; Phase 5 (Priority rules — Jira) spec can begin after merge.

---

## Notes

- Manual validation against **real Jira Cloud** is recommended once before merge even when E2E uses mocks.
- Check #6: verify encryption — `encrypted_token` column must not store plaintext API token.
- Phase 4 does not add focus priority rules, Kimai timer, or manual refresh — those are later phases.
- Phase 4 **does** include Jira-section load-more pagination, filter, sort, and search; global cross-source search remains [backlog](../backlog/2026-06-23-unified-search.md).
- Jira auth uses **login email + API token**; if RTG Jira email differs from Task Board email, users will see API errors until a separate email field is added (out of scope for Phase 4).

