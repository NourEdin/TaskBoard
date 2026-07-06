# Feature spec templates

Use these structures when writing `requirements.md`, `plan.md`, and `validation.md`. Adapt sections to the phase; remove sections that do not apply.

Canonical `plan.md` example: [specs/2026-06-22-auth/](../../specs/2026-06-22-auth/plan.md). Other spec files: [specs/2026-06-22-scaffold/](../../specs/2026-06-22-scaffold/).

---

## requirements.md

```markdown
# Phase N — [Name]: Requirements

Roadmap phase: **N — [Name]** · Spec date: YYYY-MM-DD

See also: [mission.md](../mission.md) · [tech-stack.md](../tech-stack.md) · [roadmap.md](../roadmap.md) · [style-guide.md](../style-guide.md) · [ADR NNNN: Title](../adr/NNNN-kebab-title.md) *(when applicable)* · [plan.md](plan.md) · [validation.md](validation.md)

---

## Summary

[2–4 sentences: what this phase delivers, why it is the next slice, how it aligns with mission principles and tech-stack. Reference roadmap "Done when".]

---

## In scope

- **[Area]** — [concrete deliverable]
- **[Area]** — [concrete deliverable]

---

## Out of scope

| Item | Deferred to |
|------|-------------|
| [Capability] | Phase M — [Name] or ops / later |

---

## Decisions

Populate only from **user answers** in the clarify step — not agent assumptions. Use **TBD** when the user deferred.

| Decision | Choice | Rationale |
|----------|--------|-----------|
| [Topic] | **[Choice]** | [Why — tie to mission/tech-stack and the user's stated preference] |

---

## Security considerations

Phase-specific security scope — controls introduced here, not the full OWASP Top 10:2025 baseline ([security-baseline.md](../security-baseline.md)).

- **[Trust boundary]** — [what is protected and how]
- **[Sensitive data]** — [what is stored/transmitted; encryption or hashing]
- **[Attack surface]** — [new routes, actions, or integrations; primary risks]

---

## References

- [Roadmap Phase N](../roadmap.md) — Done when: [quote or paraphrase]
- [Mission](../mission.md) — [relevant principle]
- [Tech stack](../tech-stack.md) — [relevant choices]
- [Style guide](../style-guide.md) — [relevant tokens or patterns, when UI is in scope]
- [ADR NNNN: Title](../adr/NNNN-kebab-title.md) — *(when this phase introduces or applies a recorded architectural decision)*
```

---

## ADR (Architecture Decision Record)

Create under `specs/adr/` only after **developer confirmation** in feature-spec Step 5.25. See [specs/adr/README.md](../../specs/adr/README.md) for the index and numbering rules.

```markdown
# ADR NNNN: [Short title]

**Status:** Proposed | Accepted | Deprecated | Superseded  
**Date:** YYYY-MM-DD  
**Phase:** [N — Name](../roadmap.md)  
**Spec:** [specs/YYYY-MM-DD-short-name/](../YYYY-MM-DD-short-name/requirements.md)

---

## Context

[Problem, constraints, and why a decision is needed now. Tie to mission, roadmap phase, and tech-stack boundaries. Reference prior ADRs if this builds on or replaces them.]

---

## Decision

[What we chose — concrete and specific. Tables are fine for multi-part choices.]

Implementation details stay in the phase [plan.md](../YYYY-MM-DD-short-name/plan.md); this section states the architectural choice only.

---

## Alternatives considered

### 1. [Alternative name]

[Description]

**Rejected because:**

- [Reason tied to mission, stack, or maintenance cost]

### 2. [Alternative name]

[Repeat as needed]

---

## Consequences

### Positive

- [Benefit]

### Negative / costs

- [Trade-off or migration cost]

### Neutral / follow-ups

- [Deferred work, related phases, or future ADR triggers]

---

## References

- [Relevant docs, specs, ADRs, external links]
```

Guidelines:

