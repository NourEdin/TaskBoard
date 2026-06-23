# Security baseline

General security checks for every phase implementation. Phase-specific checks live in each phase's `validation.md` under **Security checks** (and may be expanded in `requirements.md`).

See also: [mission.md](mission.md) · [tech-stack.md § Security](tech-stack.md#security)

---

## When to run

Run the **phase-security-check** subagent after phase implementation is complete and before merge — after functional validation (`validation.md` checklist) passes.

---

## OWASP Top 10 (2025) — project mapping

Source: [OWASP Top 10:2025](https://owasp.org/Top10/)

| # | Category | What to verify in this repo |
|---|----------|------------------------------|
| A01 | Broken Access Control | Auth middleware protects routes; server actions and data access scope every query by `userId`; no IDOR via guessed ids; integration credentials never cross users |
| A02 | Security Misconfiguration | `.env.example` documents required secrets; no default/weak secrets in code; Docker secrets via env; security headers where applicable (Next.js defaults + review) |
| A03 | Software Supply Chain Failures | `package-lock.json` committed; `npm audit` (Phase 15+ CI); gitleaks in CI; dependencies from trusted registries; no unmaintained or unpinned critical deps without documented exception |
| A04 | Cryptographic Failures | Passwords hashed (bcrypt); integration tokens encrypted at rest; `SESSION_SECRET` / `ENCRYPTION_KEY` from env (32+ bytes); no secrets in git or client bundles |
| A05 | Injection | User input validated server-side; Prisma parameterized queries (no string-concatenated SQL); JQL and external API params built from trusted templates, not raw user strings |
| A06 | Insecure Design | New features respect trust boundaries in [mission.md](mission.md); sensitive operations server-only; fail closed on auth errors; threat-relevant controls designed in, not bolted on |
| A07 | Authentication Failures | Session cookie `HttpOnly`; logout clears session; login errors do not leak account existence beyond product needs; password rules enforced server-side |
| A08 | Software or Data Integrity Failures | Lockfile committed; CI runs on PRs (Phase 15+); build artifacts and deploy pipeline tamper-resistant; no unsigned arbitrary script execution from user input |
| A09 | Security Logging and Alerting Failures | No passwords, API tokens, or session secrets in logs or error messages returned to clients; failures logged without sensitive payloads |
| A10 | Mishandling of Exceptional Conditions | Fail closed on errors (auth, mutations, integrations); no stack traces or internal details in UI; API/integration failures handled without corrupt state; resource cleanup on failure paths |

**Note:** Outbound HTTP safety (fixed integration base URLs from env, no user-controlled fetch hosts) is covered in phase-specific **Security checks** for integration phases (e.g. Jira read) — not a standalone 2025 category but still required where outbound calls exist.

---

## Baseline checklist (every phase)

| # | Check | How to verify | Pass criteria |
|---|--------|---------------|---------------|
| B1 | No committed secrets | `git diff master...HEAD`; scan staged files; optional `gitleaks` (Phase 15+) | No `.env`, tokens, or keys in diff |
| B2 | Env documentation | Read `.env.example` | New secrets documented with generation notes |
| B3 | Server-only secrets | Grep client components / `"use client"` files for `process.env` secrets | Only `NEXT_PUBLIC_*` in client; DB and API keys server-only |
| B4 | Auth boundary intact | Unauthenticated access to protected routes | Redirect or 401; no data leak in HTML/JSON |
| B5 | Per-user isolation | Cross-user id mutation test (when data exists) | Other user's rows not readable or mutable |
| B6 | Input validation | Server actions / API routes for new inputs | Reject empty, oversized, or malformed input; no silent corrupt writes |
| B7 | Error messages | Trigger failures (bad login, bad id, API down) | No stack traces or secrets in UI; logs omit credentials |
| B8 | Dependencies (supply chain) | `docker compose exec app npm audit` (when available); lockfile present | No unaddressed high/critical findings ([A03:2025](https://owasp.org/Top10/2025/A03_2025-Software_Supply_Chain_Failures/)) |

---

## Reporting format

The phase-security-check subagent reports:

1. **Phase** — number, name, spec directory
2. **Baseline** — B1–B8 pass/fail with evidence
3. **OWASP** — relevant A01–A10 items for this phase
4. **Phase-specific** — rows from the phase `validation.md` **Security checks** section
5. **Findings** — Critical / Warning / Info with file references and fix suggestions
6. **Verdict** — Pass (merge OK) or Block (must fix before merge)
