# UI redesign 2: implementation plan

Date: 2026-12-24. Status: built. The content of both bars lines up with
the page column, which came in after the mockups; see
[decision 0024](./decisions/0024-panels-and-setup-bar.md). Replaces the split layout and the room drawing from
[the first redesign](./ui-redesign-plan.md).

The mockups (`ui-redesign-2-mockups.html`, kept out of the repository for its size) have 48 frames in the app's own
typeface and colours, at 960×640, 1280×800 and 1920×1040. The portrait stands in for the live camera and the
profile photo.

**Not touched:** sign-in and forgot password. **Kept:** light only, no score on Home, brand blue, Schibsted Grotesk,
shadcn components first.

## 1. This round

| You asked for                                | What changes                                                                                                                                                           |
| -------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| A better steps bar                           | Six small circles. Finished steps show a tick, the current one opens into a pill with its name, the rest are numbers. A second option is drawn under it in the mockups |
| Links in the profile menu                    | Home, Score cards, Profile and Log out sit behind the photo at the top right. The middle of the bar is empty                                                           |
| Photo: smaller live view, wider profile side | At 1280 the live view goes from 672 to 568px and the profile side from 272 to 372px. The profile photo is larger                                                       |
| No frame over the face                       | The corners are gone, and so are the arcs beside the picture in today's app. One line of text says what to do                                                          |
| More space in the answer options             | Each option is its own card: 66px high, 12px apart, 32px under the question. The chosen one gets a full blue border and a light fill                                   |
| Leave interview beside Next question         | Both at the bottom right, 12px apart. Saved moves to the left. Leave always asks first and Stay is focused, so a wrong click is harmless                               |
| Security check with every violation          | One layout for all states: what is open, what to fix by hand, and the seven checks beside it. See section 3                                                            |
| More space in the violation dialogs          | 540px wide, 36px padding and 32px between the parts, with one icon and no drawing. See section 4                                                                       |
| Polish on all screens                        | More padding in panels and rows, one 40px button height, 72px action bars, and the same gaps everywhere                                                                |

## 2. Rules for every screen

**Say it once.** If the text says "2 of 3", no dashes or bars repeat it.

**Show state in words.** "Allowed", "Working", "Fixed", with one icon. No drawings, meters or patterns.

**Text sizes** follow the LetsHyre web app:

| Text                                    | Size        | Token                          |
| --------------------------------------- | ----------- | ------------------------------ |
| Page title                              | 24px        | `text-step`, down from 28px    |
| Question, timer                         | 22px        | `text-heading`                 |
| Sentence to read aloud, dialog title    | 20px        | `text-section`                 |
| Coding question, short / long           | 18px / 16px | `text-reading` / `text-base`   |
| Panel title, answer option              | 16px        | `text-label` / `text-base`     |
| Rows, buttons, body                     | 14px        | `text-sm`                      |
| Small note                              | 13px        | `text-note`, the only new size |
| Score number, the largest text anywhere | 32px        | `text-display`, down from 52px |

Sizes used by sign-in keep their values.

**Space.** 24px inside panels, 28px for the main one on a page, 16px between panels, 24px under a page title. At 960×640
these drop to 16 to 22px so a step still fits.

**One frame.** Grey canvas, white panels, 1px borders, one level, no shadows except dialogs and menus. Setup is one 960px
column, account pages 1040px. In the interview the header, question and footer share one centred column.

**Colour means something.** Blue is the action or the choice, green is fine, amber needs attention, red blocks. Borders
are grey all round, or blue all round for a choice. Never on one side.

## 3. Security check: every state

The page keeps one layout, so only its content changes. The title says how many things are left.

