# Platform audit: what can go wrong for a real candidate

Date: 2026-12-24. Branch `main` at 4a603f5. Nothing in the code was changed for this audit.

**Since then:** 21 of the 28 findings are fixed in the app: 1, 2, 4 and 5
([0025](./decisions/0025-no-unfair-strikes.md)), and 6, 7, 8, 12 to 18, 21 to 25, 27 and 28
([0026](./decisions/0026-no-lost-answers.md)). The rest of this document describes `main` before those
fixes. Still open:

- **Settled since:** 3. An app found during the interview is closed, and costs a strike only if it stays or opens again
  ([0028](./decisions/0028-close-apps-in-the-interview.md)).
- **Settled since:** 12. Losing the internet no longer ends the interview: the clock waits, up to a limit, and the candidate can
  join another Wi-Fi network inside the window ([0027](./decisions/0027-reconnect-inside-the-interview.md)).
- **Fixed since:** 26. The head turn can be skipped; the face still has to match, and a reviewer is told. And 10: the camera
  strikes stay, and the rules now name them and their times. The site shows the old text and needs the same check.
- **Kept as it is:** 11, typed answers stop at 100 words, so the site has to change from 200. And 20, only `is_profile: true` lets a candidate in, because the profile has to be complete first.
- **Settled since:** 7 on the server too. It does not cancel a refresh token when it is used, so a lost reply can be retried.
- **Backend:** 9, 19, 16 (missing recording pieces) and 8 (skipped voice question), written up in
  [backend-follow-ups.md](./backend-follow-ups.md).

What turned up while fixing them:

- Finding 2 was worse than written below. A camera that drops out leaves a black picture, which the page
  went on sending, so the first strikes would come as "nobody in view" after about 7 s and "covered" after 10 s.
- Finding 4 went further. The app could not read the name of a program running as the system, so even the
  UAC prompt it meant to excuse could count.
- Finding 6 also blocked a saved submission at the next sign-in.
- Finding 23 was half right. Changed files already reached the server's event list as a scan flag. The
  certificate did not, because it is seen at sign-in, before the interview has a record of its own.

Still needs a device: a real USB camera pulled out and put back, each Windows prompt under real lockdown,
a headset that goes flat mid-answer, and an update from 1.4.9 with its agent running.

This pass sits on top of `audit-plan.md`, `project-audit-plan.md`, `memory-security-audit.md` and
`production-readiness-audit.md`. What they already record is not repeated, except as a short list in
section 6. The question here was: with an honest candidate, an ordinary laptop, ordinary Wi-Fi and
a server that sometimes has a bad minute, what goes wrong? The app was also compared with the live
interview site (`letshyre-interview`) and the 1.4.9 desktop app (`letshre-electron-app`), because
candidates use those today.

How each finding was established:

- **Reproduced**: made to happen with this repository's own modules in a throwaway test. Devices,
  servers and time were faked; no real camera or server was involved.
- **Read**: it follows from the code cited. It was not made to happen.
- **Ask**: the app's half is clear, but the answer depends on the backend or on a decision.

Severity follows `audit-plan.md`: Critical, High, Medium, Low.

## 1. Verdict

**Not ready for real candidates yet. The structure is sound; the enforcement is too harsh.**

The process boundaries, IPC, token handling, lockdown release, crash recovery and release pipeline
hold up, and all the static checks and unit tests pass. The serious problems share one theme: **the app
can end an honest candidate's interview for something the candidate did not do and cannot fix.** The
site and the 1.4.x app removed most of these cases on 2026-12-04. This app's rules were last changed
on 2026-11-17 and never received that work.

| Severity | Findings |
| -------- | -------- |
| Critical | 1, 2     |
| High     | 3–9      |
| Medium   | 10–19    |
| Low      | 20–28    |

## 2. Critical

### 1. An outage of our own AI service ends every interview running at the time

**Reproduced.** The camera service goes quiet while the main API still answers. The candidate gets a
strike after 120 s and another every 60 s, and the interview ends as "terminated" after 245 s.

- Where: `src/main/interview/camera-monitor.ts:24`, `:47`, `:138`.
- At 60 s the app already switches to its on-device checks, so the candidate is still being watched
  while collecting these strikes.
- The warning says to turn off a firewall or VPN. Nobody can do that in a locked window.
- One bad deploy of the AI service would end every live interview together. The site never
  strikes for this; it shows "checks temporarily unavailable" and carries on.
- **Fix (app):** keep the on-device fallback, record the outage for the reviewer, never strike.
  Update `threat-model.md`: blocking the AI host becomes a flag for a person to judge.

### 2. A camera that drops out for a moment is never reopened

