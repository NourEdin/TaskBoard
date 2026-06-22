---
name: update-changelog
description: >-
  Maintain CHANGELOG.md in the project root with date headings and bullet
  entries from git history. Bootstraps from commits when missing; appends new
  entries before merge. Use when the user asks to update the changelog, refresh
  CHANGELOG.md, or prepare changelog entries before merging.
disable-model-invocation: true
---

# Update Changelog

Maintain `CHANGELOG.md` at the repository root. Invoke manually before merging.

## Output format

Use this structure. Newest dates first.

```markdown
# Changelog

All notable changes to this project are documented in this file.

## YYYY-MM-DD

- User-facing summary of change
- Another change from the same day
```

### Date headings

- Format: `## YYYY-MM-DD` (ISO 8601, no time)
- One heading per calendar day that has commits
- Sort sections newest → oldest

### Bullet entries

- One bullet per commit (same day grouped under one heading)
- Write for humans, not as raw commit hashes
- Derive text from the commit subject; expand conventional commits into plain language
- Preserve issue/MR references when present (`#123`, `!45`)
- Do not include merge commits
- Do not duplicate bullets already in the changelog

**Conventional commit → changelog bullet**

| Commit subject | Changelog bullet |
|----------------|------------------|
| `feat(board): add drag-and-drop` | Add drag-and-drop to the board |
| `fix(api): handle empty task title` | Fix handling of empty task titles in the API |
| `chore: bump eslint` | Bump ESLint |
| `docs: add setup instructions` | Add setup instructions |
| `Initial specs` | Initial specs |

Drop the type/scope prefix and imperative mood; capitalize the first letter.

## Workflow

Copy this checklist and track progress:

```
- [ ] Step 1: Read existing CHANGELOG.md (or note it is missing)
- [ ] Step 2: Collect git commits
- [ ] Step 3: Determine entries to add
- [ ] Step 4: Write or update CHANGELOG.md
- [ ] Step 5: Verify and summarize
```

### Step 1: Read existing changelog

```bash
test -f CHANGELOG.md && cat CHANGELOG.md || echo "CHANGELOG.md does not exist"
```

If missing, bootstrap from full git history (Step 3, bootstrap path).

### Step 2: Collect git commits

```bash
git log --no-merges --format='%ad|%h|%s' --date=short
```

Group commits by date (`%ad`). Within each date, preserve git order (newest commit first).

### Step 3: Determine entries to add

**Bootstrap** (no `CHANGELOG.md`):

- Include every non-merge commit from `git log`
- Create the file with the standard header and all date sections

**Update** (file exists):

1. Parse existing `## YYYY-MM-DD` headings and bullets
2. For each commit, check whether an equivalent bullet already exists (same meaning, not necessarily identical wording)
3. Add only missing commits:
   - New date → insert section in correct position (newest first)
   - Existing date → append new bullets under that heading (newest commit first within the day)

When unsure whether a commit is already documented, prefer adding a concise bullet rather than skipping a real change.

### Step 4: Write CHANGELOG.md

- Edit only `CHANGELOG.md` unless the user asks otherwise
- Keep the standard header unless the file already uses a different intro line — then preserve it
- Do not reword or reorder existing bullets unless fixing a clear error
- Do not commit unless the user explicitly asks

### Step 5: Verify and summarize

After writing, report:

- Whether the file was created or updated
- Dates and number of bullets added
- Any commits skipped (merges only)
- Remind the user to review wording before merge

## Example

**Git history:**

```
2026-06-22|abc1234|feat(board): add task columns
2026-06-22|def5678|fix: persist column order
2026-06-21|ghi9012|Initial specs
```

**Resulting CHANGELOG.md:**

```markdown
# Changelog

All notable changes to this project are documented in this file.

## 2026-06-22

- Add task columns to the board
- Persist column order

## 2026-06-21

- Initial specs
```

## Boundaries

- Do not auto-invoke on every commit or at end of unrelated tasks
- Do not invent changes not backed by git history
- Do not remove historical entries without explicit user instruction
- Do not follow Keep a Changelog categories (Added/Changed/Fixed) unless the user requests that format