| State          | What the candidate sees                                                                                                                                                            |
| -------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Checking       | The seven checks, and why each one matters. They tick off together when the check ends                                                                                             |
| Apps are open  | "Open now": icon, name, what it is, Close, and Close all. Browsers, meeting apps, screen recorders, remote access and AI assistants                                                |
| Hidden tools   | The same rows: hidden overlay, hidden window, automation tool, renamed app, suspicious window, virtual audio                                                                       |
| Fix by hand    | "Fix these yourself", one instruction per row: second screen, duplicated screen, virtual display, wireless casting, virtual camera, remote session, virtual machine                |
| Closing        | Each row shows Closing or Closed. If an app won't close, the reason and the next step sit under it: still shutting down, needs administrator rights, keeps reopening, or it failed |
| Confirm        | "Close these 3 apps?" with the list, because unsaved work is lost. Cancel is focused                                                                                               |
| Didn't finish  | "1 check didn't finish". Not red, because nothing is wrong yet                                                                                                                     |
| All clear      | "Your computer is ready". Advice that never blocks sits under it: battery, free space, a virtual camera that is installed but off                                                  |
| Later in setup | The same rows in a dialog when an app opens or a screen is plugged in after the check, with Check again and Leave setup                                                            |

What counts as a problem doesn't change, only how it is shown.

## 4. Violations during the interview

Every strike uses one dialog, in this order: what happened, what to do, whether it is fixed, the strike count, one button.

- The mockups show six examples and a list of all 26 messages, in today's wording. They cover the 29 rule codes and the
  identity check.
- Amber for a strike, red only when the next one ends the interview.
- "Counts again in 24 s" stays, so nobody is surprised by a second strike.
- Reminders that don't count, such as "Look at the screen", and connection problems stay in the side panel.
- "Interview ended" gives the reason, then the same three submitting steps as a normal finish.

**One correction to the Rules page.** Today it says a blocked app counts as a strike. In the code, a blocked app, an AI
assistant, a remote session or a virtual machine ends the interview at once when a second scan confirms it, unless the
server sends a softer rule. The new line says so: "Breaking a rule adds a strike, and 3 strikes end the interview. Opening
a blocked app can end it at once." The full rules dialog gets the same fix.

## 5. The rest, as agreed before

| Screen          | What it shows                                                                                                                                                     |
| --------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Home            | Your interview, this computer, practice run                                                                                                                       |
| Devices         | Three plain rows with the device picker and Allowed. No camera view, no sound bars                                                                                |
| Voice           | The sentence and one button that goes from record to stop to play. No bars or patterns                                                                            |
| Photo result    | Both photos. Matched: Retake and Listen. Not matched: three things to change, and the tries left                                                                  |
| Role            | Both choices on one page. "A different role" opens in place                                                                                                       |
| Rules           | Do and Don't, four short lines each, then the sentence in section 4                                                                                               |
| Question header | "Question 2 of 10", the type, and a highlighted timer. Amber from 2 minutes, red from 1 minute                                                                    |
| Coding          | Question on top at full width, editor below. Hide question folds it away. The page scrolls once at most; only a very wide line of code scrolls inside the editor  |
| Written answer  | "Up to 100 words" and a count. Typing is never blocked. Past 100, Next waits until it is shorter. If time runs out, everything typed is sent                      |
| Voice answer    | One button, no timer on the recording. The interview clock stays, because that time still runs. A line of text warns in the last 15 seconds of the 3-minute limit |
| Submitting      | One panel with three steps                                                                                                                                        |
| Score cards     | The latest interview, then earlier ones as a list                                                                                                                 |
| Score card      | Score, change, top strength, what to work on, then the details and the answers                                                                                    |
| Profile         | Same content, smaller type, tidier groups                                                                                                                         |

**To confirm with whoever owns scoring:** the AI must not mark a written answer down for being short.

## 6. Motion

Few and short, on the existing timings. "Reduce motion" keeps the fades and drops the movement.

- Next step: the finished circle draws its tick and the pill opens on the next one. The page moves 8px.
- Security check: an app that closes leaves the list and the rows below move up. The seven ticks draw together.
- Choosing an option: the border and fill change colour. Nothing moves.
- Recording: a soft pulse around the button while it's live. Nothing else loops.
- Photo match: the two photos meet once. Score: the ring fills once.

The "door" animation into the interview goes, because the panel it grew from is gone. A fade replaces it.

## 7. Code changes

