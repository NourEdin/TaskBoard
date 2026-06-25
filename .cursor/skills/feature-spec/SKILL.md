---
name: feature-spec
description: >-
  Start a new roadmap phase by detecting the next un-specced phase, asking
  clarifying questions (never assuming), creating a git branch, and writing
  plan.md, requirements.md, and validation.md under specs/. Use when the user
  asks to start a feature spec, spec the next phase, prepare phase
  documentation, or run the feature-spec workflow.
disable-model-invocation: true
---

# Feature Spec

Kick off a roadmap phase with spec docs before implementation. Invoke manually.

## Core rule: ask, don't assume

**Never fill gaps with your own choices.** If scope, decisions, naming, or success criteria are not explicit in the roadmap or the user's messages, **ask**.

- Use the **AskQuestion** tool when available; otherwise ask in chat.
- Batch related questions in one round — do not drip one question at a time.
- Propose options or a recommended default **inside the question**, not as a decided fact in the spec.
- Do **not** write spec files, create branches, or record **Decisions** until the user answers (or explicitly waives Q&A).
- In `requirements.md`, every row in **Decisions** must trace to a user answer — not agent inference.

Skip Q&A only when the user said "just do it" / "no questions" or prior messages in the same conversation already resolved the open points.

## Workflow

Copy this checklist and track progress:

```
- [ ] Step 1: Read context
- [ ] Step 2: Detect next phase
- [ ] Step 3: Clarify with user (required before branch + specs)
- [ ] Step 4: Create branch
- [ ] Step 5: Write spec files
- [ ] Step 5.5: Review specs (subagent — phase-spec-review)
- [ ] Step 6: Summarize (no commit unless asked)
```

### Step 1: Read context

Read before any other action:

- [specs/roadmap.md](../../specs/roadmap.md) — phase goals and done-when criteria
- [specs/mission.md](../../specs/mission.md) — principles, non-goals, success criteria
- [specs/tech-stack.md](../../specs/tech-stack.md) — stack choices and constraints
- [specs/style-guide.md](../../specs/style-guide.md) — RTG branding, typography, color tokens
- [specs/security-baseline.md](../../specs/security-baseline.md) — OWASP Top 10:2025 baseline and per-phase security gate
- Existing `specs/*/requirements.md` files — which phases are already specced

### Step 2: Detect next phase

1. Parse phase rows from the roadmap table (`**N — Name**` in the Phase column).
2. For each phase, check whether any `specs/*/requirements.md` contains `Roadmap phase: **N`.
3. **Next phase** = lowest phase number with no matching spec.
4. If all phases are specced, stop and tell the user.
5. **Do not proceed yet.** Present the detected phase (number, name, roadmap "Done when") and any other un-specced phases as options. Ask the user to confirm phase selection before Step 4.

Candidate identifiers (for the Q&A round — do not finalize until confirmed):

| Use | Pattern | Example (Phase 1 — Auth & users) |
|-----|---------|----------------------------------|
| **Spec branch** (this workflow) | `phase-N-short-name-spec` | `phase-1-auth-spec` |
| **Implementation branch** (later) | `phase-N-short-name` | `phase-1-auth` |
| Spec directory | `specs/YYYY-MM-DD-short-name/` | `specs/2026-06-22-auth/` |
| Short name | Lowercase roadmap name; `&` → drop or `and`; spaces → hyphens; strip punctuation | `auth-users` or `auth` |

Use today's date (ISO `YYYY-MM-DD`) for the directory prefix when writing specs.

**Branch split:** Spec docs merge on `phase-N-short-name-spec`. Application code merges on `phase-N-short-name` (no `-spec` suffix). `validation.md` references the **implementation** branch — the merge gate for shipped code, not the spec-only branch.

### Step 3: Clarify with user

**Stop here.** Do not create a branch or write spec files until this step is complete.

Apply the project's clarify-before-implement rule. Ask only questions that block a correct spec, but ask **all** of them — do not silently pick answers.

**Always ask about:**

- **Phase** — confirm auto-detected phase or override
- **Naming** — spec branch, implementation branch suffix, and `specs/YYYY-MM-DD-short-name/` directory (when more than one short name is valid, e.g. `auth` vs `auth-users`)
- **Scope** — anything ambiguous vs roadmap "Done when"; what to defer explicitly
- **Decisions** — auth model, data model, API shape, UX, library choices where tech-stack allows multiple valid options
- **Constraints** — backwards compatibility, security, performance, error handling
- **Security** — phase-specific threats and controls (see [security-baseline.md](../../specs/security-baseline.md)); which OWASP Top 10:2025 categories and trust boundaries this phase touches
- **Success criteria** — how to verify merge readiness beyond roadmap defaults

