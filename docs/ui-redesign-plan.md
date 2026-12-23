# UI redesign plan: the stage

Date: 2026-12-23. Status: built, all eight phases. A real locked interview and a tier C
machine still have to be tried by hand (section 7).

Decided by the user: **light only, no dark theme**, **no score on Home**, **the typography is polished
as part of this work**, and **shadcn components come first**.

Covers Home, security check, permissions, identity (voice, photo, result), role, rules, the
interview window with every question type, violations, waiting screens and both scorecards.
Sign-in, forgot password, profile and the score cards list keep their layout, but get the type fixes.

## 1. What is wrong today

Taken from the committed screenshot baselines and the code. The violation dialog, code question,
photo result and submitting screens have no baseline, so those were judged from code only.

| Problem                                                                                                                                                              | Where                                        |
| -------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------- |
| Every setup step is the same column of grey rows. Nothing says you are getting closer to an interview.                                                               | all of setup                                 |
| Home leaves almost half of a 1080p window empty, and the interview has the same weight as "Check my computer".                                                       | `dashboard-screen.tsx`                       |
| The camera proof is 56×38px, too small to see yourself in.                                                                                                           | `device-proof.tsx`                           |
| How far the head has turned is measured three times a second, but the screen only shows a pill when it is done.                                                      | `photo-step.tsx` (`reach`)                   |
| Camera hints and the two-minute warning are inserted above the question, so the question jumps down while someone is typing.                                         | `interview-screen.tsx`                       |
| In a 960×640 window a written question scrolls the page. The header takes 65px of it.                                                                                | `interview-text-960` baseline                |
| The interview's sound wave is a fixed shape scaled by one level. The one in setup draws real samples.                                                                | `voice-wave.tsx`, `voice-waveform.tsx`       |
| A voice answer plays back in the browser's own audio bar, though the scorecard already has `AudioPlayer`.                                                            | `voice-recorder.tsx`                         |
| The header says "strikes", the warning says "violation 2 of 3". Same count, two names.                                                                               | `strike-count.tsx`, `violation-warning.tsx`  |
| The score, section scores and communication scores all run 0 to 100 but sit on three separate tracks, so they can't be compared.                                     | `components/scorecard/`                      |
| 14px is set 142 times and 12px 68 times. The recording consent, the strike limits and what Start does are all 12px.                                                  | `rules-screen.tsx` and most screens          |
| In a short question, words marked as important are lighter (600) than the text around them (700). Long questions are semibold throughout, so emphasis can't be seen. | `question-panel.tsx`, `question-content.tsx` |
| Clocks and decimals have holes in them: "41 : 15", "12 . 5". This font's tabular figures make `:` and `.` as wide as a digit.                                        | 35 uses of `tabular-nums`                    |
| The violation title asks for 20px but gets 16px with no line spacing. The class merger doesn't know the app's sizes, and also drops one that sits next to a colour.  | `violation-warning.tsx`, `lib/cn.ts`         |
| Running text is about 78 characters a line. 60 to 75 is comfortable.                                                                                                 | `max-w-prose`                                |
| The copy mixes 108 straight apostrophes with 14 curly ones.                                                                                                          | `i18n/locales/en`                            |

## 2. The idea

The app really does prepare a room: it clears the computer, turns on the camera, checks who you
are, then closes the door. The redesign shows that.

**One pale blue panel, the stage, sits at the start side of the window from the first setup step to
the end of the interview. It shows the state of your room. The white sheet beside it holds the
one thing to do now.** Sign-in already has this split in the same colours, so the app keeps one
skeleton from the first screen to the last question.

- In setup the stage fills up. Each step adds something real to it: a clear screen, your live
  camera, your voice, your matched photo, your role.
- When you start, the stage spreads over the whole window with the room plan at its centre. The
  interview window opens in the same colour with the same drawing, then uncovers your first
  question. Two windows read as one movement.
- In the interview the stage narrows and holds the camera, clock and strikes. The camera is where
  you first saw it in setup.

Two drawings support it, and each has a job in more than one place:

