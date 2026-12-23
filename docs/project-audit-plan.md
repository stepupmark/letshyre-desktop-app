# Project audit and implementation plan

Date: 2026-12-21. Branch `feat/setup-redesign` at 9f85884 (35 commits ahead of `main`), about
31,600 lines in `src`.

This pass sits on top of `audit-plan.md`, `archive/refactor-plan.md`, `memory-security-audit.md`,
`archive/account-pages-audit.md` and `archive/anti-slop-audit.md`. Their findings are not repeated. It covers what
they could not: the setup redesign on this branch, device and window fit, and what is still
unverified across all of them.

Each finding is marked **Read** (follows from the code cited) or **Lab** (the code allows it, and a
real machine has to confirm it). Severity follows `audit-plan.md`: Critical, High, Medium, Low.

## 1. Where the project stands

Automated checks on this branch, run 2026-12-21:

| Check                                          | Result                                             |
| ---------------------------------------------- | -------------------------------------------------- |
| `pnpm typecheck`                               | Pass                                               |
| `pnpm lint`                                    | Pass (oxlint, `--deny-warnings`)                   |
| `pnpm knip`                                    | Pass                                               |
| `pnpm format:check`                            | Pass                                               |
| `pnpm test`                                    | Pass: 147 tests in 51 files                        |
| `pnpm check:locales`                           | Each of the 18 other languages is missing 521 keys |
| `pnpm ui:drift`, `pnpm build`, `pnpm test:e2e` | Not run in this pass                               |

The code is in good shape. Electron hardening, IPC, storage and the interview pipeline were read
in earlier audits and hold. The biggest risk is not a bug in the code: **every phase of
`audit-plan.md` (0 to 11) is "in code, not yet run on a device", and macOS has never been run.**
Most of what can still go wrong for a candidate will show up only on real hardware.

## 2. Findings

### 2.1 Setup redesign (this branch): fix before merging to `main`

| #   | Sev    | How  | Where                                                                                                                                             | Finding                                                                                                                                                                                                                                                                                                       | Fix                                                                                                                                                                                                   |
| --- | ------ | ---- | ------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| S1  | High   | Read | `.env.development` (uncommitted)                                                                                                                  | The working copy points dev builds at the production API (`https://api.letshyre.ai`) and the AI host at `https://ai.letshyre.com`, a different domain from the API. If it is committed, every `pnpm dev` runs against production with the mock's test accounts.                                               | Revert the file. Put a personal override in `.env.development.local`, which `.gitignore` already ignores. Check that the AI host's domain is intended.                                                |
| S2  | Medium | Read | `identity/components/photo-comparison.tsx:36-37`, `match-mark.tsx:46-47,71`, `result-step.tsx:76`, `role-screen.tsx:26`, `permission-card.tsx:85` | The verify-result motion breaks the 300 ms rule: 400 and 480 ms tweens, delays of up to 500 ms, and raw numbers instead of `lib/motion.ts`. The candidate waits about 1 s before the verdict settles.                                                                                                         | Use `duration.*` and `easeOut` from `lib/motion.ts`, with a total of 300 ms or less. If the match reveal is meant to be a "moment" like the score, say so in decision 0021 and use `duration.moment`. |
| S3  | Medium | Lab  | `permissions/hooks/use-device-check.ts:31`, `use-media-devices.ts:4`, `device-picker.tsx:31`                                                      | The microphone picker can show the wrong device. With no device chosen, Chromium on Windows reports `deviceId: "default"` for the opened track. That id is stored, but the picker filters out `default`, so the `<select>` matches no option and shows the first microphone, which may not be the one in use. | Resolve `default` to the real device through `groupId`, or keep the alias as an option labelled "System default (name)".                                                                              |
| S4  | Medium | Read | `tests/e2e/screens.spec.ts-snapshots/`                                                                                                            | No screenshot covers a setup screen. The snapshots cover dashboard, forgot password, profile and score card only, and were last updated before the redesign (2026-12-18). The redesign has no visual regression guard.                                                                                        | Add security, permissions, voice, photo (fake camera), result, role and rules at 960×640 and 1280×800.                                                                                                |
| S5  | Low    | Read | `permissions/hooks/use-device-preview.ts`                                                                                                         | The Access camera preview does not watch the track's `ended` event. Unplug the camera and the preview freezes while the card still says "Allowed".                                                                                                                                                            | On `ended`, set the error to `perm.errorNotFound` so the card shows Try again.                                                                                                                        |
| S6  | Low    | Read | `setup/components/setup-step.tsx` footer                                                                                                          | The footer restyles every `Button` through nine descendant selectors (`[&_[data-slot=button]]:h-10`, `.bg-background`, `.bg-primary`, `:active` scale). It depends on shadcn's internal class names, so a registry update can silently break it. `scale-[0.982]` is repeated in `role-search.tsx`.            | Put the footer sizing on `SetupContinue` and `SetupBackButton`, which already exist, and add a `press` utility in `app.css` for the 0.982 scale.                                                      |
| S7  | Low    | Read | `setup/stores/identity-stage.store.ts`                                                                                                            | The identity stage is never reset when the identity page unmounts. Going back into identity from role briefly shows the old stage in the step counter.                                                                                                                                                        | Reset it to `null` in the identity page's cleanup.                                                                                                                                                    |
| S8  | Low    | Read | `rules/components/rules-screen.tsx`                                                                                                               | If `rules.get` fails, the strip says the limits will show later but offers no retry. The privacy link does nothing when `MAIN_VITE_PRIVACY_URL` is unset (known from audit phase 10).                                                                                                                         | Add a retry link. Hide the privacy link when main reports that no URL was configured.                                                                                                                 |

