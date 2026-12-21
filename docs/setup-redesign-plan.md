# Setup flow redesign plan (security check to rules)

Date: 2026-12-21. Branch: `feat/setup-redesign` (cut from `main`).

Redesign the setup screens from the security check to the rules after the six-step reference
(`interview_setup_complete_6_step_flow.html`: Access, Voice, Photo, Verify, Role, Rules). Remove
the account navbar from those screens. Take the reference's layout, hierarchy, density and
interaction. Keep this app's brand, tokens, rules and data. Tailwind 4 and shadcn/ui (base-nova)
only: no new UI library.

## 1. Screen map

Every screen in the reference already exists in the app. Only the chrome and visual layer change,
plus a few interaction upgrades.

| Reference step | App route / stage                            | Files                                                                     |
| -------------- | -------------------------------------------- | ------------------------------------------------------------------------- |
| (none)         | `/setup/security`                            | `features/preflight/components/security-screen.tsx` (new chrome only)     |
| 1 Access       | `/setup/permissions`                         | `features/permissions/components/*`                                       |
| 2 Voice        | `/setup/identity`, stage `voice`             | `features/identity/components/voice-step.tsx`, `voice-deck.tsx`           |
| 3 Photo        | `/setup/identity`, stage `photo`             | `photo-step.tsx`, `camera-viewfinder.tsx`, `liveness-checks.tsx`          |
| 4 Verify       | `/setup/identity`, stage `result`            | `result-step.tsx`, `photo-comparison.tsx`, `verdict-header.tsx`           |
| 5 Role         | `/setup/role` (confirm/input/clarify/skills) | `features/role-selection/components/*`, `hooks/use-role-flow.ts`          |
| 6 Rules        | `/setup/rules`                               | `features/rules/components/*`                                             |
| Header chrome  | `routes/setup.tsx`                           | `features/setup/components/*` (new `setup-header.tsx`, `help-dialog.tsx`) |

## 2. What we take from the reference, and what we don't

| Reference                                                                         | Decision                                                                                                                                                                                                                                                                                          |
| --------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Window chrome with fake macOS traffic lights                                      | **Leave out.** The main window has a native frame. The header starts with the logo and "Interview setup".                                                                                                                                                                                         |
| Header: title, 6-step stepper, Help                                               | **Take.** It replaces `AccountBar` + `SetupStepsBar` from security through rules. See section 3 for the stepper.                                                                                                                                                                                  |
| Hardware pill "Cam · Mic · Screen" in the header                                  | **Take**, from steps after Access. It is built from the real `useDeviceCheck` and `screenAccessQuery` state, not a hard-coded "ready".                                                                                                                                                            |
| Three stacked permission rows with icon, live proof and action                    | **Take.** Replaces the two-column large preview plus list. The proof thumbnail is the real camera stream and the real `LevelMeter`.                                                                                                                                                               |
| "Allow all", "All devices ready", 3-segment readiness meter                       | **Take**, wired to the existing `requestAll` and counts.                                                                                                                                                                                                                                          |
| "Single display" badge                                                            | **Take only if** the preflight result already carries the display verdict; otherwise **leave out**. No new sentinel field.                                                                                                                                                                        |
| Camera/microphone dropdowns, "Test speaker"                                       | **Open decision D2.**                                                                                                                                                                                                                                                                             |
| Voice prompt card, play/status/waveform/timer bar, short warning                  | **Take.** Uses `useVoiceRecorder`, `VoicePlayback`, `VoiceWaveform`, `MIN_RECORDING_MS`. The "too short" warning becomes a `Notice`.                                                                                                                                                              |
| Record → review → "Submit sample" footer                                          | **Take.** Same flow as today's record + Continue, with clearer labels.                                                                                                                                                                                                                            |
| Photo: 4:3 viewport, corner brackets, framing pill                                | **Take.** The pill shows the live `useFaceWatch` framing state, not a fixed "Lighting good".                                                                                                                                                                                                      |
| 3-2-1 countdown, Cancel, "Press Space to capture"                                 | **Take.** At zero the countdown checks `canCapture` again. Space works only when no field, dialog or button has focus.                                                                                                                                                                            |
| "Instant capture" checkbox                                                        | **Leave out.** It is a setting nobody needs under pressure.                                                                                                                                                                                                                                       |
| Liveness head turns (not in the reference)                                        | **Keep.** It is a security control. It becomes a compact three-check row under the viewport.                                                                                                                                                                                                      |
| Verify-scan beam over the photo                                                   | **Leave out.** Decorative loop. The spinner in the button and the footer status show the check is running.                                                                                                                                                                                        |
| Side-by-side onboarding vs live photo with emblem; Matched pill; "Attempt n of 5" | **Take.** Attempts come from `PHOTO_ATTEMPTS - attemptsLeft`. Each failure reason shows its own tips (`identity.reason.*`).                                                                                                                                                                       |
| Support ticket "#VER-4821", "Contact support", Copy                               | **Leave out.** There is no support API. Invented data.                                                                                                                                                                                                                                            |
| Role: "previous role" card with skills chips                                      | **Take, renamed.** The app's role is the **assigned** role from the profile, so the copy says "Continue with your assigned role?".                                                                                                                                                                |
| Custom role: search field, example chips, 3 suggestions, skills drawer            | **Take on submit, not per keystroke.** `lookupRole` is a backend mutation, so it runs on Enter or **Find role**. While it runs, the skeleton shows three cards. Suggestions (`clarify`) and skills (`skills`) render inline under the field instead of as separate stages.                        |
| "Use _X_ as a custom role" without lookup                                         | **Leave out.** It would skip main's validation.                                                                                                                                                                                                                                                   |
| Rules: Do / Don't cards, summary strip, "Full proctoring rules" dialog            | **Take.** "Don't" is the real `STRIKE_RULES` list. "Do" is new copy. The strip and dialog show `rules.get` limits (strikes, held seconds, face in a row / total, disconnects), never hard-coded numbers.                                                                                          |
| Role · "~30 min" summary chip                                                     | **Take the role only.** No duration field exists.                                                                                                                                                                                                                                                 |
| "Proctored Interview Active" overlay                                              | **Leave out.** Main locks the machine and opens the interview window.                                                                                                                                                                                                                             |
| Help modal with Session ID                                                        | **Take the dialog, leave out the ID** (no such field). Content: real troubleshooting for camera, mic and screen, plus the emergency keys.                                                                                                                                                         |
| Black buttons, Inter, hex colours, 10–11px mono text, backdrop blur               | **Replace** with `primary` for the one forward action per screen (Continue, Submit sample, Verify photo, Start interview) and `text-primary` links. Use `outline`/`secondary` for Back, Retake and Re-record. Schibsted Grotesk, semantic tokens, nothing under 12px, `bg-scrim` instead of blur. |