- **Room plan.** A drawing of the desk in blue lines, like an architect's plan: screen, second
  display, camera, you, phone, network. The security check marks what it found on it, the rules
  point at it, and a violation marks the part at fault. A candidate who read the rules recognises
  the warning at once.
- **Score ruler.** One 0 to 100 axis carries the overall score, every section and every
  communication score, with a line at the overall score running through all of them. You can see
  what pulled it up or down.

Everything else stays quiet: white sheet, hairlines, one blue action.

### Colour

Light everywhere. The web brand stays (decision 0013) and **no new colour is needed**: the stage is
`surface-tint`, the pale blue from sign-in, and the tokens below, all in `app.css` today, pass on it.
Measured contrast against `surface-tint` (`#edf2fa`):

| Token              | Hex       | Use on the stage                            | Contrast |
| ------------------ | --------- | ------------------------------------------- | -------- |
| `foreground`       | `#111111` | text                                        | 16.8     |
| `muted-foreground` | `#5c5c5c` | secondary text                              | 5.9      |
| `brand-text`       | `#1d5ce0` | links and blue text                         | 5.1      |
| `brand`            | `#266fff` | live lines in the room plan, focus (3:1)    | 3.9      |
| `input`            | `#868b94` | idle lines in the room plan, controls (3:1) | 3.05     |
| `success`          | `#0a7350` | passed                                      | 5.2      |
| `warning`          | `#9a5b00` | a strike, a problem                         | 4.8      |
| `destructive`      | `#c8291d` | the last strike                             | 4.9      |

White cards sit on the stage where a block needs to stand out. `primary` as text is only 4.4 there,
so blue text uses `brand-text`. `border` is almost invisible on it (1.1), so dividers use `brand/20`.

With pale surfaces, the character comes from the blue drawing, the large type and the live camera,
not from the background.

Two parts of the app are dark today and become light:

- **Code editor and code in questions.** The `code-*` tokens change: background `#f7f9fd`, line
  numbers `#edf2fa`, text `#16233a` (14.9), secondary text `#56647d` (5.3 or better), border
  `#868b94` (3.05 or better), selection `#c5d9ff` (text on it 11.0).
- **The camera's backdrop** before the first frame. `interview-panel` goes, and the empty frame is
  `surface-tint` with a camera outline. Labels move from on top of the picture to below it.

One dark thing stays: the plain black covers on your other displays during the interview. They
hide those screens, are part of the lockdown and aren't touched.

The panel never changes colour. On a strike only the strike block does. Camera strikes can be
wrong, and a whole red panel would punish someone who did nothing.

### Type

Schibsted Grotesk stays the only typeface (decision 0013). The polish is in how it is set: one clear
scale, larger reading text, three weights and proper numbers. Sizes were tried in the real font with
the app's own copy.

| Token                | Size       | Line height | Tracking | Weight             | For                                                                     |
| -------------------- | ---------- | ----------- | -------- | ------------------ | ----------------------------------------------------------------------- |
| `text-display` (new) | 34 to 52px | 1.1         | -0.025em | 600                | Home heading, the role on the stage, the last minute's clock, the score |
| `text-page`          | 34px       | 1.1         | -0.025em | 600                | titles of signed-in pages                                               |
| `text-step`          | 28px       | 1.25        | -0.02em  | 600, questions 500 | setup titles, short questions, the voice sentence                       |
| `text-heading`       | 22px       | 1.35        | -0.01em  | 600, questions 500 | medium questions                                                        |
| `text-section`       | 20px       | 1.3         | -0.01em  | 600                | panels, dialogs                                                         |
| `text-reading` (new) | 18px       | 1.55        | 0        | 400                | long questions, written answers                                         |
| `text-label`         | 16px       | 1.4         | 0        | 600                | cards, groups                                                           |
| `text-base`          | 16px       | 1.5         | 0        | 400                | **the default**: instructions, rules, consent, warnings, answer options |
| `text-code` (new)    | 15px       | 24px        | 0        | 400                | code, in the system's monospace font                                    |
| `text-sm`            | 14px       | 20px        | 0        | 400 or 500         | buttons, labels, statuses, notes                                        |
| `text-xs`            | 12px       | 16px        | 0.01em   | 500                | times, units and axis numbers only                                      |

