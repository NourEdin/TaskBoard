# Mission

Unify RTG engineers' work items into one prioritization and time-tracking surface.

See also: [tech-stack.md](tech-stack.md) · [roadmap.md](roadmap.md) · [style-guide.md](style-guide.md)

---

## Problem

- Tasks live across Jira, GitLab, Google Calendar, Kimai, and ad-hoc notes.
- Hard to decide what to work on next without tab-switching.
- Time tracking is a separate step from task selection.
- Stale reviews and upcoming events get buried in source tools.

---

## Users

- **Who:** RTG software engineers.
- **How:** Single self-hosted internal deployment (one URL for the team).

---

## Core capabilities

Ordered by value; full rollout order in [roadmap.md](roadmap.md).

- **Unified inbox** — Tasks from multiple platforms in one list.
- **Focus view** — Fixed priority rules (as sources come online):
  - Jira tickets in progress
  - GitLab MRs pending the user's review
  - Jira tickets pending review for a long time
  - GitLab MRs owned by the user, pending review for a long time
  - Upcoming calendar events
- **Kimai timer** — Start/stop time tracking on a selected task from the dashboard.
- **Manual todos** — Personal items alongside synced tasks.
- **In-app highlights** — Badges and focus section; no Slack/email/push in v1.

---

## Principles

- Ship the smallest useful slice; each phase must be runnable ([roadmap.md](roadmap.md)).
- Avoid abstractions not yet needed.
- Deletion over addition; boring over clever.
- Security at trust boundaries: auth, credential storage, per-user data isolation.
- **Automated tests for regressions** — From Phase 2 onward, each phase adds tests for new behavior; `npm test` must pass before merge ([tech-stack.md](tech-stack.md#testing)).

---

## Non-goals (v1)

- Freshdesk integration.
- Multi-channel notifications (Slack, email, browser push).
- AI-assisted task ranking.
- Non-engineer RTG staff.
- Company-wide SSO via Google OAuth — stakeholder-gated; see [roadmap phase 13](roadmap.md) (not MVP).

---

## Success criteria

- **MVP:** Daily driver for the builder — manual todos + Jira + Kimai on one screen; no separate Jira/Kimai checks for routine work.
- **Later:** Teammates adopt; measurable reduction in tab-switching to source tools.

---

## Open assumptions

Fill in when integrations ship; not blockers for MVP.

- RTG GitLab host URL.
- Kimai self-hosted base URL.
- Internal hostname for deployment (e.g. `taskboard.rtg.internal`).
- Default stale-review threshold until per-user settings ship (phase 11).
