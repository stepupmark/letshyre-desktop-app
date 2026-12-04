# 0013: The web apps' brand colours and typeface

Date: 2026-12-04.

## Context

The app carried v1's blue (`#0055ff`) and Inter. The web apps in `letshyre-frontends` moved to
`#266FFF` with a darker `#2266F5` for text-bearing fills, and to Schibsted Grotesk in every app
(their ADR 0023). A candidate goes from the site to the web app to this one and saw two products.

## Decision

- `brand` `#266FFF` for fills, rings and progress with no text on them. `primary` `#2266F5` for
  anything carrying white text, since `brand` with white text is under 4.5:1. `brand-text` and
  `brand-muted` for tinted text and backgrounds. Same values as the web.
- Primary hover is `primary` mixed with 12% black, as on the web.
- Status backgrounds are named `-muted` (`success-muted`, `band-strong-muted`, …), the web's word
  for them. The score bands stay; the web has no equivalent.
- Schibsted Grotesk Variable, self-hosted from `@fontsource-variable/schibsted-grotesk`.
- The grey `#f7f8fa` canvas, white cards and `0.75rem` radius stay. Long setup and interview
  screens read better with cards lifted off the page; the web apps are short pages on white.

## Consequences

- Schibsted covers Latin only, like the Inter subset before. Other scripts load their own font
  through `i18n/fonts.ts`. Its lightest weight is 400.
- Its tabular figures widen the full stop in list markers, so `::marker` resets
  `font-variant-numeric`.
- The screenshot test's snapshots were updated on purpose with this change.