- **`text-display` fits its panel**: `clamp(2.125rem, 13.5cqi, 3.25rem)`. "Representative", the
  widest role word tried, still fits on one line at 960px.
- **Three weights: 400, 500, 600.** The nine `font-bold` go. Questions are 500, so the words marked
  as important (600) stand out and a question doesn't look like a page title.
- **No sentence is under 14px**, and anything a candidate must read before acting or
  agreeing is 16px.
- **Small buttons are 14px too.** shadcn's `sm` and `xs` buttons are 12 to 13px, so the 21 we have use
  the default size, or `text-sm` where space is tight.
- **Numbers that change don't move, and have no holes.** A second `@font-face` on the same font file
  covers only the digits 0 to 9 with `tnum` on, used as `font-figures`. `:` and `.` keep their
  normal width. It replaces `tabular-nums`, adds no download and works in our Electron (Chromium
  156). A number that never changes, such as a date, uses normal figures.
- **Line length:** `max-w-prose` becomes 60ch, about 73 characters. `max-w-note` stays at about 64.
- **Line breaks:** headings balance and text avoids a lone last word, set once in the base styles.
  The 56 `text-pretty` classes go.
- **Alignment:** `text-box: trim-both cap alphabetic` on `display` and `step`, so the top of the
  stage's heading and the sheet's title line up.
- **Punctuation:** curly apostrophes and quotes and real ellipses in all copy. The voice sentence's
  opening quote hangs outside the text edge.
- At most five sizes on one screen. Arabic and Urdu get no tracking, because it breaks joined letters.

## 3. Motion

One test for every animation: **what just happened?** If nothing did, nothing moves. There are no
entrance fades on sections, no hover lifts, no floating shapes and no background movement.

| Motion            | What triggers it             | What moves                                                                                                 | Time         | Plays           |
| ----------------- | ---------------------------- | ---------------------------------------------------------------------------------------------------------- | ------------ | --------------- |
| Scan              | a scan is running            | a line crosses the screen in the room plan                                                                 | loop         | while it runs   |
| App closed        | main confirms the app closed | its window leaves the drawing, its row closes up                                                           | 180 ms       | once per app    |
| Shutter           | the camera's first frame     | the picture opens from the centre (`clip-path`)                                                            | 240 ms       | per stream      |
| Turn arcs         | each head reading            | an arc on each side fills as far as the head has turned                                                    | live         | while turning   |
| Voiceprint        | microphone samples           | bars from the real samples                                                                                 | live         | while recording |
| **Photos meet**   | main says the photos match   | the two photos slide together into one. If not, they stay apart                                            | 600 ms       | once per photo  |
| Added to the room | main accepts a step          | a tick draws in the stage's list                                                                           | 240 ms       | once per step   |
| **Door closes**   | main accepts Start interview | the stage spreads over the window, the room plan moves to the centre, then the first question is uncovered | 480 + 480 ms | once            |
| Strike            | main counts one              | the new strike mark fills, the room plan marks the part                                                    | 300 ms       | once            |
| Restrike ring     | the problem is still there   | a ring empties over the real 30 s                                                                          | live         | while it lasts  |
| **Score reveal**  | a score is first seen        | the marker runs along the ruler, the number counts with it                                                 | 800 ms       | once per score  |

- The three in bold are the moments worth remembering. Everything else stays under 300 ms.
- Between questions there is no page motion. The progress segment fills when the answer is
  accepted, and that is all.
- With reduced motion, each one shows its end state, with a 100 ms fade where something appears.
- Only `transform`, `opacity`, `clip-path` and SVG stroke length move. No canvas, WebGL, blur or
  gradient: the recorder and the vision worker need that GPU time.

## 4. Screens

### Home

