# Phase spec review checklist

Use while reviewing `requirements.md`, `plan.md`, and `validation.md` together.

---

## File presence & headers

- [ ] All three files exist in the spec directory
- [ ] Each file title matches phase number and name
- [ ] `requirements.md` has `Roadmap phase: **N — Name**` and spec date
- [ ] Cross-links among the three files and to `mission.md`, `tech-stack.md`, `roadmap.md`, `style-guide.md` (when UI in scope)

---

## requirements.md

- [ ] **Summary** states deliverable, aligns with roadmap "Done when"
- [ ] **In scope** items are concrete and testable (not vague goals)
- [ ] **Out of scope** table lists deferrals; nothing contradicts in-scope
- [ ] **Decisions** table populated; no rows that look like agent inference without user trace; **TBD** only where user deferred
- [ ] **Security considerations** lists trust boundaries, sensitive data, attack surface for this phase
- [ ] No plain contradictions between Summary and In/Out of scope

---

## plan.md

- [ ] Links to `requirements.md` and `validation.md`
- [ ] Numbered task groups (`## 1.`, `## 2.`, …)
- [ ] Every deliverable under a group is `- [ ]` / `- [x]` — no plain bullets for tasks
- [ ] Final group is smoke verification referencing `validation.md` and **phase-security-check** subagent
- [ ] Every major **In scope** item has at least one plan task (or explicit sub-task under a group)
- [ ] Task order leaves repo runnable between groups (no impossible dependencies)
- [ ] No tasks for items listed **Out of scope**

---

## validation.md

- [ ] States correct **implementation** branch (`phase-N-short-name`, no `-spec`)
- [ ] Notes spec docs merge on `phase-N-short-name-spec`
- [ ] **Prerequisites** list env, branch, migrations, credentials pattern (placeholders only)
- [ ] **Checklist** table: every row has runnable "How to verify" and observable "Pass criteria"
- [ ] At least one check maps directly to roadmap "Done when"
- [ ] **Security checks** table present with phase-specific rows (≥2 when phase adds routes, data, or integrations)
- [ ] Security rows align with `requirements.md` Security considerations and [security-baseline.md](../../specs/security-baseline.md)
- [ ] **Merge criteria** section present
- [ ] Every major **In scope** item has at least one functional or security check

---

## Cross-file consistency

- [ ] Phase number and name identical across all three files
- [ ] Branch suffix (`short-name`) consistent in `validation.md` and workflow expectations
- [ ] Decisions in requirements reflected in plan tasks and validation checks (e.g. auth model, API shape, UX choice)
- [ ] Security considerations ↔ security checks ↔ plan smoke task aligned
- [ ] Out of scope in requirements not tested or implemented in plan/validation
- [ ] Tech-stack constraints respected (Docker, Prisma, server actions, etc.)
- [ ] UI phases reference style-guide tokens/patterns where relevant

---

## Architecture Decision Records (ADRs)

- [ ] Read [specs/adr/README.md](../../specs/adr/README.md) and ADRs linked from this phase's `requirements.md`
- [ ] Every **architectural** row in **Decisions** (library choice, auth/session model, integration pattern, data model with cross-phase impact) has a matching ADR **or** explicit user-confirmed deferral (`TBD — ADR deferred`)
- [ ] No duplicate ADR for a decision already recorded — update or supersede the existing ADR instead
- [ ] Each ADR **Context** aligns with this phase's scope and roadmap "Done when"; does not describe out-of-scope work
- [ ] Each ADR **Decision** matches the phase **Decisions** table and `plan.md` tasks (no contradictory stack choice)
- [ ] Each ADR **Consequences** acknowledge migration cost, env/secrets, and mission constraints (self-hosted, per-user isolation, Docker-first) where relevant
- [ ] **Alternatives considered** present for non-obvious choices; rejections cite mission, tech-stack, or maintenance — not taste alone
- [ ] ADR **Phase** and **Spec** metadata point to the correct phase and spec directory
- [ ] ADR listed in `specs/adr/README.md` index with correct status
- [ ] `requirements.md` **See also** links to relevant ADRs; **Decisions** rationale consistent with ADR wording
- [ ] [specs/tech-stack.md](../../specs/tech-stack.md) references the ADR when the decision affects stack-level documentation (no full duplicate of ADR body)
- [ ] Superseded ADRs marked **Superseded** with bidirectional links when this phase replaces a prior architectural choice

---

## Roadmap & mission alignment

- [ ] Phase matches confirmed roadmap phase (not a different N)
- [ ] "Done when" from roadmap fully covered by validation checks
- [ ] No mission non-goals introduced without explicit out-of-scope entry
- [ ] Scope size appropriate for one implementation branch (flag if plan has 20+ groups without user approval)

---

## Common gaps (ask if missing)

| Gap | Ask about |
|-----|-----------|
| Integration phase without error/isolation checks | How should API failures present in UI? |
| New Prisma models without migration check | Include migration verification in validation? |
| Auth-sensitive routes without per-user isolation check | Add isolation row to security checks? |
| UI work without touch-target / a11y mention | Apply style-guide min touch targets? |
| Decision table empty or single generic row | Confirm key technical choices with user |
| `TBD` in Decisions for blocking topics | Resolve now or explicitly defer phase? |
| Architectural decision in Decisions with no ADR | Propose ADR brief(s); ask which to create or confirm deferral |
| ADR decision contradicts plan or validation | Align ADR, Decisions, and tasks — which source is authoritative? |
| ADR missing alternatives for a non-obvious stack swap | Add alternatives section or confirm choice was pre-approved in roadmap |
| New ADR conflicts with mission non-goals or tech-stack constraints | Revise ADR or move capability out of scope |