**Reproduced**, in two halves. A stream that ends is reopened once, immediately. If the camera is
still gone, or ends a second time, nothing tries again. With no frames, three strikes arrive and the
interview ends 105 s after the last frame.

- Where: `src/renderer/app/features/vision/hooks/use-camera-vision.ts:147-177`,
  `src/main/interview/interview-flow.ts:106`.
- Real cases: a loose USB plug, a webcam on a hub that resets, a laptop camera driver that restarts,
  another program holding the camera when the interview opens. The candidate plugs it back in, the
  app does not notice, and there is no button to try again.
- The other two apps fixed exactly this on 2026-12-04: retry after 0.5, 1, 2 and 4 s, then every 5 s,
  and hold the strike while retrying.
- **Fix (app):** the same retry, plus a `devicechange` listener so a replug recovers at once.

## 3. High

### 3. The fairness rules of 4 December never reached this app

**Reproduced** for a blocked app: seen in two scans 3 s apart, the interview ends with no strike
first. **Read** for the rest.

| Seen during the interview                       | Site and 1.4.x since 2026-12-04          | This app                       |
| ----------------------------------------------- | ---------------------------------------- | ------------------------------ |
| Blocked app, AI tool, renamed app               | App closes it, then a strike if it stays | Ends on the second scan        |
| Remote session, virtual machine                 | Strike                                   | Ends on the second scan        |
| Window minimised or out of full screen          | Recorded only                            | Strike                         |
| Our own service or monitor failing              | Recorded only                            | Strikes (1)                    |
| Windows prompts (updates, SmartScreen, sign-in) | Not counted, 11 programs excused         | 3 excused, the rest strike (4) |

- Where: `src/shared/interview/violation-policy.ts:38-54`, `src/main/lockdown/lockdown-guard.ts:217-224`.
- 1.4.x recorded its reasoning in `docs/decisions/false-strike-worse-than-miss.md`: a false ending
  costs a real person their attempt, and there is no appeal in the moment.
- A candidate would be judged differently depending on which app they were sent to.
- **Fix (product, then app):** decide whether this app follows the same policy. If yes, port it and
  record a decision. If the stricter rules are intended, record that instead.

### 4. Windows itself can cost a candidate strikes

**Reproduced** for which programs are excused. If another program takes focus for more than a second,
that is a strike. Only three system programs are excused. Nine of the eleven that 1.4.x excuses strike
here: the Windows credential prompt and sign-in screen, three Windows Update notices, two Windows
Security ones, SmartScreen and the crash reporter.

- Where: `src/main/lockdown/lockdown-guard.ts:13`.
- Three of these in 15 minutes ends the interview. Laptop-maker utilities and antivirus pop-ups
  do the same and are not on either list.
- **Fix (app):** bring over the 1.4.x list. For an unknown program, warn the first time and strike
  only if focus stays away or it happens again.

### 5. A television or monitor in the room ends the interview

**Reproduced** in the strike logic, starting from the detector's answer. A TV that stays in view gives
two strikes, at 5 s and 35 s. If the candidate's head covers it now and then, each return counts as
new, and the third strike lands at 80 s.

- Where: `src/shared/vision/detect-rules.ts:30`, `src/shared/vision/camera-incidents.ts:35-45`.
- Any TV filling 3% of the picture counts, switched off or not. Many candidates sit in a living room,
  a hostel or a shared office.
- The site takes a 30 s picture of the room first and only records TVs, never strikes for them.
- **Fix (app):** the same room baseline, and TV recorded only.

### 6. One refused voice answer blocks the whole submission

**Reproduced.** Time runs out with a voice answer recorded but not sent. The app sends it first. If the
server refuses that audio (too long, wrong format, already answered), the error stops everything and the
final submission is never sent: 2 answer calls, 0 submissions.

- Where: `src/main/interview/interview-controller.ts:270`, `src/main/interview/answer-outbox.ts:76`.
- The candidate is told the submission was refused, although only one answer was.
- **Fix (app):** if that last answer is refused for good, record it and submit anyway.

### 7. If the sign-in expires mid-interview, there is no way back

**Reproduced.** Every answer comes back 401, the candidate stays on the same question, and the only
offer is Retry, which can never work. It can also start from one lost reply: if the server replaces the
refresh token but its answer never arrives, the old token is refused from then on.

- Where: `src/main/auth/auth-manager.ts:22`, `src/main/api/backend-client.ts:94-127`,
  `src/renderer/app/features/interview/components/question-alerts.tsx:34`.
- Answers already sent are safe. The remaining questions are lost while the clock runs.
- How often depends on how long tokens last (section 5).
- **Fix (app):** a password prompt inside the interview window for the same account, clock paused,
  then resend. **Fix (backend):** accept the previous refresh token for a minute after replacing it.