```
┌ LetsHyre ────────────────────────────────── Display   (A) ▾ ┐
│ ┌ stage ───────────────────┬ sheet ───────────────────────┐ │
│ │ Welcome, Asha            │ Check my computer      [Run] │ │
│ │                          │ ┌ room plan ───────────────┐ │ │
│ │ Your Frontend Engineer   │ │ camera, microphone,      │ │ │
│ │ interview                │ │ screen, network          │ │ │
│ │ ▮▮▯ 2 of 3 left          │ └──────────────────────────┘ │ │
│ │                          │ What needs fixing, in full   │ │
│ │ [Take interview]         │ What passed, two columns     │ │
│ │ [Practice first]         │                              │ │
│ │                          │                              │ │
│ └──────────────────────────┴──────────────────────────────┘ │
└─────────────────────────────────────────────────────────────┘
```

- The same split as setup, so "Take interview" keeps the layout and changes what is in it. It also
  fills the height that is empty today.
- The interview leads. Practice sits under it, because it is the same decision.
- The room plan is neutral until the computer check runs, then marks each part good or bad.
- The role comes from `profileQuery`, which Home already loads.
- **No score, chart or score card link in the page.** Score cards stay where they are in the menu.
- Incomplete profile, no attempts left, offline and update banner states each get a layout.

### Setup frame

```
┌ stage, 38% (20 to 34rem) ─┬ sheet ──────────────────────────┐
│                           │ Title, 28px                     │
│   what this step shows    │ One line of help                │
│                           │                                 │
│                           │ the task                        │
│ Your room                 │                                 │
│ ✓ Computer clear          │                                 │
│ ✓ Camera and microphone   │                                 │
│ ● Voice sample            │ ─────────────────────────────── │
│   Photo, Role, Rules      │ status          Back  Continue  │
└───────────────────────────┴─────────────────────────────────┘
```

- "Your room" replaces the step counter and shows what is done and what is left. Screen readers
  still get "Step 2 of 6".
- The practice banner (65px on every step) becomes one line at the top of the stage.
- Below 48rem wide, or on a `cramped` window, the stage becomes a strip with the step name.

| Step         | On the stage                                                                                   | On the sheet                                                                                         |
| ------------ | ---------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------- |
| Security     | Room plan. Apps that must close appear as named windows on the screen and leave as they close. | Only what needs action. When clear: one line and the seven checks in two compact columns.            |
| Permissions  | Your camera, large. The screen and microphone parts light up once allowed.                     | Three rows, one action each. Blocked devices show how to fix it in the row.                          |
| Voice        | The voiceprint, full width. After a take it becomes the player.                                | The sentence in `text-step`, the largest thing on the sheet, and record.                             |
| Photo        | The camera with the turn arcs and the 3-2-1.                                                   | Turn left, turn right, face in frame, as three lines that tick off.                                  |
| Photo result | The two photos, joined or apart.                                                               | The verdict, the reason, what to change and tries left.                                              |
| Role         | The role in `text-display` with its skills. Updates as you pick or drop one.                   | Confirm, or search, matches and skills.                                                              |
| Rules        | Room plan with each rule's icon at the place it is about.                                      | Do and Don't with the same icons, the limits, the way out, consent and Start interview, all at 16px. |

The security scan reports once, at the end (`checking-list.tsx`). The screen shows one running
scan and never pretends each check finishes in turn.

### Interview

```
┌ stage, 16 to 22rem ┬ sheet ──────────────────────────────────┐
│ LetsHyre           │ ▮▮▮▯▯▯▯▯▯▯              Question 3 of 10 │
│ ┌ camera ────────┐ │ Multiple choice                          │
│ └────────────────┘ │ Question text                            │
│ hint, when needed  │                                          │
│ 41:15 left         │ A  option                                │
│ Strikes  ▯▯▯       │ B  option                                │
│ ● Recording        │ C  option                                │
│                    │ ──────────────────────────────────────── │
│ Leave interview    │ Draft saved               Next question  │
└────────────────────┴──────────────────────────────────────────┘
```

- The top header goes. Its contents move to the stage, which gives the question 65px back.
- Hints, the two-minute note and connection problems get a reserved place under the camera, where
  the candidate needs to look anyway. The question never moves. Nothing is drawn over the camera
  picture, as decided in 0020.
