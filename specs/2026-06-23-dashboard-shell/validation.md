# Phase 3 — Dashboard shell: Validation

Merge gate for Phase 3 implementation. All checks must pass before merging `phase-3-dashboard-shell` (implementation branch — no `-spec` suffix) and starting Phase 4 spec work. Spec docs merge separately on `phase-3-dashboard-shell-spec`.

Spec: [requirements.md](requirements.md) · Plan: [plan.md](plan.md)

See also: [mission.md](../mission.md) · [tech-stack.md](../tech-stack.md) · [roadmap.md](../roadmap.md) · [style-guide.md](../style-guide.md)

---

## Prerequisites

- Docker and Docker Compose installed
- Working tree on branch **`phase-3-dashboard-shell`**
- `.env` with valid `SESSION_SECRET`
- Migrations applied (Phase 2 `manual_todos`):

```bash
docker compose up -d
docker compose exec app npm run db:migrate
```

- At least one registered test user
- Automated tests runnable in the app container:

```bash
docker compose exec app npm test
docker compose exec app npm run test:e2e
```

---

## Checklist

| # | Check | How to verify | Pass criteria |
|---|--------|---------------|---------------|
| 1 | Compose starts | `docker compose up --build` from repo root | `app` and `db` running; `db` **healthy** |
| 2 | Auth still works | Register or login | `/` loads; logout works |
| 3 | Top navigation | Log in; open `/` | Nav bar with logo image + "Task Board" wordmark; sign-out control visible |
| 4 | Nav styling | Inspect nav in browser | `backdrop-blur` / semi-transparent background; bottom border; matches style guide nav pattern |
| 5 | Top Priority section | On `/` | **Top Priority** section visible above My Checklist |
| 6 | Top Priority placeholder | On `/` with no priority items | Empty card with muted copy (e.g. "Top priority items will appear here"); no fake task rows |
| 7 | My Checklist section | On `/` | **My Checklist** section heading; todo list below Top Priority |
| 8 | Todo CRUD preserved | Create, toggle, edit, delete a todo | Same behavior as Phase 2; data persists after refresh |
| 9 | Todo empty state | User with zero todos | My Checklist empty state still shows add form and muted copy |
| 10 | Manual badge | View a todo row | Neutral "Manual" chip still present |
| 11 | Layout width | Inspect main content on desktop | Content centered with **`max-w-7xl`** (not narrow `max-w-3xl` shell) |
| 12 | No sidebar | View `/` at desktop width | No left sidebar navigation |
| 13 | Mobile viewport (375px) | Responsive devtools on `/` | No horizontal page scroll; nav, focus, inbox usable |
| 14 | Narrow viewport (320px) | Repeat at **320px** | Content readable; controls reachable |
| 15 | Tablet width (768px) | Repeat at **768px** | Shell uses width comfortably; sections stack clearly |
| 16 | Touch targets | Nav sign-out and todo controls on mobile | ≥44px tap areas on interactive controls |
| 17 | Auth pages themed | Visit `/login` and `/register` | Dark tokens unchanged; no layout regression |
| 18 | Logo asset | Check `public/` and nav | Logo file present; not stretched or recolored in UI |
| 19 | Unauthenticated access | Log out; visit `/` | Redirects to **`/login`** |
| 20 | Roadmap alignment | Compare to [roadmap Phase 3](../roadmap.md) | Task list UI, empty states, manual source badge, focus placeholder, RTG branding in shell |
| 21 | Unit tests pass | `docker compose exec app npm test` | Vitest exits **0**; Phase 2 tests still pass |
| 22 | E2E shell tests pass | `docker compose exec app npm run test:e2e` | Playwright exits **0**; logged-in home asserts nav + Top Priority + My Checklist |
| 23 | Compose persistence | `docker compose down && docker compose up` | Stack starts; user and todos still present |

---

## Security checks

Phase-specific gate for **phase-security-check**; baseline in [security-baseline.md](../security-baseline.md).

| # | Check | How to verify | Pass criteria |
|---|--------|---------------|---------------|
| S1 | No new public routes | Review `middleware.ts` and new pages | Only `/login` and `/register` public; `/` still protected |
| S2 | Display name / email XSS | Set display name with HTML in register; view nav | Escaped text in nav; no script execution |
| S3 | Logout still clears session | Click sign-out in new nav | Session cleared; `/` redirects to login |
| S4 | No todo auth regression | Cross-user and unauthenticated checks from Phase 2 | Phase 2 security checks S1–S5 still pass |

---

## Merge criteria

- All **twenty-three** checks above pass.
- Spec docs present under `specs/2026-06-23-dashboard-shell/` (`requirements.md`, `plan.md`, `validation.md`).
- Branch **`phase-3-dashboard-shell`** ready for review; Phase 4 (Jira read) spec can begin after merge.

---

## Notes

- Manual checks (#1–20, #23) and automated tests (#21–22) are both required before merge ([tech-stack.md](../tech-stack.md#testing)).
- Phase 3 does not add Jira/GitLab/Kimai/Calendar badges or focus logic — only shell layout and focus empty state.
- If E2E selectors change nav structure, update `tests/e2e/dashboard-shell.spec.ts` (or extended suite) to match accessible roles/labels, not brittle CSS classes.
