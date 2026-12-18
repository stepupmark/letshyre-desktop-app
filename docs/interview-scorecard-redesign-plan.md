# Interview, violation and scorecard redesign plan

Date: 2026-12-18. Branch: `feat/ui-ux-improvements`.

Redesign the interview window (questions, between-question loading, submitting), the violation
warning, and both scorecards (end of interview, account report) after the two "juice" HTML
references. Take the references' layout, hierarchy and density. Keep this app's brand, tokens,
rules and data.

## 1. What we take from the references, and what we don't

The references were written for a different product and data model. Each part below either
maps to data and rules we already have, or is changed or left out.

| Reference                                                                    | Decision                                                                                                                                                                                                                                                         |
| ---------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Two columns: camera and question list left, question panel right             | **Take, without the list.** A sticky left rail with a larger camera preview, interview health and strikes. No question list.                                                                                                                                     |
| Question navigator you can click, and a **Previous** button                  | **Leave out** (your decision). Main serves one question at a time and answers are final (decision 0005). No question list, no Previous button, no way back to earlier questions. Progress stays as the segmented bar under "Question 3 of 10" in the header.     |
| Question titles ("Cache Invalidation Strategy")                              | **Leave out.** The API sends question text only. The heading is the type ("Multiple choice") and "Question 3 of 10".                                                                                                                                             |
| Header **Submit test** button                                                | **Leave out.** Submitting early skips questions. The last question's button submits, with the confirmation dialog we already have.                                                                                                                               |
| Code editor: language tabs, **Run tests**, test output                       | **Leave out** (as you asked). The backend takes plain text. We keep the guarded editor (paste blocked, typing stats, undo) and restyle it. No Monaco or CodeMirror: either would get round `guardedInputProps` and break the renderer's bundle budget.           |
| "All changes saved" in the footer                                            | **Take.** Wired to the draft save that `use-answer-draft` already does.                                                                                                                                                                                          |
| Skeleton and indeterminate bar between questions                             | **Change.** Spinner in the button right away. The panel becomes a skeleton only if the next question takes longer than 1 s (loaders rule). No looping progress bar. The interview window has no page motion.                                                     |
| Fake waveform, EQ bars, pulsing dots                                         | **Change.** The voice recorder's real `LevelMeter`, and a still recording dot. Something loops only while it shows a live state, and stops under reduced motion.                                                                                                 |
| Purple accent, black buttons, Inter, shadows                                 | **Replace** with `primary`, `brand`, `brand-text`, `brand-muted`, Schibsted Grotesk, depth from a 1px border.                                                                                                                                                    |
| `backdrop-filter` pills, gradient video scrim, pastel type and result badges | **Banned** (.ux-profile.md). Overlays on the camera use a solid `bg-scrim/70` with `text-on-media`. The type is plain eyebrow text. Results are an icon and a word in the band colour.                                                                           |
| Scorecard: avatar, name, "Completed in 38m 42s", **Passed**                  | **Change.** We have no pass mark or duration. The account report shows role, date and score band. The interview window shows the ending title. We don't make up "Passed".                                                                                        |
| Scorecard: Correct / **Partial** / Incorrect, points per question            | **Change.** `is_correct` is true, false or null, and there are no points. Stats are Correct, Incorrect, Not marked (typing and voice). Filters match these.                                                                                                      |
| Code card "3 / 4 test cases passed"                                          | **Leave out.** Read-only code block of the answer, and `feedback` when the server sends it.                                                                                                                                                                      |
| Audio card with player and speed control                                     | **Take on the account report**, built on the existing spoken-answer IPC: play or pause, a seek `Slider`, time, 1× / 1.5×. The interview window has no recording URLs (they never reach the renderer), so its voice cards say "Recorded" and point to the report. |
| Scorecard / Submitting / Loading switcher in the header                      | **Leave out.** It's a demo control. The submitting and loading states become the real screens.                                                                                                                                                                   |

## 2. Design direction

- **Canvas and cards:** `bg-background` canvas, `bg-card` panels with `border`, `rounded-xl` at
  most. One card level: the rail's sections sit on the canvas, divided by spacing and
  `Separator`, not cards inside cards.
- **Brand use:** `primary` for the main button, the chosen option's letter and focus. `brand`
  for fills without text: the header's progress bar, the score bar, the level meter.
  `brand-muted` with `brand-text` for the chosen option's background and the current step.
- **Type:** `PageTitle size="step"` is only on the pre-start and ending screens. In the window,
  the `h1` is "Question 3 of 10" (as today). The question text uses `text-label` and grows to
  `text-section` when the text is short.
- **Camera:** 4:3, `rounded-xl`, mirrored (`-scale-x-100`), with a solid scrim strip at the
  bottom saying "You · Camera on" in `text-on-media`. Under the window's minimum width it
  shrinks to the current thumbnail in the header.