- "Leave interview" moves away from "Next question", so it can't be hit by mistake.
- Same `<video>` element at every width, so the stream is never reattached.
- The question's size follows its length, as today: `text-step` up to 100 characters, `text-heading`
  up to 240, then `text-reading`. A 600-character question grows by about 43px, less than the 65px
  the header gives back. Scorecards use the same steps, one size smaller.

| Question          | Layout                                                                                                                       |
| ----------------- | ---------------------------------------------------------------------------------------------------------------------------- |
| Multiple choice   | Options as one list with hairlines, not four boxes. The chosen one gets the blue fill.                                       |
| Choice about code | Code beside the options from 1280px, above them below that.                                                                  |
| Written           | The writing area takes the height that is left, in `text-reading`, about 73 characters a line. Counts sit in the footer.     |
| Code              | Question on the left, light editor to the window's edge on the right. Editing, paste blocking and typing stats don't change. |
| Voice             | Voiceprint across the sheet, time used of the limit, one round record button. Playback uses `AudioPlayer`.                   |

Loading the next question, sending, restoring after a crash, a failed draft backup and a missing
answer all have a designed state in this frame.

### Violations

| Level          | Counts?   | Where it shows                                                                         |
| -------------- | --------- | -------------------------------------------------------------------------------------- |
| Hint           | no        | Under the camera, 4 s, amber icon and text.                                            |
| Problem        | not yet   | Under the camera until fixed: offline, camera off, recording or scanner stopped.       |
| Strike         | yes       | Dialog. The strike block turns amber and stays amber.                                  |
| Last warning   | yes       | Same dialog, red: "One more strike ends your interview."                               |
| Identity check | own limit | Same dialog with the two-photo mark instead of the room plan.                          |
| Ended          |           | The stage closes over the window: why it ended, what was submitted, what happens next. |

```
┌──────────────────────────────────────────────────────────┐
│ ┌ room plan ────┐  Interview window lost focus            │
│ │ part at fault │  You clicked outside the interview.     │
│ │ marked        │  Keep this window in front.             │
│ └───────────────┘  Strike 2 of 3  ▮▮▯                     │
│ What we found: Slack, Chrome                              │
│ (ring) Still open. Counts again in 24 s                   │
│                        [I understand, return to interview] │
└──────────────────────────────────────────────────────────┘
```

- All 29 violation codes map to a part of the room plan. The map is typed
  (`satisfies Record<ViolationCode, RoomPart>`), so a new code fails the typecheck until it has one.
- When the problem goes away, the ring becomes a tick and the text says "Fixed".
- "Strike" everywhere. The copy gets one pass so no message accuses the candidate.
- Still a modal alert dialog, now shadcn's `alert-dialog`. Focus on the button, no shake, no flashing.

### Scorecards

```
┌ stage, full width ─────────────────────────────────────────┐
│ Frontend Engineer                0       40      70     100 │
│ 74                 Overall       ────────────────▲───────── │
│ Up 16 since Oct 28 Multiple choice ───────●──────┊          │
│                    Coding        ───────────●────┊          │
│                    Clarity       ────────────────┊──●       │
│ Answers  [1 ✓][2 ✕][3 –][4 –][5 –]                          │
└─────────────────────────────────────────────────────────────┘
  Top strength                  │ To work on
  Your answers, one column, with filters
```

- The answer strip is the overview and the way to jump. It replaces the counts and the jump list.
- Answers read as one document with hairlines between them. Right and wrong always carry an icon
  and a word, never colour alone.
- The interview window and the account page keep sharing one set of components. A null score,
  practice and "waiting to upload" have their own layouts without a ruler.

## 5. How it is built

No new libraries. The first load is 314.5 kB of a 325 kB budget (measured today), so there is no
room for one, and `motion` already covers this.

**Colour.** The stage uses the existing semantic tokens as they are, so buttons and text need no
special classes on it and `components/ui` stays untouched. Only the `code-*` values change, and
`interview-panel` is removed.

