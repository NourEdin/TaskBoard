# Phase 15 — Code quality toolchain: Validation

Merge gate for Phase 15. All checks must pass before merging the implementation branch.

Spec: [requirements.md](requirements.md) · Plan: [plan.md](plan.md)

---

## Prerequisites

- Docker and Docker Compose installed
- Phases 0–7 complete (MVP polish); Vitest (and Playwright if E2E in CI) from Phase 2+ passing locally
- GitHub repository with Actions enabled (or documented exception for E2E job only)

---

## Checklist

| # | Check | How to verify | Pass criteria |
|---|--------|---------------|---------------|
| 1 | Compose still runs | `docker compose up --build` | `app` and `db` healthy; app serves HTTP 200 |
| 2 | Lint | `docker compose exec app npm run lint` | Exit 0 |
| 3 | Format check | `docker compose exec app npm run format:check` | Exit 0; no unformatted files |
| 4 | Typecheck | `docker compose exec app npm run typecheck` | Exit 0 |
| 5 | Unit tests | `docker compose exec app npm test` | Exit 0 |
| 6 | Build | `docker compose exec app npm run build` | Exit 0 |
| 7 | Pre-commit hook | Stage a file with a fixable lint/format issue; `git commit` | Hook runs; issue fixed or commit blocked with clear message |
| 8 | GitHub Actions | Push branch / open PR | Required jobs (lint, format:check, typecheck, test, build, audit, gitleaks) pass |
| 9 | E2E in CI | Inspect pipeline E2E job (if enabled) | Passes, or documented skip with follow-up issue |
| 10 | Audit policy | CI audit job logs | High/critical vulnerabilities fail or are documented exceptions |
| 11 | Secret scan | CI gitleaks job | No leaks detected on repo history in scan scope |
| 12 | README | Read code quality section | Documents Docker-first commands for all new scripts |
| 13 | Roadmap alignment | Compare to [roadmap Phase 15](../roadmap.md) | Prettier, typecheck, Husky, GitHub Actions, audit, gitleaks in place |

---

## Security checks

Phase-specific gate for **phase-security-check**; baseline in [security-baseline.md](../security-baseline.md).

| # | Check | How to verify | Pass criteria |
|---|--------|---------------|---------------|
| S1 | Secret scan in CI | Inspect GitHub Actions gitleaks job | Fails on detected secrets; passes on clean branch |
| S2 | Dependency audit gate | CI `npm audit` job | High/critical vulnerabilities fail build or have documented exception |
| S3 | Pre-commit scope | Read `.husky/pre-commit` and `lint-staged` config | Hooks run lint/format on staged files only; no credential echo |
| S4 | CI does not inject secrets | Review workflow env for PR builds | No production secrets in workflow YAML; uses repo secrets for deploy-only if any |

---

## Merge criteria

- All applicable checks above pass (E2E in CI may be waived once with a tracked follow-up).
- Spec docs (`requirements.md`, `plan.md`, `validation.md`) present under `specs/2026-06-23-code-quality/`.
- [tech-stack.md § Code quality](../tech-stack.md#code-quality) matches implemented tooling.
- No application feature regressions; `docker compose up` unchanged for local dev.

---

## Notes

- This phase is tooling-only — no new user-facing product behavior.
- Manual validation checklists from earlier phases remain; CI automates repeat runs of lint, typecheck, test, and build.
- Prefer fixing formatting in one dedicated commit before functional MRs to keep reviews readable.
