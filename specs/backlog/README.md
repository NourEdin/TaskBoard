# Backlog

Ideas and features **not yet on the [roadmap](../roadmap.md)**. Use this folder to capture problems, rough scope, and open questions before committing to a phased delivery plan.

## When to use

| Location | Use for |
|----------|---------|
| **`specs/backlog/`** | Future work, experiments, "maybe later" — no roadmap phase yet |
| **`specs/roadmap.md`** | Sequenced, shippable phases with clear "Done when" criteria |
| **`specs/YYYY-MM-DD-*/`** | Full spec for a roadmap phase (requirements, plan, validation) |
| **`specs/research/`** | Spikes and platform investigations, not product features |

## Adding an item

1. Copy [`_template.md`](_template.md) to `specs/backlog/YYYY-MM-DD-short-name.md` (ISO date + hyphenated slug).
2. Fill in what you know; leave **TBD** or checkboxes for what is still open.
3. Link related backlog items, research notes, or mission principles where helpful.

## Graduating to the roadmap

When an item is ready to ship:

1. Add a phase row to [roadmap.md](../roadmap.md) (goal + "Done when").
2. Run the feature-spec workflow to create `specs/YYYY-MM-DD-short-name/` with `requirements.md`, `plan.md`, and `validation.md`.
3. Archive or delete the backlog file, or add a one-line note at the top pointing to the new spec directory.

Context: [mission.md](../mission.md) · [tech-stack.md](../tech-stack.md) · [style-guide.md](../style-guide.md)