**Type.** The tokens and the digits font go in `app.css`. The class merger learns the sizes through its
own Vite plugin (`cn/vite`), which reads them from there. The 21 `components/ui` files import `cn`
directly, so an alias points them at the same build and they stay untouched. If the plugin doesn't
work out, `cn/config` does the same job for 5.8 kB more (tested; the budget has 10.5 kB left). A lint
rule then rejects `font-bold`, `tabular-nums` and sizes outside the scale. The font is preloaded, so a
window's first frame can't show Segoe UI.

**Components: shadcn first.** Every control starts from a shadcn component, added with its CLI and
composed or styled where it is used, never edited in `components/ui`. A control is hand-written only
when shadcn has nothing that fits, and the reason goes in a short comment beside it. A lint rule
rejects a bare `<button>`, `<input>`, `<select>`, `<textarea>` or `<table>` outside `components/ui`.

All 15 hand-written controls were checked. One has a reason to stay:

| Today                                                                                                       | Becomes                                                                                                                                      |
| ----------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------- |
| Seven text links: resend code, change email, remove data, reload photo, retry sending, load limits, privacy | `Button` with `variant="link"`                                                                                                               |
| `BackLink`                                                                                                  | `Button` with `variant="ghost"`; its shortcut stays                                                                                          |
| Answer options (`option-list.tsx`)                                                                          | `RadioGroup`, which brings its own arrow keys, so ours go. Still chosen by position, so two options with the same text never select together |
| Skills to keep or drop                                                                                      | `Toggle`                                                                                                                                     |
| Text size menu                                                                                              | `NativeSelect`                                                                                                                               |
| Written answer                                                                                              | `textarea` (to add). Paste blocking is passed in as props                                                                                    |
| Section score table and jump list                                                                           | the score ruler, which keeps "correct of total", and the answer strip, built from `Button`                                                   |
| Code editor's text box                                                                                      | **stays**: it shares one frame, scroll and focus ring with the line numbers                                                                  |

The violation, blocked-app and remove-data dialogs use `Dialog` with the alert behaviour set by hand.
They move to `alert-dialog` (to add). Both new components need only packages the app already has.
Our own components are for what shadcn doesn't have: the stage, room plan, voiceprint and score ruler.

New shared pieces:

```
components/stage/        stage.tsx, stage-layout.tsx (stage and sheet), room-list.tsx
components/room-plan/    room-plan.tsx (the SVG), room-parts.ts (checks, rules, codes to parts)
components/voiceprint.tsx      replaces voice-waveform.tsx and voice-wave.tsx
components/scorecard/    score-ruler.tsx, answer-strip.tsx
                         replace score-rail, score-metrics, score-meter and the large score scale
lib/motion.ts            the named motions in section 3
```

Changed:

- `SetupStep` gains a `stage` prop. The stage keeps one `view-transition-name`, so it stays still
  while its contents change.
- `interview-header.tsx` and `interview-rail.tsx` become `interview-stage.tsx`.
- Camera, recorder, vision, draft and answer hooks keep their behaviour. This is a change of
  markup around them.
- One line in main: the interview window's `backgroundColor` (`interview-window.ts`) goes from
  `#f7f8fa` to the stage's `#edf2fa`, so the colour doesn't shift between the windows. Lockdown code
  isn't touched.
- The interview's voice level moves from React state to a motion value, so the recorder stops
  re-rendering for every level.

**Rules that change**, recorded as decision 0023, which updates 0020 and 0021, plus `CLAUDE.md`
and `.ux-profile.md`:

1. Setup and the interview use the stage and sheet. The setup width and white-canvas rules go.
2. The interview header goes. The setup step counter becomes the room list.
3. Three named moments may run up to 800 ms. Today only the score reveal may.
4. The type scale in section 2 replaces today's. `text-display`, `text-reading` and `text-code` are
   new, 16px is the default and 12px is for times and units only.
5. Code is light. Decision 0020 made it always dark.
6. shadcn components come first, and a hand-written control needs a stated reason.

Everything else in both files stands, including the bans on gradients, glass, glows and pastel
pills.

## 6. Order of work

Each phase ends with the app working and could ship.