Things we keep that the reference lacks: the emergency-keys note and the privacy consent on Rules,
the lock note under the checkbox, `GuardModal`, the practice banner, `DeviceRecovery`, the retake
confirmation for a verified photo, and the step guards in loaders.

## 3. Chrome: remove the navbar, add the setup header

The new `features/setup/components/setup-header.tsx` replaces `<AccountBar>` and `<SetupStepsBar>`
in `routes/setup.tsx` for every step except `language`, which is never shown while English is the
only language.

```
[logo] Interview setup     ① Check ─ ② Access ─ ③ Voice ─ ④ Photo ─ ⑤ Verify ─ ⑥ Role ─ ⑦ Rules     [● Cam·Mic·Screen] [? Help] [⚙ Display] [Exit setup]
```

- **Way out stays.** Without the account menu, **Exit setup** (ghost button) opens the existing
  `LeaveSetupDialog`. It still waits for the in-flight advance (`isStarting`) and opens with Stay
  focused. Required by "every way into lockdown has a way out".
- **Display settings stay.** `DisplayMenu` (reduce motion, text size) moves into the header as an
  icon button with an `aria-label`. These are accessibility settings, so they cannot go away.
- **Stepper.** `step-indicator.tsx` reads a new `SETUP_STAGES` list in `lib/setup-steps.ts` that
  splits `identity` into voice/photo/result. The identity stage on screen is UI state, so it
  lives in a small zustand store, `features/setup/stores/setup-stage.store.ts`
  (`{ identityStage }`). `IdentityScreen` sets the stage and resets it on unmount. A pure function
  `indicatorIndex(step, identityStage)` gets a unit test. At 960px only the current step shows its
  label (the `@container` rule we already use). At 1280px all labels show.
- The header and stepper never move during page transitions (`view-transition-name`, as the
  footer does today). The connector fill and check draw stay as they are.

## 4. Shared step layout (`SetupStep`)

These changes reach every screen, the security check included, so they land first.

- **Back moves to the footer's start**, as an `outline` button with a lucide `ArrowLeft`
  (`rtl:-scale-x-100`), as in the reference. `back` stays a prop. The `BackLink` above the title
  goes away in setup.
- New optional `aside` prop: the header's end slot for "Allow all", the framing pill, the
  Matched/attempt pills and the role summary.
- The footer stays sticky, full-bleed, `border-t bg-background`. Its order is: Back, then hint or
  status (`role="status"`), then actions. `error` keeps its place beside the buttons.
- The forward button gets a trailing `ArrowRight` with a 3px hover nudge: a CSS transform
  transition, nothing under reduced motion. `SetupContinue` takes it as default content.