Frame each question with options where helpful (mark your recommendation, but **wait for the answer**). If the user defers a decision, record it as **TBD** in `requirements.md` — do not substitute your preference.

### Step 4: Create branch

After the user confirms phase and naming, create and switch to the **spec** branch from a clean base (usually `main` or `master`):

```bash
git checkout main && git pull --ff-only 2>/dev/null; git checkout -b phase-N-short-name-spec
```

If the branch already exists, check it out instead of failing. If the working tree has uncommitted changes, warn the user before switching.

Do **not** commit in this step.

### Step 5: Write spec files

Create `specs/YYYY-MM-DD-short-name/` with:

| File | Purpose |
|------|---------|
| `requirements.md` | Scope, in/out of scope, decisions, context |
| `plan.md` | Numbered task groups with per-task `- [ ]` checkboxes for agent-trackable implementation |
| `validation.md` | Merge gate — functional checks **and** a **Security checks** section (phase-specific; baseline in [security-baseline.md](../../specs/security-baseline.md)) |

Use templates and style from [reference.md](reference.md). Match the tone and structure of [specs/2026-06-22-auth/](../../specs/2026-06-22-auth/) unless the user requests otherwise.

**`plan.md` checklist rules (required):**

1. **Per-group tasks** — under each `## N.` heading, every deliverable is `- [ ]` / `- [x]` (no plain bullets).
2. **Resume** — implementation agents read `plan.md` first and check off tasks as they complete them.

Plain bullet lists in `plan.md` are not allowed for deliverables.

Cross-link: each file references the other two; all three link to `../mission.md`, `../tech-stack.md`, `../roadmap.md`, and `../style-guide.md`.

`validation.md` must include the **implementation** branch name (`phase-N-short-name`, no `-spec`) and a checklist table with pass criteria concrete enough to run manually.

**Security (required in every phase spec):**

1. In `requirements.md`, add a **Security considerations** section listing trust boundaries, sensitive data, and controls introduced in this phase.
2. In `validation.md`, add a **Security checks** table — phase-specific rows the **phase-security-check** subagent runs after implementation. Start from [security-baseline.md](../../specs/security-baseline.md); add rows only for new attack surface (auth, CRUD, integrations, OAuth, etc.).
3. In `plan.md`, the final smoke group must include: `- [ ] Run **phase-security-check** subagent; resolve Critical/Warning findings before merge.`

### Step 5.5: Review specs (subagent)

After Step 5, launch a **generalPurpose** subagent via the Task tool. The subagent runs the **phase-spec-review** skill — do not inline the review in the parent agent.

**Subagent prompt must include:**

1. Instruction to read and follow [.cursor/skills/phase-spec-review/SKILL.md](../phase-spec-review/SKILL.md) and [checklist.md](../phase-spec-review/checklist.md).
2. Spec directory path (e.g. `specs/YYYY-MM-DD-short-name/`).
3. Phase number and name, spec branch, and implementation branch.
4. Use **AskQuestion** for any blocker or material warning that needs a user decision — batch one round.
5. After user answers, patch the three spec files to resolve findings; re-check cross-file consistency.
6. Return: findings fixed, questions asked, remaining TBDs, ready/not-ready for implementation.

**Parent agent:** Wait for the subagent to finish. If the subagent could not reach the user (AskQuestion unavailable), surface its findings and run Step 5.5 clarifications in the parent thread before Step 6.

Do **not** commit in this step.

### Step 6: Summarize

Report:

- Phase specced and **spec branch** name (`phase-N-short-name-spec`)
- Path to the new spec directory
- **Review outcome** from Step 5.5 — issues fixed, questions resolved, remaining TBDs, ready for implementation
- Open decisions captured in `requirements.md`
- Reminder that specs are uncommitted unless the user asks to commit
- Reminder: after implementation, run the **phase-security-check** subagent before merge

Do **not** commit unless the user explicitly asks.

## Boundaries

- Spec work only — do not implement application code in this workflow unless the user asks separately
- Do not edit `roadmap.md` unless the user asks to change phase definitions
- Do not invent scope, decisions, or validation criteria beyond roadmap + **confirmed** user answers
- Do not skip Step 3 clarifying questions for a new phase unless explicitly waived
- Do not create the branch (Step 4) or write specs (Step 5) before Step 3 is complete
- Do not skip Step 5.5 spec review subagent unless the user explicitly waives it

## Additional resources

- Spec review workflow: [phase-spec-review/SKILL.md](../phase-spec-review/SKILL.md)
- Full file templates: [reference.md](reference.md)
- Canonical `plan.md`: [specs/2026-06-22-auth/plan.md](../../specs/2026-06-22-auth/plan.md)
- Earlier phase specs: [specs/2026-06-22-scaffold/](../../specs/2026-06-22-scaffold/)
