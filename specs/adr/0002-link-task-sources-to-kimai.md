# ADR 0002: Link task sources to Kimai

**Status:** Accepted  
**Date:** 2026-07-09  
**Spec:** [specs/2026-07-09-gitlab-mrs/](../2026-07-09-gitlab-mrs/requirements.md)

---

## Context

Task Board starts Kimai timers from work items that come from different **sources** (Jira issues, GitLab merge requests, and later others). Each start needs a Kimai **project** and **activity**. Users should be able to **remember** a mapping so the same source project does not require picking Kimai entities every time.

Source identifiers are not the same shape:

| Source | Mapping key |
|--------|-------------|
| Jira | Project key (e.g. `RTG`) |
| GitLab | Project path (e.g. `group/service`) |
| Manual todos | No saved mapping — picker every time |

The architecture question: how should the app store and resolve **source → Kimai project/activity** links for multiple sources without duplicating models and resolvers per source?

---

## Decision

Use a single per-user mapping model, **`KimaiSourceMapping`** (table `kimai_source_mappings`), keyed by source and source-specific key:

| Field | Purpose |
|-------|---------|
| `userId` | Per-user scope |
| `source` | Task source: `jira` \| `gitlab` (extensible) |
| `sourceKey` | Source-native project identity (Jira key or GitLab path) |
| `kimaiProjectId` | Kimai project entity id |
| `kimaiActivityId` | Kimai activity entity id |

**Unique constraint:** `[userId, source, sourceKey]`

**Resolution:** On timer start, `resolveKimaiTarget(userId, task)` looks up by `task.source` and the task’s source key (`jiraProjectKey` or `gitlabProjectPath`). Hit → start with stored Kimai IDs. Miss → open the Kimai picker; optional **Remember for this … project** upserts a row.

**Customization UI:** `/settings/customization` lists and edits mappings filtered by `source`, sharing the same table and server actions.

**Existing data:** Rows previously stored as Jira-only mappings (`kimai_project_mappings` / `jira_project_key`) migrate into this table as `source = jira`, `sourceKey = <jira project key>`; the legacy table is dropped after copy. Behavior for Jira mappings must remain unchanged after migration.

---

## Alternatives considered

### 1. One table per source

Separate models (e.g. Jira mappings and GitLab mappings) with parallel CRUD and UI.

**Rejected because:**

- Schema, queries, and customization forms grow linearly with each source
- Timer resolution becomes a chain of source-specific lookups
- Shared “remember mapping” UX is harder to keep consistent

### 2. JSON blob on `user_settings`

Store all source → Kimai links in one JSON document per user.

**Rejected because:**

- Uniqueness per `(source, sourceKey)` is awkward to enforce
- List/add/delete in the customization UI is a poorer fit than relational rows
- Harder to query and migrate safely

### 3. No saved mappings for some sources

Always open the Kimai picker for every start on that source.

**Rejected because:**

- Engineers repeatedly track time against the same Jira/GitLab projects
- Remember-mapping is part of the product UX for project-backed sources
- Does not define a durable multi-source linking model

---

## Consequences

### Positive

- **One linking model** for all project-backed sources
- **Single resolver** on the timer start path
- **Shared customization patterns** across sources
- New sources add a `source` value and key semantics, not a new table

### Negative / costs

- **Source key semantics differ** — UI and validation must document each source’s key format
- **One-time schema migration** from any Jira-only mapping table to the generalized shape
- Unique index is three columns (`userId`, `source`, `sourceKey`) instead of two

### Neutral / follow-ups

- Calendar or other sources may use `source = calendar` (or similar) with their own key strategy — evaluate when those integrations land
- Manual todos stay **modal-only** (no row in this table)

---

## References

- [GitLab MRs spec](../2026-07-09-gitlab-mrs/requirements.md) — applies this model for GitLab project paths
- [Kimai timer spec](../2026-06-25-kimai-timer/requirements.md) — timer start, modal, remember UX
- [Tech stack — Integrations](../tech-stack.md#integrations)