### 8. A broken headset traps the candidate on a voice question

**Read.** A voice answer asks for the exact microphone chosen in setup. If a Bluetooth headset runs flat
or a USB one is pulled out, recording fails every time. There is no microphone picker in the interview,
no typed alternative and no way to move on.

- Where: `src/renderer/app/features/interview/hooks/use-answer-recorder.ts:71-81`.
- Quiet speakers can also get stuck: a take with under half a second of detected speech is refused with
  no "send it anyway" (`src/shared/voice/speech.ts:8`).
- **Fix (app):** offer the working microphones when the chosen one fails, checked by name for
  virtual devices as now. Accept a short take on the second try and flag it. **Decide (product):**
  whether a question can be skipped.

### 9. The proctoring log is not sent to the backend

**Ask.** The site and 1.4.x both post the full log to
`/user/v1/candidate/interview/proctoring/log/`. This app has no reference to that address. It writes to
an encrypted file on the candidate's computer, and its planned replacements (events, evidence, journal)
do not exist on the server yet (`src/main/api/contract.api.ts`).

- Until then, a hiring team gets the recording and a one-word reason, and a candidate who disputes a
  termination cannot be answered.
- **Fix (app):** send the log to the endpoint that exists today, from main, with the same
  retry as a pending submission. First confirm with the backend who reads it and what it needs.

## 4. Medium

| #   | Evidence   | What happens                                                                                                                                                                                                                                          | Where                                                                                       | Fix                                                                                              |
| --- | ---------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------ |
| 10  | Read       | **The rules screen promises more than the app gives.** It says poor lighting and "your camera pausing for a moment" only warn. A dark picture for 10 s strikes, and so does a pause of about 20 s. The website's candidate guide repeats the promise. | `locales/en/desktop.json:190-195`, `interview-flow.ts:106`, `shared/vision/feed-watch.ts:5` | Make the rules match the copy, or the copy match the rules. Settle this together with 3          |
| 11  | Reproduced | **Typed answers stop at 100 words; the site allows 200** since 2026-12-19. A 150-word answer cannot be sent here. Decision 0024 chose 100, so this is a difference to settle, not a slip.                                                             | `features/interview/lib/word-limit.ts:1`                                                    | One limit for both, ideally sent by the server                                                   |
| 12  | Reproduced | **The disconnect rule ignores how long.** Three 12-second blips end the interview after 190 s. One 5-minute outage counts once and the interview continues.                                                                                           | `interview-controller.ts:246-253`                                                           | Count total time offline as well as drops, and treat drops close together as one                 |
| 13  | Reproduced | **Network errors use up photo attempts.** Four timeouts leave one try of five; one unclear photo then locks the candidate out for 10 minutes.                                                                                                         | `ipc/handlers/setup.handlers.ts:189`                                                        | Count an attempt only when the service answers                                                   |
| 14  | Read       | **Wrong sign-in message.** Any other 4xx, such as an unverified or blocked account, reads as "wrong email or password", so people reset a correct password.                                                                                           | `api/auth.api.ts:74`                                                                        | Keep 400 and 401 as wrong credentials; give 403 and the rest their own message                   |
| 15  | Read       | **A bad default camera or microphone cannot be changed.** The picker appears only after the default one opens. Laptops with an infrared or disabled camera, or a dock microphone, stop here.                                                          | `features/permissions/components/device-row.tsx`                                            | Show the picker after a failure too, whenever other devices exist                                |
| 16  | Read       | **Refused recording pieces are deleted.** A 400, 403, 409, 413 or 422 discards that chunk for good. If a proxy limit or firewall rule refuses them all, the whole recording is lost.                                                                  | `recording/upload-queue.ts:170-173`, `:213`                                                 | Skip a refused chunk but keep it on disk; stop and retry later when several in a row are refused |
| 17  | Read       | **Sending an answer stops the clock.** Someone who blocks the server at the right moment gets thinking time.                                                                                                                                          | `interview-controller.ts:326`                                                               | Cap the pause at a normal send time and flag longer ones. The real fix is a server deadline (B2) |
| 18  | Reproduced | **The heartbeat will blame candidates for server errors.** Once the endpoint exists, 5xx replies count as the candidate's disconnects: ended after 75 s in the test.                                                                                  | `interview-controller.ts:232-241`                                                           | Count only failures to reach the server. Fix this before the backend ships the endpoint          |
| 19  | Ask        | **A cancelled or lost start may use up the attempt.** The start key is not saved, so a crash between the server's reply and ours starts again with a new key. "Already completed" is shown as a refusal.                                              | `interview-controller.ts:123`, `:421`                                                       | Save the start key before the call; agree on what the server does with a repeated start          |

