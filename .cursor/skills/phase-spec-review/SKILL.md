---
name: phase-spec-review
description: >-
  Reviews the current phase spec trio (requirements.md, plan.md, validation.md)
  and Architecture Decision Records (ADRs) for missing information, internal
  inconsistencies, and alignment with roadmap, mission, and tech stack; asks
  clarifying questions via AskQuestion. Use when feature-spec finishes writing
  specs, when the user asks to review phase specs, or before committing spec
  docs.
disable-model-invocation: true
---

# Phase Spec Review

Quality gate for phase spec docs before handoff to implementation. Invoke manually or from **feature-spec** Step 5.5.

## Core rule: ask, don't assume

When a gap or ambiguity would block correct implementation, **ask** — do not silently fix by inventing scope or decisions.

- Use the **AskQuestion** tool when available; otherwise ask in chat.
- Batch related questions in one round.
- Offer options with a recommended default inside each question; wait for answers before editing specs.
- Record deferred answers as **TBD** in `requirements.md` — never substitute your preference.

Skip Q&A only when the user said "just do it" / "no questions" or prior messages already resolved the open points.

## Inputs

The caller must provide (or you infer from context):

| Input | Example |
|-------|---------|
| Spec directory | `specs/2026-06-25-kimai-timer/` |
| Phase number & name | `6 — Kimai timer` |
| Spec branch | `phase-6-kimai-timer-spec` |
| Implementation branch | `phase-6-kimai-timer` |

## Workflow

```
- [ ] Step 1: Read context
- [ ] Step 2: Run review checklist
- [ ] Step 3: Ask clarifying questions (if any)
- [ ] Step 4: Update specs and ADRs from answers
- [ ] Step 5: Report
```

### Step 1: Read context

Read in this order:

1. All three files in the spec directory: `requirements.md`, `plan.md`, `validation.md`
2. [specs/roadmap.md](../../specs/roadmap.md) — phase row and "Done when"
3. [specs/mission.md](../../specs/mission.md), [specs/tech-stack.md](../../specs/tech-stack.md), [specs/style-guide.md](../../specs/style-guide.md) when UI or stack choices matter
4. [specs/security-baseline.md](../../specs/security-baseline.md)
5. [specs/adr/README.md](../../specs/adr/README.md) and any ADRs linked from the spec directory or referenced in **Decisions**
6. [feature-spec/reference.md](../feature-spec/reference.md) — required structure and ADR template
7. A completed prior phase for tone (e.g. [specs/2026-06-22-auth/](../../specs/2026-06-22-auth/))

### Step 2: Run review checklist

Work through [checklist.md](checklist.md). For each finding, classify:

| Severity | Meaning |
|----------|---------|
| **Blocker** | Missing section, contradiction, or ambiguity that would mislead implementation |
| **Warning** | Incomplete cross-links, weak pass criteria, or minor template drift |
| **Note** | Style or optional improvement — fix only if trivial |

Produce an internal list of blockers and warnings before asking questions.

### Step 3: Ask clarifying questions

**Stop if any blocker or material warning needs a user decision.**

- Convert each open point into an AskQuestion item with clear options.
- Group by theme (scope, decisions, security, validation, naming, **ADRs**) — one round, not drip.
- When architectural decisions lack a confirmed ADR, include **proposed ADR briefs** (title + 2–4 sentence summary) and ask whether to create them — same confirmation gate as feature-spec Step 5.25.
- Do **not** edit spec or ADR files until the user answers (unless fixing pure template/typo issues with no product impact).

If no blockers or warnings remain, skip to Step 5.

### Step 4: Update specs from answers

After user answers:

1. Patch `requirements.md` — Decisions table, scope, security considerations, ADR cross-links
2. Patch `plan.md` — add/remove/reword tasks so every in-scope deliverable is covered
3. Patch `validation.md` — add checks for new scope; align branch names and security rows
4. Create or patch ADRs the user confirmed — update `specs/adr/README.md` index; fix supersession links; add `tech-stack.md` pointers when needed
5. Re-run checklist mentally; fix any new inconsistencies introduced (including ADR ↔ phase ↔ roadmap ↔ mission ↔ tech-stack)

Keep edits minimal — resolve findings only, no scope creep.

### Step 5: Report

Return to the caller (or user):

- Spec directory and phase
- Findings summary: blockers fixed, warnings fixed, notes deferred
- **ADR review:** missing ADRs flagged, inconsistencies fixed, new/updated ADR paths
- Questions asked and answers captured
- Remaining **TBD** rows in Decisions (if any)
- Whether specs are ready for implementation branch work

Do **not** commit unless the user explicitly asks.

## Boundaries

- Review and patch spec docs and ADRs only — no application code
- Do not change `roadmap.md` unless the user asks
- Do not invent scope, decisions, or validation criteria beyond roadmap + confirmed answers
- Do not create ADRs without developer confirmation — propose with briefs first
- Do not mark specs "ready" while Decisions contain unresolved blockers (non-TBD gaps)
- Do not mark specs "ready" when an architectural decision clearly needs an ADR and the user has not confirmed skip/defer

## Additional resources

- Full review checklist: [checklist.md](checklist.md)
- Spec templates: [feature-spec/reference.md](../feature-spec/reference.md)
- ADR index and format: [specs/adr/README.md](../../specs/adr/README.md)
