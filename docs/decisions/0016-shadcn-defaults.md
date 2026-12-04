# 0016: shadcn defaults on Base UI

Date: 2026-12-04.

## Context

`components/ui` was hand-written on radix-ui. The web apps use shadcn's base-nova style on Base UI,
CLI-owned and never edited (their ADR 0003), so the two products' controls looked and behaved
differently. base-nova's defaults also differ from this app's own standard: 32px buttons instead of
40px, a tinted destructive button instead of a solid one, and a blurred dialog backdrop, which
`.ux-profile.md` banned.

## Decision

- `components/ui` holds shadcn components exactly as the CLI writes them. `pnpm ui:drift` fails CI
  when one differs from the registry. Prettier and the app's local lint rules skip the folder.
- The defaults are accepted as they are, to match the web: compact buttons and inputs, the tinted
  destructive variant and the dialog's backdrop blur, which `.ux-profile.md` now allows.
- The app's own blocks move to `components/`: `notice`, `page-title`, `face-oval`, `score-scale`,
  `motion/`, and `radio-card`, now built from shadcn's `Field` and `RadioGroupItem`.
- Primary hover keeps AA through a CSS rule in `app.css`, as on the web.
- `cn` comes from shadcn's `cn` package; clsx, tailwind-merge and radix-ui are gone.
- The root tsconfig maps `@/` to the renderer so the CLI can resolve its aliases. Lint keeps main,
  preload and utility from using it.

## Consequences

- Screens are visibly denser; the screenshot snapshots were regenerated and axe still passes.
- The renderer's first load grew from 295 to 307 kB gzip, inside its 325 kB budget.
- Upgrading shadcn is `shadcn add <name> --overwrite` and a review, not a merge.
- `ui:drift` needs the shadcn registry over the network.