- **Number:** Next sequential `NNNN` from `specs/adr/README.md`; filename `NNNN-kebab-title.md`; **never renumber** after merge.
- **Status:** New ADRs start **Accepted** once the developer confirms creation during spec work; use **Proposed** only when explicitly deferring acceptance.
- **Supersedes:** If replacing a prior decision, set old ADR status to **Superseded** and link both ways.
- **Cross-links:** Index row in `README.md`; link from phase `requirements.md`; pointer in `tech-stack.md` when the decision affects stack-level documentation.
- **Scope:** One decision per ADR when possible; split only when choices are independently reversible.

---

## plan.md

```markdown
# Phase N — [Name]: Implementation Plan

Spec: [requirements.md](requirements.md) · Validation: [validation.md](validation.md)

Execute task groups in order. Each group should leave the repo in a runnable state before moving on.

**Progress:** Mark `- [x]` when a task is done. On resume, start at the first unchecked `- [ ]` item.

---

## 1. [Task group title]

- [ ] [Actionable task]
- [ ] [Actionable task]

---

## 2. [Task group title]

- [ ] [Actionable task]

---

## N. Smoke verification

- [ ] Walk through every check in [validation.md](validation.md) manually.
- [ ] Run **phase-security-check** subagent; resolve Critical and Warning findings.
- [ ] Fix any failures before marking Phase N complete.
```

Guidelines:

- Number groups sequentially (`## 1.`, `## 2.`, …).
- **Every task** under a group heading must be a Markdown checkbox (`- [ ]` / `- [x]`). No plain `-` bullets for deliverables.
- Last group is usually smoke verification pointing at `validation.md`.
- Tasks are imperative and small enough to complete in one sitting.
- Prefer boring, minimal steps — mission: "deletion over addition; boring over clever."
- **Agent workflow:** On implementation, read `plan.md` first; after completing a task, edit the file to `- [x]`; do not redo checked items; work forward from the first unchecked `- [ ]`.

---

## validation.md

```markdown
# Phase N — [Name]: Validation

Merge gate for Phase N implementation. All checks must pass before merging `phase-N-short-name` (implementation branch — no `-spec` suffix) and starting Phase N+1 spec work. Spec docs merge separately on `phase-N-short-name-spec`.

Spec: [requirements.md](requirements.md) · Plan: [plan.md](plan.md)

---

## Prerequisites

- [Tools, env, branch name]
- [Any seed data or credentials pattern — placeholders only]

---

## Checklist

| # | Check | How to verify | Pass criteria |
|---|--------|---------------|---------------|
| 1 | [Short name] | [Command or manual step] | [Observable pass condition] |
| 2 | [Short name] | [Command or manual step] | [Observable pass condition] |

---

## Security checks

Phase-specific security merge gate. The **phase-security-check** subagent runs these plus [security-baseline.md](../security-baseline.md) (OWASP Top 10:2025 + B1–B8).

| # | Check | How to verify | Pass criteria |
|---|--------|---------------|---------------|
| S1 | [Short name] | [Inspect code, curl, DB query, or grep] | [Observable pass condition] |
| S2 | [Short name] | [Command or manual step] | [Observable pass condition] |

---

## Merge criteria

- All checks above pass.
- Spec docs present under `specs/YYYY-MM-DD-short-name/`.
- Branch ready for review; Phase N+1 spec can begin after merge.

---

## Notes

- [Optional: manual vs automated testing stance for this phase]
- [Edge cases worth re-checking before merge]
```

Guidelines:

- Every check must be runnable — prefer `curl`, `docker compose`, browser steps, or `git` checks.
- Include at least one check that maps directly to the roadmap "Done when" row.
- Reference the exact **implementation** branch name (`phase-N-short-name`). Spec work uses `phase-N-short-name-spec`.
- **Security checks** section is required — derive from user answers in clarify step and [security-baseline.md](../security-baseline.md); at least two phase-specific rows when the phase adds routes, data, or integrations.
- For Docker phases: include compose health and HTTP smoke checks when applicable.

---

## Short-name derivation

From roadmap phase name → directory and branch suffix:

| Roadmap name | Short name |
|--------------|------------|
| Scaffold | `scaffold` |
| Auth & users | `auth` or `auth-users` |
| Manual todos | `manual-todos` |
| Dashboard shell | `dashboard-shell` |
| Jira read | `jira-read` |

Prefer the shortest unambiguous hyphenated form.