- **Setup frame:** a new `SetupBar` with a `StepTrack` list (`aria-current="step"`). The route gives the step, and Voice
  and Photo count separately. `SetupStep` keeps its status, error and action props and loses `stage`.
- **Account bar:** already has the menu and no links, so only its spacing and the name beside the photo change.
- **Security check:** `IssuePanel` splits into the open apps and the things to fix by hand. A new `CheckList` shows the
  seven checks. `buildIssues` and its tests stay as they are, and `GuardModal` uses the same rows.
- **App icons:** main adds a small icon to each app in the scan and the strike. The program's path stays in main. An app
  without one gets a plain icon. `docs/threat-model.md` gets a line about it.
- **Photo:** `CameraViewfinder` loses the turn arcs. A new side panel holds the profile photo, with its loading, failed
  and missing states, and the three checks.
- **Interview:** `OptionList` stays a radio group and only changes its look. Leave moves into `QuestionFooter`. New
  `QuestionHeader`. `QuestionPanel` becomes one stacked layout. The word limit is a small tested helper.
- **Violations:** `ViolationWarning` loses the drawing and the dashes. A typed map gives each of the 29 codes its icon,
  so a new code can't be added without one.
- **Camera:** in the interview the `<video>` stays mounted, because the proctoring checks read from it.
- **Removed:** `RoomPlan`, `RoomList`, `StageSlot`, `SetupDoor`, `Voiceprint`, `StrikeMarks`, `AttemptTracker`,
  `QuestionProgress`, `ScoreRuler`, `AnswerStrip`, `MiniScale`, `ScoreHistory`. `StageLayout` stays for sign-in.
- **Docs:** decision 0024, and the styling and motion rules in `CLAUDE.md` and `.ux-profile.md`. It also replaces the
  part of decision 0021 that removed the setup bar.

Detection, strikes, lockdown, recording, timing and submitting don't change.

## 8. Phases

All on `feat/ui-redesign`, with commits after each phase. Nothing is pushed.

| Phase | Work                                                                                                                 | Done when                                                            |
| ----- | -------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------- |
| 1     | Type sizes, spacing, `Panel`, steps bar, action bar, account bar. Find the setup freeze (section 9)                  | Sign-in and forgot-password screenshots are identical to today's     |
| 2     | Home, and the security check with all its states and app icons. **Then I stop for your review in the running app**   | You have approved both                                               |
| 3     | Devices, Voice, Photo and its two results                                                                            | Setup and accessibility tests pass for these steps                   |
| 4     | Role, Rules, and the fade into the interview                                                                         | Setup runs from start to finish                                      |
| 5     | Interview: header, options, coding, written and voice answers, footer, side panel                                    | The practice run passes                                              |
| 6     | Violations: the strike dialog for every code, reminders, leave, ended and submitting screens                         | Every message is checked on screen; you approve one full locked test |
| 7     | Score card, Score cards, Profile, language, waiting and error screens. Remove old parts, copy and tests; update docs | Account tests, typecheck, lint, `knip`, `ui:drift` and locales pass  |

**Tests:** I run only the files a phase touches. New tests are limited to four things that can hurt a candidate: the
word count, everything typed being sent when time runs out, a program's path never reaching the renderer, and an app
without an icon still being closable. Tests for removed parts go with them.

## 9. Risks

- **Setup sometimes stops drawing.** In the last round the setup window froze now and then in tests, and I haven't found
  the cause. Phase 1 looks for it first.
- **Leave next to Next.** It is easier to hit by mistake there. The confirmation stays and opens with Stay focused.
- **No camera or sound preview in Devices.** A covered camera now shows up at Photo, and a silent microphone at Voice,
  which already refuses a recording with no sound. Both are one step later than today.
- **App icons.** Reading them worked for Chrome, Edge and VS Code. Store apps and macOS are untested; the plain icon
  covers them.
- **Start-up size.** The first load is at 317.7 of 325 kB. More is removed than added, and the build fails if it grows
  past the limit.
- **Small windows.** At 960×640 two security states scroll a little: six hidden tools, and five apps with several closing
  errors. The action bar stays in view.
