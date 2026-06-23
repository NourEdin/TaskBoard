# Phase 15 — Code quality toolchain: Requirements

Roadmap phase: **15 — Code quality toolchain** · Spec date: 2026-06-23

See also: [mission.md](../mission.md) · [tech-stack.md](../tech-stack.md) · [roadmap.md](../roadmap.md) · [plan.md](plan.md) · [validation.md](validation.md)

---

## Summary

Phase 15 adds the minimal code quality stack documented in [tech-stack.md § Code quality](../tech-stack.md#code-quality): Prettier alongside existing ESLint, an explicit TypeScript check script, Husky + lint-staged for local pre-commit feedback, and a GitHub Actions workflow that runs lint, typecheck, unit tests, build, and basic security scans. Vitest and Playwright are introduced in earlier phases (Phase 2+); this phase ensures they (and the rest of the gates) run automatically on every pull request.

The phase may start after **Phase 7 (MVP polish)** — it does not require the GitLab MR integration (phases 8–9), Calendar, Google Auth, or LLM features.

---

## In scope

- **Prettier** — Format TS/TSX, JSON, and Markdown; `eslint-config-prettier` to avoid rule conflicts with ESLint.
- **`prettier-plugin-tailwindcss`** — Consistent Tailwind class order in JSX (recommended with Prettier).
- **npm scripts** — `format`, `format:check`, and `typecheck` (`tsc --noEmit`) added to `package.json`.
- **Husky + lint-staged** — Pre-commit hook runs ESLint and Prettier on staged files only.
- **GitHub Actions** — Workflow under `.github/workflows/` (e.g. `ci.yml`): install (`npm ci`, `prisma generate`), lint, typecheck, test (`npm test`), build (`npm run build`). E2E job included when Playwright browsers and services are available in CI (document skip/follow-up if runner lacks browsers initially).
- **`npm audit`** — Run in CI; document whether failures block merge (recommend: fail on high/critical, warn on moderate).
- **gitleaks** — Secret scan in CI (`gitleaks/gitleaks-action` or standalone step); complements existing manual `.env` hygiene checks in phase validation docs.
- **Docker alignment** — Document that developers run quality scripts via `docker compose exec app …`; README updated with one-liners for lint, format, typecheck, and test.
- **One-time format pass** — Apply Prettier to the repo so the first CI run is green (no drive-by refactors beyond formatting).

---

## Out of scope

| Item | When / why |
|------|------------|
| Replacing ESLint with Biome | Explicit non-choice in tech stack |
| SonarQube / SonarCloud | Heavier tooling; deferred |
| commitlint | Optional; add only if team requests |
| Lighthouse CI, axe-core | Performance/a11y budgets; deferred |
| knip, depcheck | Dead-code tooling; deferred |
| GitHub Advanced Security / CodeQL beyond gitleaks + audit | Expand in a later security pass if needed |
| Changing application features | Tooling only; no product behavior changes |

---

## Dependencies

- **Phase 7 (MVP polish)** — Stable MVP codebase and existing Vitest/Playwright coverage from Phase 2+.
- **GitHub repository** — Remote on GitHub with Actions enabled (GitHub-hosted runners, or documented self-hosted runner fallback).

---

## Done when (roadmap)

Prettier + `typecheck`; Husky/lint-staged; GitHub Actions (lint, typecheck, test, build); `npm audit` + gitleaks — all passing on a clean branch; `docker compose up` still works.