1. **Safety net.** Baselines for the states that have none. A Playwright spec sends made-up
   `interview.changed` views to a practice window, so every violation, waiting and score state can
   be photographed without locking the machine. Setup's blocked, mismatch and role-search states
   are added too.
2. **Foundation.** The type scale, digits font, class merger and punctuation, then the `code-*`
   values, `StageLayout`, `RoomPlan`, the motions and decision 0023. The type fixes reach every page,
   so they land first, on their own, where a slip is easy to see.
3. **Pilot, then stop.** Permissions, the multiple-choice question and the strike dialog, in the
   real app. These three test the stage, the room plan and the dialog. **You look at them running
   and approve or correct the direction before the rest is built.**
4. **Setup.** Security, voice, photo, photo result, role, rules, then the door.
5. **Interview.** The other question types, all violation levels, waiting, ended and leave.
6. **Scorecards.** Ruler and strip, in the interview window and the account page.
7. **Home.** Reuses the stage and the room plan.
8. **Final pass.** The controls on sign-in and in the display menu, section 7 in full, `ux-audit`, dead code and copy removed, baselines refreshed.

Each phase swaps the hand-written controls on its own screens. Phases 4, 6 and 7 touch different files and can run at the same time after the pilot.

## 7. Checks

For every phase:

```bash
pnpm typecheck
pnpm lint
pnpm knip
pnpm ui:drift
pnpm check:locales
pnpm build
```

plus the e2e specs for the screens it changed. 28 existing baselines change on purpose for
their layout, and phase 2 changes the rest for type. Each new one is looked at before it is accepted.

- **Nothing moves by itself:** `document.getAnimations()` is empty on every question at rest. This
  goes into the e2e spec, so stray animation can't come back.
- **Size:** 960×640, 1280×800, 1080p and 4K, and 200% text in the smallest window.
- **Type:** on every screen, no computed text size under 12px, no sentence under 14px, no weight over
  600 and no more than five sizes. Clocks keep their width from 11:11 to 44:44.
- **Controls:** arrow keys, Tab and Space on answer options, skills and dialogs work as they do today,
  and pasting into an answer is still blocked.
- **Access:** axe on every screen and dialog, including violations, which have no scan today.
  Keyboard only, both reduced-motion settings, Windows high contrast, right-to-left.
- **Load:** on a slow (tier C) machine, face-check times stay within 10% of today and the
  recording drops no more frames.
- **Memory:** 20 questions with three warnings: one live camera track, no detached `<video>`.
- **Real lockdown:** one full interview on Windows, watching the door for a flash. This locks the
  machine, so you choose when.

## 8. Risks

| Risk                                                                                                           | Answer                                                                                                                                        |
| -------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------- |
| Start is refused after the door has begun to close                                                             | It starts only after main accepts. If the interview then can't start, the failure shows on the stage.                                         |
| Pale blue and white look the same on a washed-out laptop screen                                                | A 1px line separates them, and nothing depends on telling the two apart. Judged in the pilot.                                                 |
| Rules is the tightest page: at 960px the sheet is about 595px wide, and its small text grows from 12px to 16px | The list scrolls and the footer with the tick box and Start stays pinned. Checked at 960×640 and at 200% text in phase 4.                     |
| Candidates find the warning drawing unclear                                                                    | The title and text say everything on their own. The drawing is hidden from screen readers.                                                    |
| Larger text pushes content off a small window                                                                  | Supporting notes stay at 14px, and the removed header, practice banner and step counter give height back. Every screen is checked at 960×640. |
| Tests break on moved copy                                                                                      | Button names and status lines the specs use stay the same, except "violation" becoming "strike".                                              |

## 9. Decisions

| Question             | Answer                                                      |
| -------------------- | ----------------------------------------------------------- |
| Dark or light stage  | Light. No dark theme anywhere in the interface.             |
| Latest score on Home | No.                                                         |
| White logo           | Not needed. The blue logo passes on the pale stage (5.0:1). |
| Typography           | Polished with the redesign. Same typeface.                  |
| Components           | shadcn first. Hand-written only for a stated reason.        |

All phases go on one branch, `feat/ui-redesign`.
