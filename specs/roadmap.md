# Roadmap

Very small phases — each shippable in days, solo-fast pace. Every phase ends with something runnable via `docker compose up`.

Mission and boundaries: [mission.md](mission.md) · Stack details: [tech-stack.md](tech-stack.md) · Visual standards: [style-guide.md](style-guide.md)

**MVP boundary:** Phases 0–7.

---

## Phases

**Progress:** Mark a phase `- [x]` when its "Done when" criteria are met, validation for that phase passes (manual checks **and** automated tests where required), **phase-security-check** passes, and `docker compose up` still works. On resume, start at the **first unchecked** phase — read its spec under `specs/` (if present) before implementing or speccing.


| Status | Phase                           | Goal                              | Done when                                                                                                                                                                   |
| ------ | ------------------------------- | --------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| - [x]  | **0 — Scaffold**                | Repo runnable locally             | `docker compose up` serves Next.js; Postgres healthy; empty dashboard without login                                                                                         |
| - [x]  | **1 — Auth & users**            | Per-user basic auth               | Register/login/logout; password hashing; session cookie                                                                                                                     |
| - [x]  | **2 — Manual todos**            | Personal todo list                | CRUD manual todos; appear on dashboard; automated tests pass                                                                                                                |
| - [x]  | **3 — Dashboard shell**         | Unified layout                    | Task list UI, empty states, source badges, in-app "focus" section placeholder; RTG branding per [style-guide.md](style-guide.md) (fonts, dark theme, semantic color tokens) |
| - [x]  | **4 — Jira read**               | Jira in the inbox                 | User stores Jira token; fetch assigned/open tickets; display in paginated list with search, filter (project, priority, status), and sort                                    |
| - [x]  | **5 — Priority rules (Jira)**   | Focus view v1                     | Highlight in-progress Jira + stale "waiting for review" (default constant until phase 11)                                                                                   |
| - [x]  | **6 — Kimai timer**             | Time tracking hook                | Select task → start/stop Kimai timer; show active timer state                                                                                                               |
| - [ ]  | **7 — MVP polish**              | Daily driver                      | Cross-source unified sorting, loading/error states, manual refresh; dogfood daily                                                                                           |
| - [ ]  | **8 — GitLab MRs**              | Second source                     | Per-user GitLab token; MRs pending your review + owned MRs awaiting review                                                                                                  |
| - [ ]  | **9 — Priority rules (GitLab)** | Full README rules for code review | Stale-review highlighting for GitLab + Jira                                                                                                                                 |
| - [ ]  | **10 — Google Calendar**        | Calendar in inbox                 | OAuth; upcoming events on dashboard                                                                                                                                         |
| - [ ]  | **11 — User settings**          | Configurable thresholds           | Per-user stale thresholds; manage integration tokens in UI                                                                                                                  |
| - [ ]  | **12 — Calendar → Kimai**       | Time-tracking for events          | Create Kimai entries from calendar events (manual or optional auto)                                                                                                         |
| - [ ]  | **13 — Google Auth**            | Stakeholder-approved SSO          | Google OAuth sign-in; link to existing accounts; password login optional or retired per policy                                                                              |
| - [ ]  | **14 — Internal LLM todos**     | Chat-assisted todos               | In-app chat; LLM proposes/adds manual todos (provider TBD)                                                                                                                  |
| - [ ]  | **15 — Code quality toolchain** | Automated quality gates           | Prettier + `typecheck`; Husky/lint-staged; GitHub Actions (lint, typecheck, test, build); `npm audit` + gitleaks                                                            |


**Gate:** Phase 13 starts only after stakeholder approval for Google OAuth (identity provider, allowed domains, account-linking policy).

**Note:** Phase 15 is listed last but may start after **Phase 7 (MVP polish)** once the app is stable enough for CI — it does not depend on phases 8–14.

---

## Dependencies

```mermaid
flowchart TD
  P0[Phase0_Scaffold] --> P1[Phase1_Auth]
  P1 --> P2[Phase2_ManualTodos]
  P2 --> P3[Phase3_DashboardShell]
  P3 --> P4[Phase4_JiraRead]
  P4 --> P5[Phase5_JiraPriority]
  P5 --> P6[Phase6_KimaiTimer]
  P6 --> P7[Phase7_MVPPolish]
  P7 --> P8[Phase8_GitLab]
  P8 --> P9[Phase9_GitLabPriority]
  P9 --> P10[Phase10_Calendar]
  P10 --> P11[Phase11_Settings]
  P11 --> P12[Phase12_CalendarKimai]
  P1 --> P13[Phase13_GoogleAuth]
  P7 --> P13
  P13 --> P14[Phase14_LLMTodos]
  P7 --> P15[Phase15_CodeQuality]
```



Phase 13 also requires **stakeholder approval** (organizational gate, not a code dependency).

Phase 15 may begin after Phase 7; phases 8–14 are not prerequisites.

---

## README alignment

[README.md](../README.md) describes the full vision. Intentional sequencing:

- **MVP (0–7):** Manual todos + Jira + Kimai + Jira focus rules; basic username/password auth (phase 1).
- **Post-MVP:** GitLab (8–9), Calendar (10), then full priority rules across sources.
- **Stakeholder-gated:** Google Auth (13) — OAuth login after approval; does not block MVP or integration phases.
- **Deferred:** Internal LLM todos (14); code quality CI/tooling (15 — may start after MVP); Freshdesk omitted per [mission.md](mission.md).

