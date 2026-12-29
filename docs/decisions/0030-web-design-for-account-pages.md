# 0030: The web design for the profile and scorecards

Date: 2026-12-29. Replaces the scorecard part of [0024](./0024-panels-and-setup-bar.md).

## Context

A candidate sees the same profile and scorecards here and in the web app, and the two looked like
different products. The web's versions are newer and were asked for here.

## Decision

- **Profile, scorecard list and scorecard** follow the web app's layout, wording and order: blue
  headings, icon tiles, tabs for the background, a summary card, then one section per topic.
- **The score at the end of an interview** uses the same parts, so there is one scorecard to keep up.
- **On these pages only**, results are small coloured badges, and the scorecard repeats the top
  strength and the first thing to work on from its full lists, as the web does.
- **Still ours:** the grey canvas with white cards, the type scale, the motion limits, our audio player,
  and correct answers shown only when the server allows it.
- **Documents** are listed by name. Their links stay in main, since nothing the renderer sends may be
  opened (docs/threat-model.md).
- **Experience** is years.months in the API: 1.10 is 1 year 10 months. It is written out in words,
  where the web shows "1.10 years".
- `LineTabs` and `SideSheet` are built on Base UI directly. shadcn's `tabs` and `sheet` make other files
  in `components/ui` fail `ui:drift`.

## Consequences

- The list no longer shows scores or the change since the last interview; they are one click away.
- A change to these pages on the web has to be copied here by hand.
