# Phase 10 — Priority rules (GitLab): Implementation Plan

Spec: [requirements.md](requirements.md) · Validation: [validation.md](validation.md)

Execute task groups in order. Each group should leave the repo in a runnable state before moving on.

**Progress:** Mark `- [x]` when a task is done. On resume, start at the first unchecked `- [ ]` item.

---

## 1. Types & constants

- [ ] Add `FocusGitLabMergeRequest` type with `rule: "reviewer" | "stale_owned_awaiting"`, `externalId` (`{projectPath}!{iid}`), `updatedAt`, and fields needed for row + Kimai (`id`, `iid`, `title`, `projectPath`, `webUrl`, `authorName`, `isDraft`, `isWip`, etc.).
- [ ] Add unified `FocusItem` discriminated union (`source: "jira" | "gitlab"`) with `getFocusExternalId(item)` and `getFocusUpdatedAt(item)` helpers — use consistently in Focus card, dismissals, hidden-tab resolution, and cross-source sort within subsections.
- [ ] Confirm `STALE_REVIEW_DAYS` reuse for GitLab stale filter (no new env var).

---

## 2. GitLab Focus fetch

- [ ] Add `lib/gitlab/focus.ts` (or extend `lib/gitlab/client.ts`): `fetchFocusGitLabMergeRequests({ token, staleDays })` returning `{ ok, mergeRequests } | error`.
- [ ] **Reviewer queue** — Reuse Phase 9 reviewer semantics (`scope=reviews_for_me`, opened, non-draft, exclude user-approved when `approved_by` present).
- [ ] **Stale owned queue** — Reuse Phase 9 author semantics (opened, non-draft, `approved=no` when supported) then filter client-side (or API-side if available) where `updated_at <= now - staleDays`.
- [ ] Tag each MR with `rule` (`reviewer` | `stale_owned_awaiting`); map to `FocusGitLabMergeRequest` including stable `externalId`.
- [ ] Vitest: reviewer vs stale filters, stale age cutoff, opened/draft exclusions, external ID format.

---

## 3. E2E GitLab Focus fixture

- [ ] Extend `lib/gitlab/e2e-mock.ts` with Focus-specific fixture MRs: reviewer MR, stale owned awaiting-review MR, recent owned MR (must **not** appear in Need follow-up), draft excluded.
- [ ] Add `fetchE2eFocusGitLabFixture(staleDays)` consumed when `x-playwright-gitlab-mock` header present (mirror Jira Focus fixture pattern).

---

## 4. Focus section orchestration

- [ ] Refactor `app/components/focus-section.tsx` to load **both** Jira and GitLab Focus sets independently (parallel fetch where practical).
- [ ] Apply per-source error handling: Jira failure shows Jira error inline; GitLab failure shows GitLab error inline; successful source still renders.
- [ ] Partial-integration UX: muted connect copy for missing Jira token and/or missing GitLab token inside Focus card; both missing → combined connect prompt with links to `/settings/integrations`.
- [ ] Merge visible items into **My tasks** / **Need follow-up** subsections per rule mapping; sort each subsection by updated DESC across sources.
- [ ] Pass combined visible + hidden dismissal lists to Focus card.

---

## 5. Focus UI components

- [ ] Add `app/components/focus-gitlab-mr-row.tsx` — GitLab badge, reference, title, meta, priority left border, hide/snooze icons, Kimai `TimerControlButton` (reuse `timerTaskRefFromGitLabMr` or equivalent from Phase 9).
- [ ] Refactor `app/components/focus-card.tsx` to render mixed Jira (`FocusIssueRow`) and GitLab (`FocusGitLabMrRow`) items within each subsection.
- [ ] Update hidden tab to resolve dismissed GitLab items from fetched Focus sets (same pattern as Jira hidden tab).
- [ ] Preserve touch-friendly icon targets (`min-h-11 min-w-11`) per style guide.

---

## 6. Dismissals & server actions

- [ ] Refactor `filterDismissedItems` to key by `getFocusExternalId(item)` (Jira `key`, GitLab `{projectPath}!{iid}`) instead of hard-coded `item.key`.
- [ ] Extend `app/actions/focus.ts`: allow `source = gitlab`; validate GitLab external ID pattern (`{path}!{iid}` via `sanitizeGitLabProjectPath` + numeric `iid`); raise `MAX_EXTERNAL_ID_LENGTH` above the 64-char Jira cap (≥ 520 to cover 512-char paths); keep Jira validation unchanged.
- [ ] Vitest: GitLab external ID validation; dismissal filter for gitlab source.

---

## 7. Kimai integration on Focus GitLab rows

- [ ] Wire `TimerControlButton` on `focus-gitlab-mr-row.tsx` with `TimerTaskRef` `{ source: "gitlab", ... }`.
- [ ] Confirm start-without-mapping modal + remember works from Focus row (reuse `KimaiTimerProvider` / modal from dashboard).
- [ ] Active-row styling when GitLab Focus MR matches active timer.

---

## 8. Dashboard integration

- [ ] Ensure `FocusSection` receives credentials for both integrations (session user + Jira email + GitLab token checks).
- [ ] Confirm GitLab inbox section unchanged (no priority border on inbox rows).
- [ ] Confirm Jira inbox section unchanged (Phase 5 regression).

---

## 9. Automated tests

- [ ] Vitest: all new GitLab Focus helpers (fetch filters, stale, external IDs, mixed sort).
- [ ] Playwright: extend `tests/e2e/focus-priority.spec.ts` (or add `focus-priority-gitlab.spec.ts`) with GitLab mock header — mixed subsections, partial integration copy, hide/snooze, restore from hidden tab, Kimai on GitLab Focus row, isolation.
- [ ] Playwright regression: existing Jira Focus E2E still pass.
- [ ] Optional: combined Jira + GitLab mock headers in one test for full mixed subsection sort.

---

## 10. Smoke verification

- [ ] Walk through every check in [validation.md](validation.md) manually.
- [ ] Run **phase-security-check** subagent; resolve Critical and Warning findings.
- [ ] Fix any failures before marking Phase 10 complete.
