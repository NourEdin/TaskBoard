# Feature spec templates

Use these structures when writing `requirements.md`, `plan.md`, and `validation.md`. Adapt sections to the phase; remove sections that do not apply.

Canonical completed example: [specs/2026-06-22-scaffold/](../../specs/2026-06-22-scaffold/).

---

## requirements.md

```markdown
# Phase N — [Name]: Requirements

Roadmap phase: **N — [Name]** · Spec date: YYYY-MM-DD

See also: [mission.md](../mission.md) · [tech-stack.md](../tech-stack.md) · [roadmap.md](../roadmap.md)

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

| Decision | Choice | Rationale |
|----------|--------|-----------|
| [Topic] | **[Choice]** | [Why — tie to mission/tech-stack when possible] |

---

## References

- [Roadmap Phase N](../roadmap.md) — Done when: [quote or paraphrase]
- [Mission](../mission.md) — [relevant principle]
- [Tech stack](../tech-stack.md) — [relevant choices]
```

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
- [ ] Fix any failures before marking Phase N complete.
```

Guidelines:

- Number groups sequentially (`## 1.`, `## 2.`, …).
- Every task is a Markdown checkbox: `- [ ]` unchecked, `- [x]` when complete.
- Last group is usually smoke verification pointing at `validation.md`.
- Tasks are imperative and small enough to complete in one sitting.
- Prefer boring, minimal steps — mission: "deletion over addition; boring over clever."
- **Resume:** When continuing implementation, read `plan.md` first; do not redo checked tasks; work forward from the first `- [ ]`.

---

## validation.md

```markdown
# Phase N — [Name]: Validation

Merge gate for Phase N. All checks must pass before merging `phase-N-short-name` and starting Phase N+1 spec work.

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
- Reference the exact branch name (`phase-N-short-name`).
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
