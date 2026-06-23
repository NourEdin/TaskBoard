# Phase 15 — Code quality toolchain: Implementation Plan

Spec: [requirements.md](requirements.md) · Validation: [validation.md](validation.md)

Execute task groups in order. Each group should leave the repo in a runnable state before moving on.

---

## 1. Prettier and typecheck

- Add devDependencies: `prettier`, `eslint-config-prettier`, `prettier-plugin-tailwindcss`.
- Add `.prettierrc` (or `prettier.config.mjs`) and `.prettierignore` (`.next`, `node_modules`, lockfiles if desired).
- Extend `eslint.config.mjs` with `eslint-config-prettier` last in the extends chain.
- Add scripts to `package.json`:
  - `"format": "prettier --write ."`
  - `"format:check": "prettier --check ."`
  - `"typecheck": "tsc --noEmit"`
- Run `docker compose exec app npm run format` once to normalize existing files.

---

## 2. Husky and lint-staged

- Add devDependencies: `husky`, `lint-staged`.
- Initialize Husky (`prepare` script → `husky`).
- Add pre-commit hook that runs `lint-staged`.
- Configure `lint-staged` in `package.json` (or `.lintstagedrc`) — e.g. `*.{ts,tsx}` → ESLint fix + Prettier write; `*.{json,md}` → Prettier write.
- Document in README: hooks run on the host at `git commit`; staged TS files are linted/formatted with project config (if hooks invoke container commands, document the chosen approach).

---

## 3. GitHub Actions workflow

- Add `.github/workflows/ci.yml` (or equivalent).
- Use `runs-on: ubuntu-latest` with Node 20 (`actions/setup-node`) aligned with `node:20-alpine` in the Dockerfile.
- Typical job order (single job or matrix as needed):
  1. **checkout** — `actions/checkout`
  2. **setup** — Node 20; cache npm via `actions/setup-node` `cache: npm`
  3. **install** — `npm ci`; `npx prisma generate`
  4. **lint** — `npm run lint`
  5. **format** — `npm run format:check`
  6. **typecheck** — `npm run typecheck`
  7. **test** — `npm test` (Vitest)
  8. **build** — `npm run build`
  9. **test:e2e** (optional first pass) — `npm run test:e2e` with Playwright browser install; use a Postgres service container and `DATABASE_URL` if E2E needs DB
  10. **audit** — `npm audit --audit-level=high` (or documented policy)
  11. **secrets** — gitleaks step (`gitleaks/gitleaks-action` or `gitleaks detect`)
- Trigger on `pull_request` and push to default branch.
- If E2E in CI is blocked by runner setup, add a follow-up issue and keep unit + build gates required.

---

## 4. Documentation

- Update root [README.md](../../README.md) with a **Code quality** subsection:
  - `docker compose exec app npm run lint`
  - `docker compose exec app npm run format:check`
  - `docker compose exec app npm run typecheck`
  - `docker compose exec app npm test`
- Point to [tech-stack.md § Code quality](../tech-stack.md#code-quality) and this spec directory.

---

## 5. Verification

- Walk through every check in [validation.md](validation.md).
- Run **phase-security-check** subagent; resolve Critical and Warning findings.
- Open a test PR (or dry-run workflow) and confirm all CI jobs pass.
- Confirm a deliberate lint/format violation is caught locally (pre-commit) and in CI.
