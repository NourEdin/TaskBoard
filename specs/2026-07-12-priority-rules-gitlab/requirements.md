# Phase 10 — Priority rules (GitLab): Requirements

Roadmap phase: **10 — Priority rules (GitLab)** · Spec date: 2026-07-12

See also: [mission.md](../mission.md) · [tech-stack.md](../tech-stack.md) · [roadmap.md](../roadmap.md) · [style-guide.md](../style-guide.md) · [ADR 0002: Link task sources to Kimai](../adr/0002-link-task-sources-to-kimai.md) · [plan.md](plan.md) · [validation.md](validation.md)

---

## Summary

Phase 10 completes the **README / mission focus rules for code review** by adding **GitLab merge requests** to the existing **Top Priority** Focus view alongside Phase 5 Jira rules. The app fetches two GitLab Focus sets via **dedicated server-side GitLab API calls** (separate from inbox pagination): MRs **pending the user's review** (reviewer queue) and the user's **owned open MRs awaiting review** that are **stale** (`updated_at` at least `STALE_REVIEW_DAYS` ago, default **3 days** — same constant as Jira Phase 5 until Phase 12).

Focus keeps the Phase 5 subsection model — **My tasks** and **Need follow-up** — with **Jira and GitLab rows interleaved** within each subsection, sorted by most recently updated first. Reviewer MRs land in **My tasks**; stale owned awaiting-review MRs land in **Need follow-up**. Phase 5 Jira rules (in-progress + stale waiting-for-review with user-configured columns) are **unchanged**.

Focus rows reuse source-specific styling: Jira rows keep the existing pattern; GitLab rows use the GitLab badge (orange accent), project path, MR reference, title, and link to GitLab. **Kimai play/stop** controls appear on GitLab Focus rows (same behavior as GitLab inbox rows). **Hide / snooze** extends the Phase 5 dismissal model to `source = gitlab` with the same presets and **"N hidden items"** tab. Highlighting remains **Focus-only** — the GitLab inbox section is unchanged.

When the user has only one integration connected, Focus shows rules for the available source and **muted connect copy** for the missing token inside the Focus card (not an all-or-nothing gate). This satisfies the roadmap done-when: **stale-review highlighting for GitLab + Jira** (Jira stale from Phase 5; GitLab stale added here; reviewer MRs complete the README focus set for code review).

---

## In scope

- **Focus fetch (server-side, GitLab)** — Dedicated GitLab MR fetches for Focus candidates, independent of GitLab inbox load-more pagination.
- **Reviewer rule (My tasks)** — Open MRs where the user still needs to review (same semantics as Phase 9 reviewer queue: `scope=reviews_for_me` or equivalent; exclude user-approved when API data allows; opened only; exclude drafts).
- **Stale owned awaiting-review rule (Need follow-up)** — Open, non-draft MRs authored by the user that are still awaiting review (`approved=no` when supported; otherwise Phase 9 author-queue fallback) **and** `updated_at` older than `STALE_REVIEW_DAYS` (default 3).
- **Jira rules unchanged** — Phase 5 in-progress + stale waiting-for-review behavior, customization page, and overlap handling remain as shipped.
- **Mixed subsections** — **My tasks**: Jira in-progress + GitLab reviewer MRs; **Need follow-up**: Jira stale waiting-for-review + GitLab stale owned awaiting-review; within each subsection sort **`updated` / `updatedAt` DESC** across sources.
- **No cross-rule overlap for GitLab** — Reviewer and stale-author queues are disjoint by definition; no dedupe rule needed between them.
- **Focus row (GitLab)** — GitLab badge, `{projectPath}!{iid}` reference, title, project path, author/review meta as appropriate, draft/WIP when applicable, primary left-border priority styling, link to MR in GitLab; hide + snooze icon buttons with accessible tooltips.
- **Kimai on GitLab Focus rows** — Extend `TimerTaskRef` usage on Focus GitLab rows: play/stop, active-row styling, start-without-mapping modal + remember (reuse Phase 9 / ADR 0002 stack).
- **Hide / snooze (GitLab)** — Extend `FocusDismissal` usage with `source = gitlab` and `externalId = {projectPath}!{iid}`; same snooze presets (EOD today, tomorrow, next week, browser-local timezone); hidden tab includes Jira + GitLab dismissals.
- **Focus server actions** — Extend `hideFocusItemAction`, `snoozeFocusItemAction`, `restoreFocusItemAction` to accept `source = gitlab` with validated GitLab external IDs.
- **Partial integrations UX** — When Jira token missing: show GitLab Focus items if GitLab connected + muted Jira connect copy in card. When GitLab token missing: show Jira Focus items + muted GitLab connect copy. When both missing: combined connect prompt. Per-source API errors show section-level message for that source only; other source rules still render.
- **Types** — Add `FocusGitLabMergeRequest` (or unified `FocusItem` discriminated union) with `rule: "reviewer" | "stale_owned_awaiting"` for grouping and tests.
- **Stale threshold** — Reuse existing `STALE_REVIEW_DAYS` (env or constant, default 3); not user-editable until Phase 12.
- **Empty / error states** — Appropriate empty copy per subsection/source; GitLab API failure: inline error in Focus card without breaking Jira Focus rows or other dashboard sections.
- **Automated tests** — Vitest for GitLab Focus filters (reviewer vs stale author), stale-age helper on `updatedAt`, dismissal filter for `gitlab` external IDs, mixed-subsection sort; Playwright E2E extending Jira + GitLab mock fixtures for Focus list, hide/snooze, Kimai on GitLab Focus row, partial-integration connect copy, per-user isolation.