- Titles keep `PageTitle` `step` and `SectionTitle`. The reference's 22px title is smaller than
  `text-step` (1.75rem). If it reads too large next to the reference, change the token once in
  `app.css` under a decision record, never with arbitrary sizes.
- New shadcn parts through the CLI only: `pnpm exec shadcn add badge input-group`. Live status pills
  (Matched, Recording, framing) use `Badge`. Static metadata gets no pill.

## 5. Screen by screen

**Security check.** New chrome and footer only. Content unchanged.

**Access (`permissions-screen.tsx`).** Three `PermissionCard`s in a `space-y-3` stack, each
`rounded-xl border bg-card`:

- icon well (`size-11 rounded-lg`, `bg-success-muted text-success` once allowed);
- name, description, and a "Live" / "Active" meta line;
- proof (`56×38` camera thumbnail, `LevelMeter`, or the screen icon);
- action: Allow, with a spinner while requesting; Try again when denied; an allowed mark when done.

A denial shows inside the card under a `border-destructive-border` divider, with the existing
`media-errors` copy. The header aside has **Allow all** (`secondary`), which becomes the
"All devices ready" badge. The footer shows a 3-segment meter and "2 of 3 allowed" as status.
Continue is primary. `DevicePreview`'s large preview goes away. `device-row.tsx` and
`screen-access-row.tsx` fold into `permission-card.tsx` plus one small file per proof.

**Voice (`voice-step.tsx`, `voice-deck.tsx`).**

- Title: "Record a voice sample".
- Prompt card: `bg-surface-tint`, turning `border-primary bg-brand-muted` while recording, with a
  Recording badge.
- One bar holds play/pause, the status dot and text, the waveform (seekable with `Slider` when a
  take exists, so it works from the keyboard) and the timer (`formatClock`).
- Footer: Back and the hint "Speak clearly at a normal pace". While recording: Start recording
  (primary), then Stop. After a take: Re-record (outline) and **Submit sample** (primary, with a
  spinner, then `CheckDraw`).

**Photo (`photo-step.tsx`, split under 300 lines).**

- Title: "Capture a live photo". The aside holds the framing badge.
- Viewport: `aspect-4/3`, as wide as the window height allows (keep the container-query sizing so
  960×640 needs no scroll). Corner brackets use `border-on-media/45`. The countdown pill uses
  `bg-scrim text-on-media`. The shutter flash stays.
- The liveness checks sit in a row under the viewport.
- Footer: Back, the "Press Space to capture" `Kbd` hint, Cancel (during the countdown), Capture
  photo (primary), or Retake plus **Verify photo** (primary, with a spinner).
- New `hooks/use-capture-countdown.ts`: one timeout chain, cleared when cancelled, unmounted, or
  when `canCapture` turns false.

**Verify (`result-step.tsx`).**

- Title: "Identity verified" or "We couldn't verify you". The aside holds the attempt badge and
  the Matched / Not matched badge.
- Two 4:3 `figure`s with captions and the emblem between them. `MatchMark` plays once per photo,
  as today.
- When the check fails: a tips strip built from the reason, and the countdown to the next try.
- Footer: Back, then Retake photo (outline, confirmed by `RetakeVerifiedDialog`) and Continue
  (primary). When the check fails: Retry photo (primary, disabled while the wait runs).

**Role (`role-screen.tsx`, `role-stages.tsx`, `skills-stage.tsx`).**

- _Confirm:_ a card with the "Assigned role" label, the role as `SectionTitle`, a separator and
  skill tags. Footer: Back, "Choose a different role" (outline), "Yes, continue" (primary).
- _Custom:_ an `InputGroup` with a search icon and a clear button, and example chips that fill the
  field and run the lookup. The space below keeps a fixed minimum height so the footer never
  jumps. It holds the 3-card skeleton while the lookup runs, then the suggestions as a 3-column
  `RadioGroup` of `RadioCard`s (arrow keys work), then a skills panel with toggle tags (kept /
  dropped, `aria-pressed`). The panel enters with a `Reveal` (opacity and 8px; no height
  animation).
- `use-role-flow.ts` keeps its stages. Only the view changes, so `clarify` and `skills` render
  inside the custom view. Footer: "Assigned role" back (only when one exists) and Continue
  (primary, disabled until a role and at least one skill are chosen).

**Rules (`rules-screen.tsx`, `rule-parts.tsx`).**

- Title: "Before you begin". The aside holds the role summary from `currentRoleQuery`.
- Do / Don't cards in two columns.
- Summary strip: "{strikes} serious violations end and submit the interview" · timer note, and a
  **Full proctoring rules** link (`text-primary`) that opens a shadcn `Dialog` with strikes,
  warnings and the limits grid, all from `rules.get`.
