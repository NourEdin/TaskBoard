---
name: feature-spec
description: >-
  Start a new roadmap phase by detecting the next un-specced phase, creating a
  git branch, asking clarifying questions, and writing plan.md, requirements.md,
  and validation.md under specs/. Use when the user asks to start a feature spec,
  spec the next phase, prepare phase documentation, or run the feature-spec workflow.
disable-model-invocation: true
---

# Feature Spec

Kick off a roadmap phase with spec docs before implementation. Invoke manually.

## Workflow

Copy this checklist and track progress:

```
- [ ] Step 1: Read context
- [ ] Step 2: Detect next phase
- [ ] Step 3: Create branch
- [ ] Step 4: Clarify with user
- [ ] Step 5: Write spec files
- [ ] Step 6: Summarize (no commit unless asked)
```

### Step 1: Read context

Read before any other action:

- [specs/roadmap.md](../../specs/roadmap.md) — phase goals and done-when criteria
- [specs/mission.md](../../specs/mission.md) — principles, non-goals, success criteria
- [specs/tech-stack.md](../../specs/tech-stack.md) — stack choices and constraints
- [specs/style-guide.md](../../specs/style-guide.md) — RTG branding, typography, color tokens
- Existing `specs/*/requirements.md` files — which phases are already specced

### Step 2: Detect next phase

1. Parse phase rows from the roadmap table (`**N — Name**` in the Phase column).
2. For each phase, check whether any `specs/*/requirements.md` contains `Roadmap phase: **N`.
3. **Next phase** = lowest phase number with no matching spec.
4. If all phases are specced, stop and tell the user.
5. Announce the detected phase (number, name, roadmap "Done when") and proceed unless the user overrides.

Derive identifiers:

| Use | Pattern | Example (Phase 1 — Auth & users) |
|-----|---------|----------------------------------|
| **Spec branch** (this workflow) | `phase-N-short-name-spec` | `phase-1-auth-spec` |
| **Implementation branch** (later) | `phase-N-short-name` | `phase-1-auth` |
| Spec directory | `specs/YYYY-MM-DD-short-name/` | `specs/2026-06-22-auth/` |
| Short name | Lowercase roadmap name; `&` → drop or `and`; spaces → hyphens; strip punctuation | `auth-users` or `auth` |

Use today's date (ISO `YYYY-MM-DD`) for the directory prefix.

**Branch split:** Spec docs merge on `phase-N-short-name-spec`. Application code merges on `phase-N-short-name` (no `-spec` suffix). `validation.md` references the **implementation** branch — the merge gate for shipped code, not the spec-only branch.

### Step 3: Create branch

Create and switch to the **spec** branch from a clean base (usually `main` or `master`):

```bash
git checkout main && git pull --ff-only 2>/dev/null; git checkout -b phase-N-short-name-spec
```

If the branch already exists, check it out instead of failing. If the working tree has uncommitted changes, warn the user before switching.

Do **not** commit in this step.

### Step 4: Clarify with user

**Stop and ask** before writing spec files. Apply the project's clarify-before-implement rule: batch only questions that block a correct spec.

Ask about:

- **Scope** — anything ambiguous vs roadmap "Done when"; what to defer explicitly
- **Decisions** — auth model, data model, API shape, UX, library choices where tech-stack allows multiple valid options
- **Constraints** — backwards compatibility, security, performance, error handling
- **Success criteria** — how to verify merge readiness beyond roadmap defaults
- **Overrides** — branch name, spec directory name, or phase selection if the auto-detect is wrong

Offer defaults from roadmap, mission, and tech-stack when one option is clearly better. **Wait for answers** before Step 5.

Skip Q&A only when the user said "just do it" / "no questions" or prior messages in the same conversation already resolved these points.

### Step 5: Write spec files

Create `specs/YYYY-MM-DD-short-name/` with:

| File | Purpose |
|------|---------|
| `requirements.md` | Scope, in/out of scope, decisions, context |
| `plan.md` | Numbered task groups with per-task `- [ ]` checkboxes for agent-trackable implementation |
| `validation.md` | Merge gate — how to know implementation succeeded |

Use templates and style from [reference.md](reference.md). Match the tone and structure of [specs/2026-06-22-auth/](../../specs/2026-06-22-auth/) unless the user requests otherwise.

**`plan.md` checklist rules (required):**

1. **Per-group tasks** — under each `## N.` heading, every deliverable is `- [ ]` / `- [x]` (no plain bullets).
2. **Resume** — implementation agents read `plan.md` first and check off tasks as they complete them.

Plain bullet lists in `plan.md` are not allowed for deliverables.

Cross-link: each file references the other two; all three link to `../mission.md`, `../tech-stack.md`, `../roadmap.md`, and `../style-guide.md`.

`validation.md` must include the **implementation** branch name (`phase-N-short-name`, no `-spec`) and a checklist table with pass criteria concrete enough to run manually.

### Step 6: Summarize

Report:

- Phase specced and **spec branch** name (`phase-N-short-name-spec`)
- Path to the new spec directory
- Open decisions captured in `requirements.md`
- Reminder that specs are uncommitted unless the user asks to commit

Do **not** commit unless the user explicitly asks.

## Boundaries

- Spec work only — do not implement application code in this workflow unless the user asks separately
- Do not edit `roadmap.md` unless the user asks to change phase definitions
- Do not invent scope beyond roadmap + user answers
- Do not skip Step 4 clarifying questions for a new phase unless explicitly waived

## Additional resources

- Full file templates: [reference.md](reference.md)
- Canonical `plan.md`: [specs/2026-06-22-auth/plan.md](../../specs/2026-06-22-auth/plan.md)
- Earlier phase specs: [specs/2026-06-22-scaffold/](../../specs/2026-06-22-scaffold/)
