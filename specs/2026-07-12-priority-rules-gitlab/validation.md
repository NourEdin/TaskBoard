# Phase 10 — Priority rules (GitLab): Validation

Merge gate for Phase 10 implementation. All checks must pass before merging `phase-10-priority-rules-gitlab` (implementation branch — no `-spec` suffix) and starting Phase 11 spec work. Spec docs merge separately on `phase-10-priority-rules-gitlab-spec`.

Spec: [requirements.md](requirements.md) · Plan: [plan.md](plan.md)

See also: [mission.md](../mission.md) · [tech-stack.md](../tech-stack.md) · [roadmap.md](../roadmap.md) · [style-guide.md](../style-guide.md)

---

## Prerequisites

- Docker and Docker Compose installed
- Working tree on branch **`phase-10-priority-rules-gitlab`**
- `.env` includes `SESSION_SECRET`, `ENCRYPTION_KEY`, `JIRA_SITE_URL`, `GITLAB_BASE_URL`; optional `STALE_REVIEW_DAYS=3`
- Migrations applied (no new tables expected — reuses `focus_dismissals` with `source = gitlab`)

```bash
docker compose exec app npm run db:migrate
```

- For optional real-integration spot-checks: Jira + GitLab tokens saved; reviewer MR and stale owned MR available. Automated tests use mocks and must pass without live Jira or GitLab.

---

## Checklist

| # | Check | How to verify | Pass criteria |
|---|--------|---------------|---------------|
| 1 | Compose starts | `docker compose up --build` | `app` and `db` running; `db` **healthy** |
| 2 | Focus — GitLab reviewer | Dashboard with GitLab token + reviewer MR (mock or real) | MR appears under **My tasks** with GitLab badge and primary priority styling |
| 3 | Focus — stale owned | Owned open MR awaiting review with `updated_at` > 3 days ago (mock or real) | MR appears under **Need follow-up** |
| 4 | Focus — non-stale owned excluded | Owned MR updated within 3 days, still awaiting review | **Not** in **Need follow-up** (may still appear in GitLab inbox) |
| 5 | Focus — mixed subsections | User with both Jira + GitLab tokens and matching fixtures | **My tasks** contains Jira in-progress + GitLab reviewer MRs interleaved by updated DESC; **Need follow-up** contains Jira stale + GitLab stale owned |
| 6 | Focus — Jira regression | Phase 5 scenarios (in-progress, stale waiting, overlap, customization) | Behavior unchanged from Phase 5 |
| 7 | Focus — partial Jira only | GitLab token missing | Jira Focus items render; muted GitLab connect copy in Focus card |
| 8 | Focus — partial GitLab only | Jira token missing | GitLab Focus items render; muted Jira connect copy in Focus card |
| 9 | Focus — both missing | No Jira or GitLab token | Combined connect prompt with integrations link |
| 10 | GitLab inbox unchanged | View GitLab section below Focus | Matching MRs listed normally — **no** Focus priority border in inbox |
| 11 | Jira inbox unchanged | View Jira section | No regression from Phase 5 |
| 12 | Hide GitLab Focus row | Click hide on GitLab Focus row | Row leaves main Focus list; hidden tab count increases; row still in GitLab inbox |
| 13 | Snooze GitLab Focus row | Snooze with preset (e.g. tomorrow) | Row hidden from main Focus until expiry |
| 13b | Restore GitLab Focus row | Hide GitLab Focus row, open hidden tab, restore | Row reappears in Focus main list when still rule-eligible; still in GitLab inbox |
| 14 | Hidden tab mixed | Hide Jira + GitLab items | **"N hidden items"** tab lists both sources with restore; snooze shows until time |
| 15 | Kimai on GitLab Focus | Play/stop on GitLab Focus row (mock Kimai) | Timer starts/stops; active-row styling when running; mapping modal when unmapped |
| 16 | Per-user isolation | User A dismisses GitLab MR; log in as User B | B's Focus unaffected |
| 17 | API error handling | Invalid GitLab token with valid Jira token | GitLab error inline in Focus; Jira Focus rows still render |
| 18 | Unit tests | `docker compose exec app npm test` | All tests pass (GitLab Focus helpers, dismissals, sort) |
| 19 | E2E tests | `docker compose exec app npm run test:e2e` | Focus-priority specs pass with Jira and/or GitLab mocks |
| 20 | Roadmap alignment | Compare to [roadmap Phase 10](../roadmap.md) | Stale-review highlighting for GitLab + Jira in Focus; README code-review rules complete |
| 21 | Compose still runnable | `docker compose down && docker compose up` | Stack starts; dismissals persist |

---

## Security checks

Phase-specific gate for **phase-security-check**; baseline in [security-baseline.md](../security-baseline.md).

| # | Check | How to verify | Pass criteria |
|---|--------|---------------|---------------|
| S1 | GitLab dismissal auth | Unauthenticated POST to hide/snooze GitLab Focus item | Rejected; no DB writes |
| S2 | Dismissal isolation | User A hides GitLab MR; inspect as User B | B's Focus unaffected; no shared dismissal row |
| S3 | GitLab external ID validation | Server actions for hide/snooze with `source = gitlab` | Reject malformed or oversized external IDs; accept `{namespace/project}!{iid}` where path passes `sanitizeGitLabProjectPath` (≤ 512 chars) and `iid` is numeric; length limit ≥ 520 chars; scoped to session `userId` |
| S4 | Outbound host safety | Read GitLab Focus fetch | Fixed `GITLAB_BASE_URL` from env only; no user-controlled fetch hosts |
| S5 | MR title rendering | Focus GitLab row component | Safe React text rendering; no `dangerouslySetInnerHTML` |
| S6 | No token leakage | GitLab Focus errors + dismissals | No PAT in UI, client responses, or logs |
| S7 | External link safety | Focus GitLab row links | `target="_blank"` with `rel="noopener noreferrer"` |
| S8 | Kimai action boundary | Start/stop from GitLab Focus row | Reuses authenticated server actions; per-user credential scope |

---

## Merge criteria

- All checks above pass (Focus checks may use E2E mocks; optional real Jira/GitLab spot-check recommended).
- Spec docs present under `specs/2026-07-12-priority-rules-gitlab/`.
- Branch **`phase-10-priority-rules-gitlab`** ready for review; Phase 11 (Google Calendar) spec can begin after merge.

---

## Notes

- Stale threshold is **3 days** via `STALE_REVIEW_DAYS` until Phase 12 per-user settings.
- GitLab **Need follow-up** uses owned MRs awaiting review stale by **`updated_at`** — not Jira waiting-column configuration.
- Jira Phase 5 rules (waiting columns, overlap, subsections) are unchanged; Phase 10 adds GitLab alongside them.
- Snooze presets use **browser-local** calendar boundaries for EOD / tomorrow / next week.
- Phase 10 does not add inbox row highlighting or unified cross-source inbox.
