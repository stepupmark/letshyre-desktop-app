# 0024: Panels instead of the stage, and a setup bar

Date: 2026-12-24. Replaces the stage, the room plan, the door and the score axis of
[0023](./0023-stage-and-type-scale.md), and the "no header" part of
[0021](./0021-setup-header-and-flow.md). The type scale, `font-figures`, the class merger and
light only stay. The plan is in [ui-redesign-2-plan.md](../ui-redesign-2-plan.md).

## Context

The stage split every page into two halves, and the drawings, large type and repeated progress made
the app look simpler than it is. Candidates also had no quick way out of setup.

## Decision

- **Panels:** one centred column on the grey canvas. Content sits in white panels (`Panel`,
  `PanelHeader`) with a 1px border and 16px between them. Only sign-in and forgot password keep
  the stage.
- **Bars:** the content of both bars lines up with the column under it, so there is space on both
  sides. The account bar has the display settings and the account menu, which holds every page link.
  The setup bar has the six steps, the display settings and Exit setup, which asks first.
- **Say it once:** no dashes, bars or drawings repeat a number the text already gives.
- **Security check:** every state uses the same layout: what is open, what to fix by hand, and the
  seven checks beside it. A blocked app shows its own icon, read by main from a path the sentinel
  reported. The renderer never sees the path.
- **Interview:** the side panel stays. The question header has the number, the type and the timer.
  Leave interview sits beside Next question and always asks. The coding question is stacked: the
  question on top, and it can be hidden, with the editor below. A written answer is
  guided to about 100 words: a message and a count, and since 2026-12-31 nothing is cut or held back.
  Voice recordings show no timer until 15 seconds before the limit.
- **Violations:** one dialog layout with an icon, the reason, and the strike count in words.
- **Score card:** a ring for the overall score, a bar for each communication score and question type,
  and the answers as rows that open.

## Consequences

- The strip of answers, the score history chart, the room plan, the voiceprint and the strike marks
  are gone.
- Two moments may still run past 300 ms: the photos meeting (600) and the score ring (800).