- **Status colours:** `success`, `warning`, `destructive`, `band-*`, always with an icon and
  text, never colour alone.

### Layouts (checked at 960×640 and 1280×800)

```
Interview, at lg (1024px) and up
┌───────────────────────────────────────────────────────────────────────┐
│ LetsHyre · Question 3 of 10 · Practice   ● Recording  ⏱ 41:15  Display │  header, never moves
│ ▮▮▮▯▯▯▯▯▯▯ (segmented progress bar, as today)                           │
├────────────────┬──────────────────────────────────────────────────────┤
│ camera 4:3     │ MULTIPLE CHOICE                                       │
│ You · Camera on│ Question text…                                        │
│ ─────────────  │ ───────────────────────────────────────────────────── │
│ Health         │ (A) option   (B) option …  / textarea / editor / rec  │
│ ● Online       │                                                       │
│ ● Recording    │                                                       │
│ Strikes 1 of 3 │ ───────────────────────────────────────────────────── │
│ ▮▯▯            │ ✓ Draft saved                 Exit   [Next question →]│
└────────────────┴──────────────────────────────────────────────────────┘
Under lg: one column. The rail becomes one short row above the question: a small camera,
health and strike count. It's the same <video> element, so the stream is never reattached.
Code questions without options: the rail shrinks to 15rem and the panel splits question | editor
at xl, as today.
```

```
Scorecard, at lg and up
┌────────────────┬──────────────────────────────────────────────────────┐
│ Score 72       │ Your answers               [All 8][Correct][Incorrect]│
│ Strong band    │                                         [Not marked] │
│ ▮▮▮▮▮▮▮▯▯▯     │ ┌ Multiple choice · Question 1        ✓ Correct ───┐ │
│ 5 correct      │ │ question, options with your choice and the right │ │
│ 2 incorrect    │ │ one (only when the server allows)                │ │
│ 1 not marked   │ └──────────────────────────────────────────────────┘ │
│ ─────────────  │ ┌ Voice · Question 4                    Not marked ─┐ │
│ Jump to        │ │ ▶ ━━━━━━○───── 00:31 / 01:24  1×  · feedback     │ │
│ 1 ✓  2 ✕  3 –  │ └──────────────────────────────────────────────────┘ │
│ Strengths…     │ Communication, Insights (chapters, as today)          │
└────────────────┴──────────────────────────────────────────────────────┘
```

## 3. Architecture

### 3.1 One model for both scorecards

Today the interview window reads `@shared/interview` `Scorecard` (snake_case, from the answer
reply) and the account page reads `@shared/scorecard` `Scorecard` (parsed in main). Map both
into one renderer view model, so the components exist once:

- `src/renderer/app/components/scorecard/lib/score-report.ts`: the `ScoreReport` type and two
  pure mappers, `fromInterview(scorecard)` and `fromAccount(report)`. Questions get `number`,
  `kind`, `text`, `codeSnippet`, `options`, `answer`, `correctAnswer`, `isCorrect`, `feedback`,
  `hasAudio`, and a derived `result: "correct" | "incorrect" | "unmarked" | "unanswered"`.
  `correctAnswer` stays null unless `show_correct_answers` is true (N14).
- `score-report.test.ts`: result derivation, counts, the correct-answer gate, an empty
  breakdown, an interview that ended early. Scoring is on the list of things to test.

There are no IPC or main changes. The shapes main sends stay as they are.

### 3.2 Files

```
src/renderer/app/features/interview/components/
  interview-screen.tsx      split: Body and the layout only
  interview-header.tsx      new: title, progress text, recording, countdown, display menu
  interview-rail.tsx        new: camera, health, strikes (lg and up); no question list
  question-progress.tsx     new: the existing segmented bar, moved out of interview-screen
  question-panel.tsx        restyled; footer moves to question-footer.tsx
  question-footer.tsx       new: save state, status, exit, next or submit
  question-skeleton.tsx     new: shown after 1 s of "answering"
  option-list.tsx           restyled option cards; keyboard behaviour unchanged
  text-answer.tsx           word and character count, save state
  code-editor.tsx           restyled shell: toolbar (Tab moves focus, line:col, count)
  voice-recorder.tsx        restyled box around the existing LevelMeter and timer
  violation-warning.tsx     restyled (section 3.4); copy helpers unchanged
  submitting-screen.tsx     step list from real states
  score-screen.tsx          uses the shared scorecard layout
  score-parts.tsx           removed once the shared cards replace it

src/renderer/app/components/scorecard/
  score-layout.tsx          new: rail plus feed grid, sticky rail at lg
  score-rail.tsx            new: score, band, bar, counts, jump list
  answer-filter.tsx         new: ToggleGroup and the "Showing 3 of 8" status
  answer-card.tsx           new: shared frame (kind, number, result, text, snippet)
  answer-body.tsx           new: per kind: options, text, code, voice slot, feedback
  lib/score-report.ts       new, with its test
  lib/use-active-answer.ts  new: IntersectionObserver for the jump list
  score-summary / -metrics / -insights / -chapter   kept, restyled to fit the feed

src/renderer/app/features/account/components/
  scorecard-screen.tsx      uses the shared layout; passes the audio player into voice cards
  answers.tsx               reduced to the account-only audio player
  audio-player.tsx          new: built on <audio>, Slider, speed toggle
```