Checked and fine: the role picker's quick re-pick. Main's `lookupSequence` rejects a stale reply,
and `role.choose` accepts only main's own last lookup (`setup.handlers.ts:211-233`). Media streams,
object URLs, timers and the Space and Alt+Left handlers are all cleaned up.

### 2.2 Device compatibility

| #   | Sev      | How       | Where                                                                            | Finding                                                                                                                                                                                                                                                                                                                                                    | Fix                                                                                                                                                                                                             |
| --- | -------- | --------- | -------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| D1  | High     | Read, Lab | `main/windows/setup-window.ts:27-30`                                             | The setup window opens at 1200×800 with a 960×640 minimum and is never fitted to the display. On a 1366×768 laptop the work area is about 728 px tall. At 125% scaling on 1280×720 or 1366×768 it is about 540 to 580 px, below the minimum. The sticky footer with Continue ends up off screen, and the candidate is stuck unless they think to maximise. | Size from `screen.getDisplayNearestPoint(...).workArea`: open maximised when the work area is under 1200×800, and lower the minimum to fit. Add an e2e run at 1024×576.                                         |
| D2  | Medium   | Lab       | `shared/display/text-size.ts`, `main/platform/text-size.ts`                      | Text size works as a zoom of up to 2×. At the 960×640 minimum, "larger" (1.3) leaves 738×492 CSS px and "double" leaves 480×320. Layouts are checked only at zoom 1. The role cards, the two rules columns and the interview grid are likely to overflow.                                                                                                  | Check each screen at zoom 1.3 and 2. Fall back to single columns using container queries or the existing `short` and `cramped` variants. Cap the zoom when the window is too small, and tell the candidate why. |
| D3  | Critical | Lab       | all of `audit-plan.md` phases 0–11                                               | No phase has been run on a device: lockdown and release, sentinel scans, displays and Miracast ids, camera and vision thresholds, recording and upload resume. macOS (phase 8) has never been run. Windows ARM64 is built (`electron-builder.yml:44`) but koffi on ARM64 is untested.                                                                      | A lab sprint (phase L below).                                                                                                                                                                                   |
| D4  | Medium   | Read      | `main/recording/screen-recorder.ts:251`, `dashboard/components/checkup-card.tsx` | There is no readiness check for power or disk. A laptop on low battery can die mid-interview, and the recording keeps up to about 110 MB on disk, but free space is only journaled once recording has started. "Check my computer" covers uplink, speed, camera, microphone and screen only.                                                               | Add Power (`powerMonitor.isOnBatteryPower()`, plus `navigator.getBattery()` for the level) and Free space (`statfs`, warn under 1 GB) to the checkup, and as notices on the security step. No backend needed.   |

### 2.3 Code quality and docs

| #   | Sev | Finding                                                                                                                                                                                                             | Fix                                                                                                                                               |
| --- | --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------- |
| Q1  | Low | The 18 non-English locale files are about 95% empty (521 keys missing each) and ship nowhere. Every copy change touches all 18 (this branch did).                                                                   | Delete them until translation is funded, or freeze them. Keep the RTL lint and the `check:locales` script for when they return. Needs a decision. |
| Q2  | Low | `recording/lib/compositor.ts` is at exactly 300 lines, the lint limit. `scorecards-screen.tsx` (268) and `preflight/components/issue-panel.tsx` (261) are close behind. The next fix to any of them will trip lint. | Split them now. For example, move the compositor's microphone reopen and `devicechange` handling into their own module.                           |
| Q3  | Low | Five ad-hoc reading widths (`max-w-[52ch]`, `60ch`, `62ch`, `68ch`, `72ch`). The upload progress animates `width` (`upload-status.tsx:36`), against the motion rules.                                               | One `--container-prose` token. Draw the progress with `scaleX` on a bar, or drop the transition.                                                  |
| Q4  | Low | `.ux-profile.md` says setup uses `max-w-account` and lists `PageTitle` without `heading`. CLAUDE.md says `max-w-setup` and has `heading`. The UI skills read the profile first, so they will pick the wrong width.  | Bring `.ux-profile.md` in line with CLAUDE.md and decision 0021.                                                                                  |

