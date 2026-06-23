# Style guide

Visual and UX standards for RTG Task Board, aligned with [Robusta Technology Group](https://robustagroup.com/) (RTG) public branding. Use this document for all UI work from Phase 3 onward; auth pages (Phase 1) may stay minimal until then but should not introduce off-brand colors or fonts.

See also: [mission.md](mission.md) · [tech-stack.md](tech-stack.md) · [roadmap.md](roadmap.md)

**Source of truth:** [robustagroup.com](https://robustagroup.com/) — dark theme, coral primary, Raleway + Nunito Sans. Re-check the live site when tokens change; values below were captured 2026-06-23.

---

## Brand intent

RTG presents as a modern, AI-native technology group: confident, precise, and human-centered. Task Board is an internal tool — prioritize clarity and speed over marketing polish — but it should feel like part of the same family as the corporate site.

| Principle | Application in Task Board |
|-----------|---------------------------|
| **Dark-first** | Default UI is dark; no light-mode requirement in v1 |
| **High contrast** | Body text on dark surfaces must meet WCAG AA where practical |
| **Coral accent sparingly** | Primary color for CTAs, active states, focus rings — not large fills |
| **Quiet chrome** | Nav, borders, and muted text stay subdued; content (tasks, timers) leads |
| **Boring over clever** | Match [mission.md](mission.md); no decorative animation unless it aids focus |

---

## Typography

| Role | Family | Weights | Usage |
|------|--------|---------|-------|
| **Body / UI** | [Raleway](https://fonts.google.com/specimen/Raleway) | 400, 500, 600 | Paragraphs, labels, inputs, list items, buttons |
| **Display / headings** | [Nunito Sans](https://fonts.google.com/specimen/Nunito+Sans) | 600, 700, 800 | Page titles, section headings, stat emphasis |
| **Monospace** | System stack | 400 | IDs, API tokens, debug — rare in v1 |

Load via `next/font/google` in `app/layout.tsx` (preferred) or equivalent; do not rely on system fonts for branded screens.

**Scale (match corporate site rhythm):**

| Token | Size | Line height | Typical use |
|-------|------|-------------|-------------|
| `text-xs` | 0.75rem | 1 | Badges, timestamps |
| `text-sm` | 0.875rem | ~1.25 | Secondary labels, meta |
| `text-base` | 1rem | 1.5 | Default body |
| `text-lg` | 1.125rem | ~1.55 | Lead text |
| `text-xl` | 1.25rem | ~1.4 | Subheadings |
| `text-2xl`–`text-4xl` | 1.5rem–2.25rem | tight | Page / section titles |

Headings: `font-display` (Nunito Sans), `tracking-tight` for large sizes. Body: `font-sans` (Raleway), `font-medium` for emphasis, not bold, unless semibold is needed for hierarchy.

---

## Color palette

Corporate site uses HSL CSS variables (shadcn-style). Task Board should define the same semantic tokens in `app/globals.css` and reference them from Tailwind — not hard-coded hex in components.

### Semantic tokens

| Token | HSL | Approx. hex | Use |
|-------|-----|-------------|-----|
| `--background` | `225 30% 7%` | `#0c0f17` | Page background |
| `--foreground` | `210 40% 98%` | `#f5f8fa` | Primary text |
| `--card` | `225 25% 11%` | `#141a24` | Cards, panels, task rows |
| `--card-foreground` | `210 40% 98%` | `#f5f8fa` | Text on cards |
| `--popover` | `225 30% 9%` | `#10141c` | Dropdowns, popovers |
| `--primary` | `2 80% 58%` | `#e9453e` | Primary buttons, links, focus ring |
| `--primary-foreground` | `0 0% 100%` | `#ffffff` | Text on primary |
| `--secondary` | `225 25% 15%` | `#1c2433` | Secondary buttons, chips |
| `--muted` | `225 20% 15%` | `#1a2029` | Subtle backgrounds |
| `--muted-foreground` | `215 20% 65%` | `#94a3b8` | Hints, placeholders, timestamps |
| `--accent` | `2 80% 58%` | `#e9453e` | Same as primary on corporate site |
| `--border` | `225 20% 18%` | `#252d3d` | Dividers, input borders |
| `--input` | `225 20% 18%` | `#252d3d` | Input borders |
| `--ring` | `2 80% 58%` | `#e9453e` | Focus outline |
| `--destructive` | `0 84% 60%` | `#ef4444` | Errors, destructive actions |

Usage: `hsl(var(--primary))`, `bg-background`, `text-muted-foreground`, etc., once tokens are wired in Tailwind `@theme`.

### Source badges (integration colors)

Keep integration badges distinct but subdued — small chips, not full-width color blocks:

| Source | Suggested treatment |
|--------|---------------------|
| Jira | Blue accent on `secondary` background |
| GitLab | Orange accent on `secondary` background |
| Kimai | Teal accent on `secondary` background |
| Calendar | Purple accent on `secondary` background |
| Manual | `muted-foreground` / neutral chip |

Do not reuse corporate marketing gradient heroes on internal lists.

---

## Layout and spacing

| Token | Value | Notes |
|-------|-------|-------|
| `--radius` | `0.75rem` (12px) | Buttons, inputs, cards |
| Large panels | `1.5rem` | Optional `rounded-2xl` for focus sections |
| Base spacing unit | `0.25rem` (4px) | Tailwind default scale |

**Dashboard shell (Phase 3):**

- Max content width: `80rem` (`max-w-7xl`) centered with horizontal padding `px-4` / `px-6`.
- Sidebar optional; if used, same `card` surface with `border` separator.
- Focus section at top; unified inbox below — clear visual hierarchy without heavy shadows.

---

## Components

Patterns inferred from [robustagroup.com](https://robustagroup.com/); adapt for density in a task tool.

### Buttons

| Variant | Style |
|---------|-------|
| **Primary** | `bg-primary text-primary-foreground`; hover slightly lighter primary |
| **Secondary** | `bg-secondary text-secondary-foreground`; border optional |
| **Ghost** | Transparent; hover `bg-muted` |
| **Destructive** | `bg-destructive` or outline + destructive text |

Radius: `rounded-[var(--radius)]`. No pill-shaped CTAs unless icon-only.

### Inputs

- Background: `background` or slightly elevated `card`
- Border: `border-input` / `border`
- Focus: `ring-2 ring-ring ring-offset-2 ring-offset-background`
- Placeholder: `text-muted-foreground`

### Cards and lists

- Surface: `bg-card border border-border rounded-[var(--radius)]`
- Task row: card or flat list with `border-b border-border`; hover `bg-muted/50`
- Avoid heavy drop shadows; prefer border + subtle elevation

### Navigation

- Top bar: `bg-background/80 backdrop-blur` with bottom `border-border` (matches corporate navbar feel)
- Logo: RTG mark + "Task Board" wordmark — use official logo asset when available; do not stretch or recolor the logo

### States

| State | Treatment |
|-------|-----------|
| Loading | Skeleton on `muted` or pulse on list rows |
| Empty | Centered `muted-foreground` copy; one primary action if applicable |
| Error | `destructive` text + border; inline near the field |
| Focus / priority | Left border or badge in `primary`; do not animate |

---

## Motion

- Default transition: `150ms` `cubic-bezier(0.4, 0, 0.2, 1)` (match corporate `--default-transition-duration`)
- No autoplay carousel-style motion
- Timer active state may use subtle pulse on icon only

---

## Logo and naming

| Item | Rule |
|------|------|
| Product name | **RTG Task Board** in metadata; **Task Board** acceptable in compact UI |
| Company | **Robusta Technology Group** or **RTG** in footer/about only |
| Logo | Source from corporate site (`/images/rtg-logo.png`) or internal brand kit; store under `public/` when implementing |

---

## Implementation checklist

When applying this guide in code:

- [ ] Add Raleway + Nunito Sans via `next/font/google`
- [ ] Define semantic color variables in `app/globals.css` (`@theme` / `:root`)
- [ ] Set `className` on `<html>` or `<body>` for font CSS variables
- [ ] Use semantic Tailwind classes (`bg-background`, `text-foreground`, …) in components
- [ ] Verify contrast on `card` and `muted` surfaces
- [ ] Auth and dashboard pages share the same tokens (no one-off login theme)

**Recommended phase:** Wire tokens and fonts in **Phase 3 — Dashboard shell** ([roadmap.md](roadmap.md)). Phases 1–2 may use unstyled or minimal UI until then.

---

## Out of scope (v1)

- Light mode / theme toggle
- Marketing layouts (hero gradients, full-bleed photography)
- Custom icon set — use simple SVG or a minimal icon library if needed
- Pixel-perfect parity with every corporate marketing section