Every file stays under 300 lines. Features import each other only through `index.ts`. The
interview feature already exports `CodeBlock` and `QuestionContent`; the scorecard components
take the code block as a prop or move it into `components/` so `components/` doesn't import a
feature.

### 3.3 shadcn components and libraries

Add with the CLI and leave untouched (`pnpm ui:drift`):

```bash
pnpm exec shadcn add toggle-group slider progress tooltip
```

- `toggle-group`: scorecard filters, 1× / 1.5×.
- `slider`: seeking in the audio player.
- `progress`: the score bar and strike meter, if `Fill` doesn't cover them.
- `tooltip`: rail icons that have no text at narrower widths.

No new npm libraries. `motion` already does counts and reveals (`CountUp`, `Fill`, `Reveal`).
Syntax highlighting in read-only code blocks (Shiki) is possible later, but not part of this
work: it's a large bundle cost for a review screen.

### 3.4 Violation warning

It stays a modal `alertdialog` that the candidate can't dismiss by clicking outside. Main still
counts strikes; dismissing only hides the dialog.

- **Header:** an icon tile (`bg-destructive-muted text-destructive`, `TriangleAlert`, or
  `ShieldAlert` for an identity mismatch), the title, and a description that says what was seen
  and what to do.
- **What was detected:** apps as a bordered list, one per row, with an app icon (`AppWindow`),
  not a comma-separated string. Camera codes keep their sentence.
- **Strike meter:** "Strike 2 of 3" with segments (`Fill`, playing only the new segment once).
  At `of - 1` a destructive `Notice`: "One more and your interview is submitted".
- **Live state:** "Still detected · counts again in 8 s", or a drawn check with "Resolved",
  in `role="status"` (`LiveState`, kept).
- **No camera in the warning, no warning on the camera** (your decision). Camera strikes
  (`no_face`, `multiple_faces`, `phone`, `device`) use the same dialog as every other strike.
  The rail's camera preview carries no warning overlay.
- **Action:** "I understand", with focus on it when the dialog opens. If dismissing fails, an
  inline `role="alert"` (kept).
- **After dismissing:** the rail's strike block keeps the count and the last reason, in
  `text-warning` from strike 1 and `text-destructive` at `of - 1`. Health problems (offline,
  camera off, recording stopped, scanner down) show in the rail with icon and text, not as a
  dialog.
- **Motion:** this and time running out are the only things in the window allowed to draw the
  eye. The dialog uses shadcn's fade and scale. No shake, no looping pulse.

## 4. Memory and lifetime rules

The window runs for up to an hour with a camera, a recorder and a vision worker, so every
effect cleans up after itself:

- The rail uses the `cameraRef` from `useCameraVision`. No second camera stream. The rail's one
  `<video>` changes size with CSS at each width, so the element (and its `srcObject`) never
  remounts.
- Timers (`useCountdown`, the 1 s skeleton delay, the "saved" tick) are cleared in effect
  cleanups. The skeleton delay is keyed to `phase === "answering"`.
- `subscribe("interview.health")` returns its unsubscribe from the effect (as today).
- `use-active-answer` disconnects its `IntersectionObserver` and observes again only when the
  list of cards changes.
- The audio player pauses and drops `src` when it unmounts, revokes its object URL (as today),
  and pauses other players when one starts. Spoken-answer bytes are fetched only on Play.
- The voice recorder stops its tracks on unmount, and `listenForSpeech` closes its
  `AudioContext` when it stops. The restyle changes markup only and leaves those effects alone.
- No `useMemo`, `useCallback` or `memo` unless a profile asks for it.

**Check:** with the mock backend, go through 20 questions, open and dismiss 3 warnings, then
compare heap snapshots from question 2 and question 20. Look for detached `HTMLVideoElement` or
`HTMLAudioElement` nodes, a growing listener count, and more than one live video track
(`stream.getTracks()`).

## 5. Accessibility

- The `h1` is "Question N of M" and it names the window. A new question moves focus to the
  question heading only when the old focus went away (as today).
- The header's progress bar keeps its `progressbar` role and "2 of 10 answered" value text.
  The camera `video` is `aria-hidden` with a visible label next to it.