## 3. New features (proposals, need a product decision)

CLAUDE.md says not to invent features, so these are proposals only. Each is grounded in a finding
above or in an open item from an earlier audit.

| #   | Feature                                                                                                                | Why                                                                                              | Size            | Depends on                         |
| --- | ---------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------ | --------------- | ---------------------------------- |
| F1  | Power and free-space readiness checks                                                                                  | D4                                                                                               | 1–2 days        | Nothing                            |
| F2  | Small-screen fit (window sizing and a zoom cap)                                                                        | D1, D2                                                                                           | 2 days          | Nothing                            |
| F3  | Separate, explicit consent for face and voice processing before identity, instead of one rules checkbox                | Biometric-consent laws (GDPR art. 9, India DPDP, Illinois BIPA) usually want this. A legal call. | 1–2 days client | Legal sign-off, a privacy URL      |
| F4  | Setup drop-off reporting: which step candidates leave or fail at, from the journal                                     | Support and product can see where candidates get stuck                                           | 1 day client    | Events endpoint (audit B1/phase 9) |
| F5  | Ship the backend-blocked items already in code: heartbeat, idempotency keys, forced-update gate (B6), signed blocklist | Listed open in `audit-plan.md` phase 9                                                           | Backend         | Backend team                       |

The speaker test was considered and rejected in the setup redesign (D2 in
`archive/setup-redesign-plan.md`), so it is not proposed again.

## 4. Implementation plan

Ordered by risk to a candidate. One commit per step, in the repo's Conventional Commit style. Each
step runs `pnpm typecheck`, `pnpm lint` and only the tests it touches.

### Phase A: finish the setup branch (1.5–2 days, before merging to `main`)

1. Revert `.env.development` (S1).
2. `fix(renderer)`: motion on the verify result and role screen moved to `lib/motion.ts` tokens
   (S2).
3. `fix(renderer)`: resolve the default microphone in the picker (S3); watch the preview track's
   `ended` event (S5); reset the identity stage on leave (S7).
4. `refactor(renderer)`: footer button sizing onto `SetupContinue`/`SetupBackButton`, plus a
   `press` utility (S6).
5. `fix(renderer)`: rules retry; hide the privacy link when no URL is set (S8). The second part
   needs a field on an existing `app.*` call, so add it to the contract with its schema.
6. `test(e2e)`: setup screenshots at 960×640 and 1280×800 (S4).
7. Run `pnpm ui:drift`, `pnpm build`, and `pnpm test:e2e tests/e2e/setup.spec.ts
tests/e2e/screens.spec.ts tests/e2e/accessibility.spec.ts`, then merge.

Done when: the e2e setup, screens and accessibility specs pass on Windows, and the screenshots are
reviewed by eye at both sizes.

Status: done on 2026-12-21, apart from what this pass found wrong in its own findings.

- S1: the production override moved to the ignored `.env.development.local`.
- S4: the screens spec already walked setup; it had no baselines and still waited for the old
  security status text. The text is fixed and the 22 setup and practice-interview baselines are
  in.
- S7: not a bug. `identity-screen.tsx` already resets the stage when it unmounts.
- S8: release builds take the privacy URL from a repository variable, so the release workflow
  now refuses to build without it, rather than the renderer hiding the link.
- At 960×640 with the practice banner, the rules page scrolls under the pinned footer.

Checked: `ui:drift`, `pnpm build`, the setup and accessibility specs, and the setup screenshot
test, all passing on Windows.

### Phase B: fit every screen (2–3 days)

1. `fix(main)`: fit the setup window to the display's work area; open maximised when it is small
   (D1).
2. `fix(renderer)`: single-column fallbacks for role, rules, permissions and the interview grid
   under zoom (D2); cap the zoom by available size.
3. `test(e2e)`: a viewport matrix of 1024×576, 960×640 at zoom 1.3, and 960×640 at zoom 2, with
   screenshots for setup and the interview.

Done when: every setup screen and the interview keep Continue on screen and nothing scrolls
sideways at 1024×576 and at zoom 2.

Status: done on 2026-12-21. What differs from the plan:

- The text size is not capped. WCAG 1.4.4 asks for 200% text, and at 2× in the smallest window
  nothing scrolls sideways and the footer stays reachable. Instead the setup window opens, or is
  made, maximised when the chosen size would leave it under 720×480 CSS pixels, and below 30rem
  of height the setup padding and footer shrink so the photo viewfinder fits.
