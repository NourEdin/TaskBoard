# Phase 10 — Priority rules (GitLab): Implementation Plan

Spec: [requirements.md](requirements.md) · Validation: [validation.md](validation.md)

Execute task groups in order. Each group should leave the repo in a runnable state before moving on.

**Progress:** Groups 1–9 complete. Section 10 (manual smoke + validation walkthrough) remains.

---

## 1. Types & constants

- [x] Add `FocusGitLabMergeRequest` type with `rule: "reviewer" | "stale_owned_awaiting"`, `externalId` (`{projectPath}!{iid}`), `updatedAt`, and fields needed for row + Kimai (`id`, `iid`, `title`, `projectPath`, `webUrl`, `authorName`, `isDraft`, `isWip`, etc.).
- [x] Add unified `FocusItem` discriminated union (`source: "jira" | "gitlab"`) with `getFocusExternalId(item)` and `getFocusUpdatedAt(item)` helpers — use consistently in Focus card, dismissals, hidden-tab resolution, and cross-source sort within subsections.
- [x] Confirm `STALE_REVIEW_DAYS` reuse for GitLab stale filter (no new env var).

---

## 2. GitLab Focus fetch

- [x] Add `lib/gitlab/focus.ts` (or extend `lib/gitlab/client.ts`): `fetchFocusGitLabMergeRequests({ token, staleDays })` returning `{ ok, mergeRequests } | error`.
- [x] **Reviewer queue** — Reuse Phase 9 reviewer semantics (`scope=reviews_for_me`, opened, non-draft, exclude user-approved when `approved_by` present).
- [x] **Stale owned queue** — Reuse Phase 9 author semantics (opened, non-draft, `approved=no` when supported) then filter client-side (or API-side if available) where `updated_at <= now - staleDays`.
- [x] Tag each MR with `rule` (`reviewer` | `stale_owned_awaiting`); map to `FocusGitLabMergeRequest` including stable `externalId`.
- [x] Vitest: reviewer vs stale filters, stale age cutoff, opened/draft exclusions, external ID format.

---

## 3. E2E GitLab Focus fixture

- [x] Extend `lib/gitlab/e2e-mock.ts` with Focus-specific fixture MRs: reviewer MR, stale owned awaiting-review MR, recent owned MR (must **not** appear in Need follow-up), draft excluded.
- [x] Add `fetchE2eFocusGitLabFixture(staleDays)` consumed when `x-playwright-gitlab-mock` header present (mirror Jira Focus fixture pattern).

---

## 4. Focus section orchestration

- [x] Refactor `app/components/focus-section.tsx` to load **both** Jira and GitLab Focus sets independently (parallel fetch where practical).
- [x] Apply per-source error handling: Jira failure shows Jira error inline; GitLab failure shows GitLab error inline; successful source still renders.
- [x] Partial-integration UX: muted connect copy for missing Jira token and/or missing GitLab token inside Focus card; both missing → combined connect prompt with links to `/settings/integrations`.
- [x] Merge visible items into **My tasks** / **Need follow-up** subsections per rule mapping; sort each subsection by updated DESC across sources.
- [x] Pass combined visible + hidden dismissal lists to Focus card.

---

## 5. Focus UI components

- [x] Add `app/components/focus-gitlab-mr-row.tsx` — GitLab badge, reference, title, meta, priority left border, hide/snooze icons, Kimai `TimerControlButton` (reuse `timerTaskRefFromGitLabMr` or equivalent from Phase 9).
- [x] Refactor `app/components/focus-card.tsx` to render mixed Jira (`FocusIssueRow`) and GitLab (`FocusGitLabMrRow`) items within each subsection.
- [x] Update hidden tab to resolve dismissed GitLab items from fetched Focus sets (same pattern as Jira hidden tab).
- [x] Preserve touch-friendly icon targets (`min-h-11 min-w-11`) per style guide.

---

## 6. Dismissals & server actions

- [x] Refactor `filterDismissedItems` to key by `getFocusExternalId(item)` (Jira `key`, GitLab `{projectPath}!{iid}`) instead of hard-coded `item.key`.
- [x] Extend `app/actions/focus.ts`: allow `source = gitlab`; validate GitLab external ID pattern (`{path}!{iid}` via `sanitizeGitLabProjectPath` + numeric `iid`); raise `MAX_EXTERNAL_ID_LENGTH` above the 64-char Jira cap (≥ 520 to cover 512-char paths); keep Jira validation unchanged.
- [x] Vitest: GitLab external ID validation; dismissal filter for gitlab source.

---

## 7. Kimai integration on Focus GitLab rows

- [x] Wire `TimerControlButton` on `focus-gitlab-mr-row.tsx` with `TimerTaskRef` `{ source: "gitlab", ... }`.
- [x] Confirm start-without-mapping modal + remember works from Focus row (reuse `KimaiTimerProvider` / modal from dashboard).
- [x] Active-row styling when GitLab Focus MR matches active timer.

---

## 8. Dashboard integration

- [x] Ensure `FocusSection` receives credentials for both integrations (session user + Jira email + GitLab token checks).
- [x] Confirm GitLab inbox section unchanged (no priority border on inbox rows).
- [x] Confirm Jira inbox section unchanged (Phase 5 regression).

---

## 9. Automated tests

- [x] Vitest: all new GitLab Focus helpers (fetch filters, stale, external IDs, mixed sort).
- [x] Playwright: extend `tests/e2e/focus-priority.spec.ts` (or add `focus-priority-gitlab.spec.ts`) with GitLab mock header — mixed subsections, partial integration copy, hide/snooze, restore from hidden tab, Kimai on GitLab Focus row, isolation.
- [x] Playwright regression: existing Jira Focus E2E still pass.
- [x] Optional: combined Jira + GitLab mock headers in one test for full mixed subsection sort.

---

## 10. Smoke verification

- [ ] Walk through every check in [validation.md](validation.md) manually.
- [ ] Run **phase-security-check** subagent; resolve Critical and Warning findings.
- [ ] Fix any failures before marking Phase 10 complete.
