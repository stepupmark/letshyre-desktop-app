# 0020: Interview and scorecard layout

Date: 2026-12-18.

## Context

The interview window and both scorecards are being redesigned from two outside HTML
references. Those references assume a different product. You can jump between questions and go
back. Questions have titles and points, results can be partial, code runs against tests, and
the styling uses blur, gradients, shadows and pastel badges. Our interview is linear, answers
are final (decision 0005), the API sends none of that data, and .ux-profile.md bans that
styling.

## Decision

- **Interview window:** the header keeps "Question N of M", the segmented progress bar,
  recording state, countdown and display menu. At `lg` and up, a left rail holds a larger 4:3
  camera preview, interview health and strikes. Below `lg` the rail becomes one short row
  above the question. It keeps the same `<video>` element, so the camera stream is never
  reattached. There is no question list, no Previous button and no early submit.
- **Code answers:** a dark editor on fixed `code-*` colours that don't follow the theme. Text
  passes 4.5:1 and the brand focus ring 3:1. There is no run button, language choice or test
  output; the backend takes plain text. The guarded textarea stays, because a library editor
  would get around paste blocking and the typing stats.
- **Violations:** every strike, including camera strikes, uses the same modal alert dialog.
  There's no camera inside the dialog and no warning drawn over the camera preview. After the
  dialog is closed, the rail keeps the strike count.
- **Scorecards:** the end-of-interview and account scorecards share one view model and one set
  of components. Results are correct, incorrect, not marked or not answered. We don't show pass
  marks, points or partial credit, because the API doesn't send them.
- **Styling:** brand tokens, depth from a 1px border, a solid scrim on camera overlays, and
  results shown as an icon and text in the band colour. Things that loop are live indicators
  only.

## Consequences

Going back to earlier questions, question titles, points and running code all need backend
changes first. The plan is in `docs/archive/interview-scorecard-redesign-plan.md`.