- The emergency-keys note and privacy consent stay on the page, under the strip.
- Footer: Back, the checkbox with its label and lock note, and **Start interview** (primary). While
  the box is unticked, the button uses `aria-disabled` and shows "Tick the box to start" in
  `role="status"` rather than doing nothing silently.

**Help dialog (`help-dialog.tsx`).** shadcn `Dialog`: camera/mic blocked (Windows privacy
settings), screen recording, extra displays, the emergency keys. It links out only through an
existing named target in `external-links.ts`, if one exists. No new link targets without a
decision.

## 6. Motion

- Route changes keep `usePageMotion` (`page-forward` / `page-back`). The identity stages keep
  `Swap` with direction.
- Permission cards stagger in once per visit (`Reveal`, 50ms apart, `useFirstTime`).
- Loops only for live state: the recording dot and live LEDs. They stop under reduced motion.
- Only `transform`, `opacity` and `clip-path`. Values come from `lib/motion.ts`. Travel is 12px or
  less. The reference's 340ms stage transition becomes `duration.page` (300ms).
- When an identity stage changes, focus moves to the new `h1` if the old focus was inside the
  stage that left (the same rule as page changes).

## 7. Code quality, bugs, leaks and security checklist

- **Media streams.** One `getUserMedia` per device per screen. Every hook stops its tracks in
  cleanup and when its device changes. The Access thumbnail releases the camera before identity
  opens it, because Windows cameras are often exclusive. Check this in `use-device-preview.ts`.
- **Audio.** `AudioContext.close()`, the worklet port closed, the VAD worker terminated, and
  `cancelAnimationFrame` for the waveform and meter on unmount.
- **Object URLs.** Revoke every `createObjectURL` for photo and voice takes, except the ones the
  takes store owns. This follows the pattern already in `photo-step.tsx`.
- **Timers and listeners.** Countdown, retry wait, the Space key handler and the help dialog: all
  cleared or removed in effect cleanup. No `setState` after unmount.
- **Double actions.** Every async button disables while pending (`SetupContinue pending`). Space
  does nothing during a countdown or a submit. Exit setup is disabled while the interview is
  starting.
- **Security.** No new IPC channel, no server text in the UI, no inline scripts or styles (the CSP
  is hash-based), no CDN fonts or Tailwind CDN from the reference, no new `MAIN_VITE_*`. The
  threat model is unchanged unless D2 adds device switching, in which case note it.
- **Lint rules the reference breaks.** Rewrite `ml-auto`, `left-1/2`, `text-right` and
  `-translate-x-1/2` as `ms-auto`, `start-1/2`, `text-end` and `rtl:` variants. Replace hex and
  arbitrary sizes with tokens. No class constants. Files stay under 300 lines.
- **Accessibility.**
  - The reference's `#8C93A0` hint text fails 4.5:1, so use `text-muted-foreground`.
  - Chips and the clear button need at least 24px targets.
  - Every icon-only button gets an `aria-label`.
  - Stepper: `aria-current="step"`.
  - Status changes go in `role="status"`, errors in `role="alert"`.
- **i18n.** All new copy goes in `locales/en/*.json`. Delete keys that are no longer used (`knip`
  does not catch locale keys, so grep for them). Run `pnpm check:locales`.

## 8. Order of work (one commit each)

1. `feat(renderer): replace the setup navbar with the setup header`: the header, stepper stages and
   store, help dialog, exit and display in the header. Add the `badge` and `input-group`
   components.
2. `feat(renderer): move setup back into the footer`: `SetupStep` back/aside/arrow changes; the
   security screen follows.
3. `feat(renderer): redesign the permissions step`.
4. `feat(renderer): redesign the voice sample stage`.
5. `feat(renderer): redesign the photo stage with a capture countdown`.
6. `feat(renderer): redesign the verification result`.
7. `feat(renderer): redesign role selection`.
8. `feat(renderer): redesign the rules step and policy dialog`.
9. `docs(docs): record the setup redesign`: decision 0021 (navbar removed from setup, exit and
   display moved into the header, stepper stages) and an index entry.

Each step ends with:

- `pnpm typecheck`
- `pnpm lint`
- `pnpm ui:drift`
- the unit tests it touches
- a look at 960×640 and 1280×800 under `pnpm dev`

The last step adds `pnpm knip`, `pnpm build` and the e2e setup specs. Their selectors move with
the copy: "Everything is allowed", "I have read and understand these rules", "Skills for …",
"These also end the interview".

## 9. Open decisions

- **D1. Stepper.** Show the security check as step 1 of 7 (recommended: the bar then matches every
  screen it sits on), or keep the reference's six steps with the security check unnumbered
  before them.
- **D2. Device pickers.** Add camera and microphone dropdowns on Access and Photo, plus "Test
  speaker". These are renderer-only (`enumerateDevices` and the existing `devices.store`, no
  backend) but are new features. Recommended: pickers yes, speaker test no.