- No new e2e walk: the setup screenshot test checks each step at 2× text size for sideways
  scroll and a footer button fully on screen. The window sizing rule has a unit test.

### Phase L: device lab (5–8 days, the largest risk, can start now in parallel)

Run the lab matrix in `audit-plan.md` and the steps in `docs/recovery-checks.md` on:

| Machine                                              | Why                                                     |
| ---------------------------------------------------- | ------------------------------------------------------- |
| Windows 10 22H2 x64, 4 GB RAM, 2 cores, 1366×768     | The floor: slow vision tier, small screen               |
| Windows 11 24H2 x64, 1920×1080 at 150%, two monitors | Scaling, display rules, mirroring                       |
| Windows 11 ARM64 (Snapdragon)                        | koffi native calls, the sentinel, ONNX/WebGPU           |
| macOS 14 and 15, Apple silicon and Intel             | Phase 8 has never run; screen-recording permission (M1) |
| A Windows install in a non-English display language  | Sentinel process and window names, device labels        |
| Corporate laptop with third-party antivirus          | SmartScreen, unsigned builds, keyboard hook blocked     |

Devices to rotate through: a built-in and a USB webcam, a phone-as-webcam app, Bluetooth and USB
headsets, an HDMI capture card, Miracast.

Record each result in the matrix. File every failure as a finding in `audit-plan.md` with a **Lab**
mark. Tune the thresholds left open in phases 4 and 8.

Done when: every Critical and High row of the lab matrix passes on Windows x64, and the macOS column
has a result (pass, or a filed finding) for each row.

Status: the results sheet is `docs/lab-results.md`, with the cases each machine runs. The
development laptop passed the deep-scan rows it can cover on 2026-12-22; the test machines are
still to run.

### Phase C: readiness features (2–3 days, after a yes on F1)

1. `feat(main)`, `feat(shared)`: power and free-space readings, with a contract entry, schema,
   roles and steps (F1).
2. `feat(renderer)`: two new rows in "Check my computer" and notices on the security step.
3. Unit tests for the thresholds only.

Status: done on 2026-12-21. What differs from the plan:

- Free space comes from main through `checkup.disk` (allowed on `authenticated` and `security`).
  Battery comes from the page's Battery API, which main cannot read; a desktop reports itself
  as charging.
- On battery is fine at 60% or more, a warning below 60% and a problem below 30%. Under 1 GB
  free is a problem. Both are advice and never block setup.
- The security step's notices refresh every 30 s and on focus, so plugging in clears them.
- The e2e tests pin the battery as plugged in, since a laptop runner would otherwise change the
  screenshots.

### Phase D: tidy (1 day)

1. `refactor(renderer)`: split `compositor.ts`, `scorecards-screen.tsx` and `issue-panel.tsx` (Q2).
2. `refactor(ui)`: one prose-width token; progress without a width transition (Q3).
3. `docs(docs)`: `.ux-profile.md` in line with CLAUDE.md (Q4).
4. `chore(i18n)`: remove or freeze the empty locales, once decided (Q1).

Status: done on 2026-12-21. Q1: the 18 empty locale files are deleted; English stays, and the
RTL lint and `check:locales` remain for when a language returns.

- Q2: `compositor.ts` is 209 lines (media helpers in `compositor-media.ts`, one MediaRecorder run
  in `webm-segment.ts`), `scorecards-screen.tsx` 188 and `issue-panel.tsx` 117. The compositor
  runs only in a locked interview, so the interview spec has not been run on it yet.
- Q3: running text uses Tailwind's `max-w-prose`, short notes a new `max-w-note` (52ch). No
  screenshot changed.
- The signed-in screenshot baselines predated the type tokens, the shorter account bar and the
  attempts copy, and are refreshed.

### Phase E: backend-dependent (tracked, not scheduled here)

F3, F4 and F5 wait on legal or the backend. Keep them in `audit-plan.md` phase 9 and add F3 to the
threat model's privacy section once legal decides.

## 5. Order and effort

| Phase                     | Effort       | Blocks                              |
| ------------------------- | ------------ | ----------------------------------- |
| A Finish the setup branch | 1.5–2 days   | The merge to `main`                 |
| L Device lab              | 5–8 days     | Any release; runs alongside A and B |
| B Fit every screen        | 2–3 days     | Low-end laptops                     |
| C Readiness checks        | 2–3 days     | A product yes on F1                 |
| D Tidy                    | 1 day        | Nothing                             |
| E Backend items           | Backend team | Server work                         |

About 12 to 17 working days on the client, with the lab running in parallel to A and B.