- Options remain a radio group: one tab stop, arrow keys. Targets are at least 24px.
- Save and health status sit in `role="status"`, announced when they change, not on every
  keystroke (the save text changes only on saved, saving after 1 s, or failed).
- Scorecard filters are a `ToggleGroup` with `aria-pressed`. "Showing 3 of 8 answers" is in
  `role="status"`. If a filter matches nothing, show a sentence and a "Show all" button.
- A jump-list link moves focus to the card's heading (`tabIndex={-1}`) and scrolls with
  `behavior` from reduced motion.
- The audio player has labelled Play and Pause, a slider with `aria-valuetext` "0:31 of 1:24",
  a speed control with `aria-pressed`, and works with Space, the arrow keys, Home and End.
- Contrast: check band text on `bg-card` and on its own tint, and `text-on-media` on the scrim.
  No text under 12px; the reference's 11px labels become `text-xs` (12px).
- Run axe on the interview window (each question kind), the violation dialog, the submitting
  screen and both scorecards.

## 6. Slices

Each slice builds, passes lint and typecheck, and is one commit (scopes `renderer`, `ui`,
`i18n`). Copy goes into `locales/en/*.json` as each slice needs it.

1. **Setup.** shadcn components (3.3). Dark editor tokens in `app.css`: `code`,
   `code-foreground`, `code-gutter`, `code-muted-foreground`, `code-border` and
   `code-selection`, with text at 4.5:1 and the focus ring at 3:1 on the code surface.
   Decision record `0020-interview-and-scorecard-layout.md` covering sections 1 and 7, added
   to the index.
2. **Interview shell.** `interview-header`, `interview-rail`, `question-progress`, the layout
   in `interview-screen`. The camera, strikes and health move into the rail at lg.
3. **Question panel.** Restyle the panel, `option-list`, `text-answer`, `code-editor` (toolbar,
   no run) and `voice-recorder`. `question-footer` with save state from `use-answer-draft`
   (expose `saving` alongside `saveFailed`).
4. **Waiting states.** `question-skeleton` after 1 s, `submitting-screen` as a step list from
   real states (answers sent, recording upload from `UploadStatus`, score ready).
5. **Violation warning.** Section 3.4, and the strike and health states in the rail.
6. **Scorecard model.** `score-report.ts` and its test.
7. **Scorecard components.** Layout, rail, filter, answer cards and bodies, active-answer hook,
   restyled summary, metrics and insights.
8. **Wire both scorecards.** `score-screen` (interview window) and `scorecard-screen`
   (account) with `audio-player`. Loading skeleton in the new layout. Remove `score-parts.tsx`
   and what `answers.tsx` no longer needs (`pnpm knip`).
9. **Check.** Section 8.

Slices 2 to 5 (interview) and 6 to 8 (scorecard) touch different files, so they can be built in
parallel and merged before slice 9.

## 7. Decisions

Decided 2026-12-18:

1. **Code editor:** dark. The editor shell, gutter and toolbar use the `code-*` tokens. The
   read-only code blocks in questions and scorecards use the same tokens, so code looks the
   same everywhere.
2. **Camera strikes:** no camera inside the warning dialog, and no warning drawn over the
   camera preview.
3. **Interview navigation:** no question list and no Previous button. Progress is the header
   bar only.

Still open, going ahead with the recommendation unless you say otherwise:

4. **Scorecard filters:** "Not marked" gets its own filter, so the counts add up.
5. **Rail at 960px:** below lg it becomes one short row above the question, with the same
   `<video>` element (slice 2). Hiding it would mean a second camera element in the header.
6. **Scorecard jump list:** decision 3 is read as the interview window only. The scorecard keeps
   its rail jump list, because there every answer is already on the page. Say so if it should
   go too.

## 8. Verification

```bash
pnpm typecheck
pnpm lint
pnpm knip
pnpm ui:drift
pnpm check:locales
pnpm vitest run src/renderer/app/components/scorecard/lib/score-report.test.ts
pnpm test:e2e tests/e2e/interview.spec.ts tests/e2e/screens.spec.ts tests/e2e/accessibility.spec.ts tests/e2e/account.spec.ts
```

- Update the screen snapshots in `tests/e2e/screens.spec.ts-snapshots` on purpose, after
  checking each one by eye at 960×640 and 1280×800.
- In `pnpm dev` with `pnpm mock:backend`: every question kind, a strike of each family, the
  final-warning strike, time running out, leaving mid-interview, practice mode, and both
  scorecards with and without `show_correct_answers`.
- Reduced motion on (Windows and the in-app setting): nothing moves, fades stay.
- The memory check in section 4.
- `vectorlab-ux-skills:ux-audit` before calling it done.

## 9. Not in this work

Running code, language choice, tests on code answers, question titles, points, pass marks,
partial credit, interview duration on the report, and going back to earlier questions. Each
needs backend data or a change to the interview rules first.
