# 0018: Type scale, width tokens and one loading pattern

Date: 2026-12-12.

## Context

Headings came in about eight sizes. `PageTitle` used arbitrary values and each screen picked its
own `text-sm`, `text-base`, `text-lg`, `text-xl` or `text-2xl` for the same level of heading.
The written widths (setup `max-w-3xl`, signed-in `max-w-5xl`) no longer matched the code
(setup `4xl` under a `5xl` header, account `6xl`/`7xl`), so the setup header and its content
did not line up. Pending buttons used either `Spinner` or a raw `LoaderCircle`, and account
pages had their own pulsing `Block` next to shadcn's `Skeleton`.

## Decision

- Four type tokens in `app.css`, each with its line height, tracking and weight: `text-page`
  (2.125rem), `text-step` (1.75rem), `text-section` (1.25rem) and `text-label` (1rem).
  `PageTitle` uses the first two (`notice` uses `text-section`); everything below an `h1` uses
  `SectionTitle`, `section` for a page section or panel and `label` for a card or group.
- Width tokens: `max-w-setup` and `max-w-interview` (56rem), `max-w-account` (72rem, 80rem from
  the `3xl` breakpoint) and `max-w-workspace` (80rem, code questions and the interview bar).
  The setup header, step bar, content and footer share the same width and padding.
- A pending button shows `Spinner` before its label; a button that already has an icon swaps it
  for the spinner. Content pages load with `Skeleton` inside `Loading`, which carries the
  `role="status"` label.
- `PageTitle` and `SectionTitle` join classes with `clsx`: the class merger does not know the
  type tokens and would drop one next to a text colour. Teaching it through `cn/config` costs
  about 10 kB gzip on first load.

## Consequences

- Panel headings that were `text-2xl` are now 1.25rem, and small group headings that were
  `text-sm` are 1rem. The dark hero panels (the dashboard's interview card and the role steps)
  keep a step-sized heading through `SectionTitle size="step"`. The signed-in screenshot baselines change and are refreshed on Windows.
- Shadows stay on dialogs and menus only, radii stop at `rounded-xl`, and there are no accent
  stripes.