---

## Out of scope

| Item | Deferred to |
|------|-------------|
| Per-user stale threshold UI | Phase 12 — User settings |
| Google Calendar focus rules | Phase 11 — Google Calendar |
| Highlighting rows in GitLab inbox section | User chose Focus-only |
| Manual todos in Focus | Prior phase decision (Jira-only for manual items) |
| Unified cross-source inbox (Jira + GitLab in one list) | Separate sections remain |
| Manual refresh, loading skeletons across sections | Incremental polish (skipped Phase 7) |
| Custom snooze date/time picker | Preset durations only |
| Notifications when snooze expires | [mission.md](../mission.md) non-goals |
| GitLab write actions (approve, comment, merge) | Later |
| New customization settings for GitLab focus | GitLab rules use Phase 9 queue semantics only |
| Internal LLM todos in Focus | Phase 14 |

---

## Decisions

| Decision | Choice | Rationale |
|----------|--------|-----------|
| Phase | **10 — Priority rules (GitLab)** | User-confirmed; lowest un-specced roadmap phase |
| Spec branch | **`phase-10-priority-rules-gitlab-spec`** | User-confirmed naming |
| Implementation branch | **`phase-10-priority-rules-gitlab`** | Standard split: specs on `-spec`, code on implementation branch |
| Spec directory | **`specs/2026-07-12-priority-rules-gitlab/`** | ISO date + short name |
| GitLab Focus rules | **Reviewer MRs in My tasks; stale owned awaiting-review in Need follow-up** | User choice; matches README / mission focus rules |
| GitLab stale age | **`updated_at` ≥ `STALE_REVIEW_DAYS` (default 3)** | User choice; same constant as Jira Phase 5 |
| Subsection layout | **Mixed Jira + GitLab within My tasks / Need follow-up; sort by updated DESC** | User choice |
| Jira behavior | **Unchanged from Phase 5** | Phase 10 adds GitLab; Jira stale + in-progress already shipped |
| Kimai on GitLab Focus rows | **In scope** — play/stop + active state + mapping modal | User choice |
| Hide / snooze | **Extend to `source = gitlab`**; same presets and hidden tab | User choice |
| GitLab external ID | **`{projectPath}!{iid}`** (e.g. `rtg/app!42`) | Stable GitLab reference; fits existing `FocusDismissal.externalId`. **Distinct from Kimai `TimerTaskRef.externalId`** (`!{iid}` only — Kimai uses separate `gitlabProjectPath`). Validation must allow full sanitized project paths (up to 512 chars per Phase 9) plus `!` and numeric `iid` — raise focus-action length limit above the 64-char Jira key cap. |
| Inbox highlighting | **Focus section only** | User choice; matches Phase 5 Jira pattern |
| Partial integrations | **Show available source rules + muted connect copy for missing token** | User choice |
| Focus fetch | **Dedicated GitLab API calls separate from inbox pagination** | Aligns with Phase 5 Jira Focus fetch pattern |
| Automated tests | **Vitest + Playwright E2E with GitLab mock fixture** | User choice; [tech-stack.md](../tech-stack.md#testing) |
| Success criteria | **Roadmap done-when + docker compose up + npm test + E2E + phase-security-check** | User choice (default) |

---

## Automated test coverage

### Unit (Vitest)

- GitLab Focus fetch helpers: reviewer queue params match Phase 9 semantics; stale owned filter applies `updated_at` cutoff.
- Stale helper: MR `updatedAt` older than threshold → stale; newer → not stale.
- Dismissal filter: hide/snooze with `source = gitlab` and `{projectPath}!{iid}` external IDs.
- Mixed subsection sort: Jira + GitLab items ordered by updated timestamp DESC within My tasks and Need follow-up.
- Focus action validation: reject invalid GitLab external IDs; accept valid `{namespace/project}!{iid}` pattern; accept paths up to 512 chars; reject over-length composite IDs.

### E2E (Playwright)

- Logged-in user with mocked Jira + GitLab: reviewer MR under **My tasks** with priority styling; stale owned MR under **Need follow-up**.
- Jira-only user: Jira Focus items + muted GitLab connect copy (no GitLab rows).
- GitLab-only user: GitLab Focus items + muted Jira connect copy.
- Hide/snooze on GitLab Focus row: item leaves main list; hidden tab count includes GitLab dismissal; row still in GitLab inbox.
- Restore GitLab Focus row from hidden tab: item reappears in Focus when still rule-eligible.
- Kimai play on GitLab Focus row: starts timer (mock Kimai); active styling when running.
- User A GitLab dismissals not visible to User B.
- Regression: Phase 5 Jira Focus tests still pass (in-progress, stale waiting, overlap, customization).

Extend existing `x-playwright-gitlab-mock` fixture with Focus-specific MR sets (reviewer, stale owned, non-stale owned excluded from Need follow-up).

---

## Security considerations

- **Trust boundary** — Additional GitLab API reads on dashboard load; extended Focus dismissal mutations for `source = gitlab`; Kimai timer actions on GitLab Focus rows reuse existing server-action boundary.
- **Sensitive data** — No new secrets; reuses encrypted GitLab PAT; dismissal records are user preferences (not credentials).
- **Attack surface** — Focus hide/snooze server actions with new `externalId` validation; GitLab MR title rendering in Focus rows; outbound GitLab calls with fixed `GITLAB_BASE_URL`; primary risks: IDOR on dismissals, invalid external ID injection, XSS in MR title display.

Validation: [validation.md § Security checks](validation.md#security-checks) · Baseline: [security-baseline.md](../security-baseline.md)

---

## References

- [Roadmap Phase 10](../roadmap.md) — Done when: stale-review highlighting for GitLab + Jira
- [Mission](../mission.md) — Focus view: MRs pending review, stale owned awaiting review; security at trust boundaries
- [Tech stack](../tech-stack.md) — GitLab REST, per-user encrypted credentials, Vitest + Playwright
- [Style guide](../style-guide.md) — GitLab badge (orange accent); Focus/priority left border; icon buttons `min-h-11`
- [Phase 5 spec](../2026-06-24-priority-rules-jira/requirements.md) — Jira Focus rules, dismissals, subsections, stale constant
- [Phase 9 spec](../2026-07-09-gitlab-mrs/requirements.md) — GitLab MR queues, list UX, Kimai on GitLab rows
- [ADR 0002](../adr/0002-link-task-sources-to-kimai.md) — Kimai mappings for GitLab project paths