## 5. Low

- **20.** A sign-in profile without `is_profile` blocks the interview (`api/profile.api.ts:56`). It is a
  tested choice here, but 1.4.x decided a missing field never blocks, because the candidate cannot fix it.
- **21.** Interview length is not shown anywhere before the first question.
- **22.** Setup reminds people to plug in, but nothing warns them during the interview, so a laptop can shut down mid-answer.
- **23.** Evidence of an intercepted connection or changed files stays in the local journal; it is not
  in the list sent to the server (`interview/server-events.ts:13`).
- **24.** A recording left over from an earlier interview keeps uploading during a new one and
  competes with it on a slow line, which can feed 12.
- **25.** The photo lock is kept in memory only, so restarting the app clears it.
- **26.** Turning the head is the only way to pass the liveness check. Someone who cannot do it has no
  other route.
- **27.** The installer kills every program named `agent.exe`, not just the 1.4.x one
  (`resources/installer.nsh`). Other software uses that name.
- **28.** `pnpm audit` reports one moderate axios advisory, fixed in 1.22.0. It needs a base URL of `/`,
  which this app does not use. Update it when convenient.

## 6. Open questions and older open items

For the backend:

1. Who reads the proctoring log, and does a termination show its reasons to the hiring team? (9)
2. How long do access and refresh tokens last, and is a refresh token refused as soon as it is replaced? (7)
3. Is the `Idempotency-Key` header honoured for start, answer and submit? (19)
4. What does the server do when recording chunks are missing? 1.4.x holds the upload back to avoid a cut-off
   video; this app skips the gap and completes. 1.4.x also asks whether
   the video was put together and reports a failure; this app never asks. (16)
5. Can an answer carry its question number in the body? A late duplicate could otherwise land on the
   next question.

Still open from earlier audits, and still needed before launch: the device lab on Windows 10, a
corporate laptop, ARM and Mac; code signing and the final update address; server-side deadline,
strikes and heartbeat (B1–B3); the forced-update gate (B6); a token on the AI service (B4); consent for
face and voice data (F3); interception through a root certificate (S1).

## 7. Worth adding

Small things that would prevent support tickets.

- **A "try again" button on the camera warning**, next to the automatic retry in 2.
- **One line on the rules screen** saying how long the interview lasts (21).
- **A final screen that names the reason** for a termination and how to contact support. The reason shows
  only while answers are being sent; the last screen says just that the interview was stopped.
- **A way to turn enforcement down without a release.** `rules.modes` already lets the server switch a rule to
  "flag". Agreeing on that endpoint first would let one bad rule be switched off in minutes.
- **A shared rules file** for the site and this app. Findings 3, 5, 10 and 11 are all drift between two copies.

## 8. What holds up

Checked and found sound: IPC schemas, roles and steps; no token or server text reaching the page;
content policy, navigation and permission limits; atomic writes and the restore file; keys, taskbar and
displays given back after a crash or hang; leaving after repeated page crashes; files kept per user;
password reset; score cards; microphone recovery in the screen recorder; the code editor; resuming setup;
loading, error and retry states on account pages; the release pipeline's signing, fuse and feed checks.

Looked at and dropped as unrealistic or harmless: duplicate names in the blocked-app list; and Chrome
refusing to close because it started the app, which needs a link type nothing uses on Windows.

## 9. Checks run

| Check                                        | Result                                                                                               |
| -------------------------------------------- | ---------------------------------------------------------------------------------------------------- |
| Typecheck, lint, knip, `ui:drift`, locales   | Pass                                                                                                 |
| Unit tests                                   | 143 pass in 47 files                                                                                 |
| Production build from a clean copy of `main` | Pass                                                                                                 |
| `format:check`                               | Fails on one uncommitted file, `docs/ui-redesign-2-mockups.html`; CI would fail if it were committed |
| `pnpm audit --prod`                          | One moderate, none high (28)                                                                         |

**Not covered:** the e2e suite, because its interview spec locks the machine and the app was open; a real
camera, headset, TV or server; macOS and Windows on ARM; a signed installer; the backend and admin code.

## 10. Suggested order

1. **Stop punishing honest candidates:** 1, 2, 4 and 5, with 3 and 10 once the policy is decided.
2. **Never lose an answer:** 6, 7 and 8, then 16.
3. **Ask the backend** the five questions in section 6, then do 9 and 19.
4. **Small fixes:** 11, 12, 13, 14, 15 and 18.
5. **Then the device lab**, including a USB camera pulled out and put back, a headset going flat, a TV in the
   room and the AI service switched off mid-interview. Running it before step 1 would mostly find these again.
