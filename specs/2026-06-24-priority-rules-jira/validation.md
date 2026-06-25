# Phase 5 — Priority rules (Jira): Validation

Merge gate for Phase 5 implementation. All checks must pass before merging `phase-5-priority-rules-jira` (implementation branch — no `-spec` suffix) and starting Phase 6 spec work. Spec docs merge separately on `phase-5-priority-rules-jira-spec`.

Spec: [requirements.md](requirements.md) · Plan: [plan.md](plan.md)

See also: [mission.md](../mission.md) · [tech-stack.md](../tech-stack.md) · [roadmap.md](../roadmap.md) · [style-guide.md](../style-guide.md)

---

## Prerequisites

- Docker and Docker Compose installed
- Working tree on branch **`phase-5-priority-rules-jira`**
- `.env` includes `SESSION_SECRET`, `ENCRYPTION_KEY`, `JIRA_SITE_URL`; optional `STALE_REVIEW_DAYS=3`
- Migrations applied after schema changes:

```bash
docker compose exec app npm run db:migrate
```

- For optional real-Jira rows: Jira Cloud token saved, at least one in-progress assigned issue; for stale rule, waiting columns configured and an issue in a marked column with `updated` older than 3 days. Automated tests use mocks and must pass without real Jira.

---

## Checklist

| # | Check | How to verify | Pass criteria |
|---|--------|---------------|---------------|
| 1 | Compose starts | `docker compose up --build` | `app` and `db` running; `db` **healthy** |
| 2 | Migrations applied | `docker compose exec app npm run db:migrate` | `jira_waiting_columns` and `focus_dismissals` tables exist |
| 3 | Customization route protected | Logged out: open `/settings/customization` | Redirects to `/login` |
| 4 | Profile dropdown | Log in; open profile dropdown | **Customization** and **Integrations** links visible |
| 5 | Integrations unchanged | Open `/settings/integrations` | Jira token form only; no waiting-column UI |
| 6 | Customization — no token | User without Jira token: `/settings/customization` | Muted empty state + link to integrations |
| 7 | Customization — project statuses | User with token + mocked or real Jira | Projects listed with status checkboxes; save persists selections |
| 8 | Focus — in progress | Dashboard with token + in-progress assigned issue (mock or real) | Issue appears under **My tasks** in Top Priority with primary priority styling |
| 9 | Focus — no stale before config | User with no waiting columns configured | Stale waiting issues **not** shown even if old |
| 10 | Focus — stale after config | Mark waiting column; issue in that column with `updated` > 3 days ago | Issue appears under **Need follow-up** (below **My tasks** when both have items) |
| 11 | Focus — overlap | Issue in-progress AND in waiting column | Appears **once** under **My tasks** only |
| 12 | Focus sort | Multiple in-progress + stale items | **My tasks** subsection above **Need follow-up**; within each subsection most recently updated first |
| 13 | Focus — subsection labels | Dashboard with both rule types (mock or real) | **My tasks** and **Need follow-up** headings visible in Top Priority main tab |
| 14 | Inbox unchanged | View Jira section below Focus | Matching issues listed normally — **no** Focus priority border in inbox |
| 15 | Hide icon | Click hide on Focus row | Row leaves main Focus list; hidden tab count increases; row still in Jira inbox |
| 16 | Hidden tab | Open **"N hidden items"** tab | Hidden/snoozed rows with restore; snooze shows until time |
| 17 | Restore | Restore hidden item | Reappears in Focus if still rule-eligible |
| 18 | Snooze | Snooze with preset (e.g. tomorrow) | Row hidden from main Focus until expiry |
| 19 | Snooze expiry | After `snoozeUntil` (test hook or wait) | Item returns to Focus if still eligible |
| 20 | No token Focus state | User without Jira token | Focus shows connect/settings prompt; My Checklist works |
| 21 | API error handling | Invalid token or bad site URL | Focus error message; Jira inbox + My Checklist unaffected |
| 22 | Per-user isolation | User A configures columns + dismissals; log in as User B | B does not see A's config or dismissals |
| 23 | Unit tests | `docker compose exec app npm test` | All tests pass (JQL, stale, dismissals, snooze presets) |
| 24 | E2E tests | `docker compose exec app npm run test:e2e` | Focus-priority spec passes with Jira mock |
| 25 | Roadmap alignment | Compare to [roadmap Phase 5](../roadmap.md) | In-progress + stale waiting-for-review highlighted in Focus; 3-day default constant |
| 26 | Compose still runnable | `docker compose down && docker compose up` | Stack starts; config and dismissals persist |

---

## Security checks

Phase-specific gate for **phase-security-check**; baseline in [security-baseline.md](../security-baseline.md).

| # | Check | How to verify | Pass criteria |
|---|--------|---------------|---------------|
| S1 | Customization auth | Unauthenticated POST to save waiting columns | Rejected; no DB writes |
| S2 | Waiting column isolation | User A saves columns; inspect as User B | B cannot read or overwrite A's rows |
| S3 | Dismissal isolation | User A hides issue; inspect as User B | B's Focus unaffected; no shared dismissal row |
| S4 | JQL injection (status names) | Read Focus JQL builder | Status/project keys from DB sanitized as JQL literals; no raw unsanitized strings |
| S5 | Dismissal input validation | Server actions for hide/snooze | Reject unknown `source`, empty `externalId`, invalid preset; scoped to session `userId` |
| S6 | No token leakage | Hide/snooze + customization errors | No API token in UI or client responses |
| S7 | External link safety | Focus row Jira links | `target="_blank"` with `rel="noopener noreferrer"` |

---

## Merge criteria

- All checks above pass (Focus/stale/customization checks may use E2E mocks; optional real-Jira spot-check recommended).
- Spec docs present under `specs/2026-06-24-priority-rules-jira/`.
- Branch **`phase-5-priority-rules-jira`** ready for review; Phase 6 (Kimai timer) spec can begin after merge.

---

## Notes

- Stale threshold is **3 days** via `STALE_REVIEW_DAYS` until Phase 11 per-user settings.
- Waiting-for-review columns must be configured before stale highlighting applies — no heuristic fallback.
- **My tasks** maps to the in-progress rule; **Need follow-up** maps to stale waiting-for-review. Overlap always lands in **My tasks**.
- Snooze presets use **browser-local** calendar boundaries for EOD / tomorrow / next week.
- Phase 5 does not add Kimai timer, manual refresh, or inbox row highlighting.
