# Edge-case audit and plan

Date: 2026-12-28. Branch `fix/audit-findings` at 83fad79. No code was changed for this audit.

This pass read all of `src/main`, the sentinel, the shared rules, the interview, camera, recording and setup
logic in the renderer, the build and the release workflows. It looked for what the earlier audits missed, mostly
where two correct parts go wrong together. Contracts were compared with the live site (`letshyre-interview`).
What `platform-audit.md`, `production-readiness-audit.md` and `backend-follow-ups.md` already record is only
listed in section 7.

How each finding was established:

- **Reproduced**: made to happen with this repository's own modules in a throwaway test. Time, devices and the
  server were faked.
- **Read**: it follows from the code cited. It was not made to happen.
- **Lab**: likely from the code, but only a real device can settle it.
- **Ask**: the app's half is clear; the answer depends on the backend or on a decision.

## 1. Verdict

**Not ready for real candidates yet, but close on the app side.** The structure, IPC, sign-in, lockdown release,
crash recovery and storage hold up. Four findings can cost an honest candidate strikes or an answer. All four are
small fixes in this repository.

| Severity | Findings |
| -------- | -------- |
| High     | 1–4      |
| Medium   | 5–16     |
| Low      | 17–24    |

Checks run on this commit:

| Check                                      | Result                                                                               |
| ------------------------------------------ | ------------------------------------------------------------------------------------ |
| Typecheck, lint, knip, locales, UI drift   | Pass                                                                                 |
| Unit tests                                 | Pass, 185 tests in 52 files                                                          |
| Dependency audit                           | No known vulnerabilities                                                             |
| Renderer, main and preload build           | Pass, first load 311 kB of 325 kB                                                    |
| Format check                               | Fails only on `docs/ui-redesign-2-mockups.html`, which is not committed              |
| End-to-end tests, packaged app, any device | Not run. Nothing here has been seen on a real laptop, on macOS or on an ARM computer |

## Status

Updated 2026-12-28, on branch `fix/edge-cases`. The findings below are kept as they were written.

| Findings                          | State                                                                                               |
| --------------------------------- | --------------------------------------------------------------------------------------------------- |
| 2–5, 7–12, 15, 17, 19, 20, 22, 23 | Fixed in the app                                                                                    |
| 1                                 | Fixed; whether Windows stops the camera while locked needs a laptop. The rules are in decision 0029 |
| 6                                 | Fixed: a late loss sends the whole journal again, also after a restart                              |
| 14                                | Unfinished checks fixed; the menu bar list needs a Mac                                              |
| 16                                | Our copy is deleted only when `status/` says `completed`; not tried against the real server         |
| 21                                | Fixed, except the photo-try list, which stays: removing it would hand out fresh tries               |
| 13                                | Open: needs a laptop with the NVIDIA App, and one with AMD graphics                                 |
| 18                                | Open: needs the backend's answer on skipping a question                                             |
| 24                                | Waits for a second language                                                                         |

A review of these fixes on the same day found faults in 1, 5–8, 16 and 22. They are
fixed on the same branch. Still open from it: whether the server can join H.264 and VP8 pieces (5).

Phase 4 needs devices and has not started. The backend work of phase 5 is in `backend-follow-ups.md`.

## 2. High

### 1. Closing the lid once can end the interview

**Reproduced.** The plan says one sleep costs one strike. In the test, a two-minute sleep with a working camera
went 0 → 1 (sleep) → 2 (camera lost) → 3 (Windows lock screen, 12 s after waking), and the interview ended as
`violation_limit`.

- Where: `src/main/interview/camera-monitor.ts:190`, `src/main/interview/interview-flow.ts:118` and `:137`,
  `src/main/interview/interview-controller.ts` (`suspend`, `resume`).
- The camera watchdog measures the gap with the computer's clock. After a sleep the first check sees minutes
  without a frame, before the camera had a chance to send one. Nothing resets it on wake.
- The 30 s and 10 s waits between strikes use the same clock, so sleep uses them up too.
- The second strike is close to certain on a real laptop. The third depends on when Windows reports the lock
  screen, which needs the lab.
- **Fix:** treat a sleep as one incident.
  1. In `check()`, when the check itself is more than 15 s late, restart the wait instead of reporting. This does
     not depend on which event arrives first. The scanner heartbeat already does it (`BEAT_GAP_MS` in `sentinel-client.ts`).
  2. In `onResume`, restart the watchdog and set `wakingUntil` to 30 s ahead.
  3. In `modeOf`, return `"flag"` for `camera_lost`, `system_suspend` and `focus_lost` until then. The reconnect
     screen already works this way (`reconnectingUntil`). A reviewer still sees them.
- **Tests:** one sleep plus a lock screen is one strike; a camera that stays dead after waking still counts.

### 2. One failed scan makes the app forget which programs were open

**Reproduced.** The scan runs every five seconds. When one does not answer, the result is read as "no programs
found", and everything known about open programs is cleared.

| Case                                              | Every scan answers | One gap in the scans               |
| ------------------------------------------------- | ------------------ | ---------------------------------- |
| Program run as administrator, which "counts once" | 1 strike           | 2 strikes, one more after each gap |
| Program that would not close, then finally closes | Marked as closed   | A strike for opening it again      |

- Where: `src/main/interview/detection-engine.ts:186`, `src/main/interview/app-closer.ts:141`.
- A scan fails when the scanner restarts or takes over 8 s, so slow computers are hit most. A scan with only its
  window part missing does the same to programs found by their window.
- **Fix:** pass `see(found, complete)`. When the scan was not complete, add and update programs but never mark a
  missing one as gone. Skip the call when the scan is `unavailable`.
- **Tests:** the two rows above, and a partial scan.

### 3. Answer options that are not text disappear

**Reproduced.** Options `[1, 2, 3, 4]` become an empty list, so a multiple-choice question turns into a text box.
`["None", 0, "Error", true]` shows only two of its four options, and the missing one may be the right answer.

- Where: `src/shared/interview/interview.schema.ts:30`.
- The live site handles numbers, booleans and `{ text | label | option | value }`. Its comment says one such option
  used to crash the panel, so the server has sent them.
- **Fix:** copy the site's `optionText` into the schema for `options` only. Record a multiple-choice question that
  still arrives without options.
- **Tests:** numbers, objects and a mixed list keep every option in order.

### 4. "Next" during a second recording sends the first one

**Read.** A candidate records an answer, presses "Record again", speaks, and presses Next without pressing Stop.
The first recording is sent, the new one is thrown away, and nothing says so. Answers are final.

- Where: `src/renderer/app/features/interview/components/question-panel.tsx:99`. `recording` still holds the old
  take, and Next is only disabled while sending.
- The site clears the old take when recording starts again, so it asks for an answer instead.
- **Fix:** tell the panel when a take is in progress. While it is, Next sends nothing and says "Stop the recording
  first, then continue." Keep the old take as a fallback for a failed microphone, as today.
- **Tests:** Next during a second take sends nothing; after Stop it sends the new take.

## 3. Medium

### 5. A video encoder error ends the recording for good

**Read.** When `MediaRecorder` fails, for example after a graphics driver reset, the app logs it and starts no new
segment. The rest of the interview is not recorded unless the bitrate or microphone happens to change. The candidate
only sees that recording has a problem.

- Where: `src/renderer/app/features/recording/lib/webm-segment.ts:36`, `src/main/recording/screen-recorder.ts`.
- **Fix:** on an error, start a new segment, up to three times. Use VP8 from the second try, since hardware H.264 is
  the likely cause.

### 6. Recording trouble after the interview reaches nobody

**Read.** Uploads usually finish after the last answer. By then the interview's journal is closed and live events
have stopped, so lost pieces, a lost upload or a full disk go to the general log, which is never sent. Item 9 in
`backend-follow-ups.md` would not surface them as written.

- Where: `src/main/interview/interview-flow.ts:391`, `src/main/journal/event-journal.ts:78`.
- **Fix:** record these against their interview, and send a short summary of missing pieces with `complete/`. Agree
  the field together with item 9.

### 7. Ordinary webcams are reported as capture cards

**Reproduced.** Windows names many plain webcams "USB Video Device". The rule looks for "usb video", so those
candidates get a capture-card note that a reviewer may hold against them.

- Where: `src/shared/sentinel/deep-rules.ts:192`.
- **Fix:** match "USB Video" only as the whole name, without the `(1234:abcd)` ending. Keep the other keywords.

### 8. Some question text is changed on screen

**Reproduced.** "What does `2**3**2` print?", sent without backticks, shows as "What does 232 print?" with a bold 3. A line starting with `# ` in
code that is not fenced loses the `#` and becomes a heading.

- Where: `src/renderer/app/components/question-content.tsx:66`. The live site uses the same rules.
- **Fix:** do not read `**` as bold when a letter or digit touches it on both sides. Fix the site the same way.
- **Ask:** search the question bank for code outside a fence.

### 9. A failed sign-out can sign the old account back in

**Read.** If antivirus holds the saved sign-in file when the candidate signs out, deleting it fails. The app then
skips telling the server, so the next launch opens the old account. This matters on shared computers.

- Where: `src/main/auth/auth-manager.ts:145`.
- **Fix:** retry while the file is busy, and always make the server call, which ends the saved sign-in anyway.

### 10. A saved interview is resent every 30 seconds without slowing down

**Read.** After a 5xx, or a 200 with `success: false`, the whole submission goes again every 30 s, voice answer
included, for as long as the dashboard is open. During an outage every waiting app does this at once.

- Where: `src/main/interview/pending-submission.ts` (the `catch` in `sendPendingSubmission`), `src/main/main.ts:198`.
- **Fix:** double the wait from 30 s up to 30 min, with some randomness, and start over at launch.

### 11. A busy server looks like a refusal when the interview starts

**Read.** If many candidates start together and the server answers 429, the app does not retry and says "The interview
request wasn't accepted."

- Where: `src/main/interview/interview-controller.ts:92`.
- **Fix:** treat 429 like a 5xx, wait for `Retry-After` up to 10 s, and use the "our side" message.

### 12. Identity checks can switch off without anyone knowing

**Read.** The face service forgets faces when it restarts. The app registers again twice; after the third restart, no
face is checked for the rest of the interview, and no live event says so.

- Where: `src/main/interview/face-monitor.ts:14` and `:72`, `src/main/interview/server-events.ts`.
- **Fix:** keep registering with a growing wait, and send one `face.checksOff` event when checks stop.

### 13. The NVIDIA overlay may block setup on gaming laptops

**Lab.** The allow list has the old `nvidia share.exe`. The current NVIDIA App uses `NVIDIA Overlay.exe`, which would
count as a cheating overlay if its window looks the same.

- Where: `src/shared/sentinel/deep-rules.ts:145`.
- **Fix:** check on a laptop with the NVIDIA App, then add the name. Check AMD's overlay in the same session. The rule
  already trusts such names only inside Windows or Program Files.

### 14. macOS: the first device check always passes, and menu bar apps may be blocked

- **Read.** Until `system_profiler` answers for the first time, and whenever it fails, the list is empty, which counts
  as "no virtual camera or microphone". **Fix:** report the check as unfinished until there is an answer.
- **Lab.** Any window at layer 3 or higher outside the system folders counts as an overlay. Ordinary menu bar apps
  draw there. **Fix:** needs a list of what a normal Mac shows.
- Where: `src/utility/sentinel/platform/darwin.ts:49` and `:21`.

### 15. The clock can stop for the rest of the interview

**Reproduced, but it cannot happen until the server sends the time left.** If the server corrects the time while an
answer is being sent, the limit on that pause is lost. In the test the clock had not moved 30 minutes later.

- Where: `src/main/interview/interview-clock.ts:47`.
- **Fix:** `charge()` must keep the pause limit when the clock is already paused. Do this before the heartbeat ships.

### 16. A slow "complete" can upload the whole recording again

**Ask.** If `complete/` works on the server but its answer is lost, the next try may get a 404. The app reads that as a
lost upload and sends everything again, up to five times.

- Where: `src/main/recording/upload-queue.ts:33` and `:99`.
- **Fix:** ask `status/` first when the 404 follows a `complete/`. The server should answer a repeated `complete/`
  the same way.

## 4. Low

| #   | How  | Finding                                                                                                                                                                                             | Fix                                                               |
| --- | ---- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------- |
| 17  | Read | The photo lock and the waits between strikes use the computer's clock. A clock that was ahead and gets corrected can lock the photo step for hours, or stop strikes for a while (`photo-tries.ts`). | Ignore a time in the future; use the monotonic clock for strikes. |
| 18  | Ask  | One question the app cannot read ends the whole interview (`interview-controller.ts:490`).                                                                                                          | Decide: skip to the next question if the server allows it.        |
| 19  | Read | The recorder page restarts once per interview. After a second crash nothing is recorded (`screen-recorder.ts:107`).                                                                                 | Allow three, reset after ten quiet minutes.                       |
| 20  | Read | Nothing compares the pushed tag with the version in `package.json`. A forgotten bump publishes a release no one is offered (`release.yml`).                                                         | Compare them in the first release job.                            |
| 21  | Read | "Remove my data" leaves damaged copies of the sign-in and unsent answers, and the photo-try list (`support.ts`).                                                                                    | Use `purge()`, which removes both copies.                         |
| 22  | Read | If the first page never loads, no window appears and nothing is said (`setup-window.ts:61`).                                                                                                        | After 20 s, show the existing restart dialog.                     |
| 23  | Read | Two setup checks at the same moment can refuse a clean computer once, and a scanner that needs over 10 s to start is stopped (`flow-guard.ts:96`, `sentinel-client.ts:49`).                         | Share the running check; give the first start 30 s.               |
| 24  | Read | CI does not run `check:locales`.                                                                                                                                                                    | Add it when a second language ships.                              |

## 5. Decisions needed

1. **Sleep.** One strike for the whole sleep, including the lock screen after it? Recommended: yes, as the test plan says.
2. **Leaving full screen or being minimised.** Windows can cause both, for example on a display driver reset. The site
   only records them; the app counts a strike. Recommended: restore the window, record it, and count it only if it
   happens again within a minute.
3. **An unreadable question** (18). Recommended: skip it and tell the reviewer, if the backend agrees.

## 6. Plan

Sizes: S is one file and its test, M is a few files, L crosses the app and the server. Each phase is one pull request
and leaves the app working.

### Phase 1: no unfair strikes, no wrong answers

Do this first. It needs nothing from anyone except decision 1.

| Step | Finding | Size | Done when                                                                |
| ---- | ------- | ---- | ------------------------------------------------------------------------ |
| 1.1  | 1       | M    | Sleep plus lock screen is one strike; a dead camera still counts         |
| 1.2  | 2       | S    | A failed or partial scan never changes what is known about open programs |
| 1.3  | 3       | S    | Every option the site shows, the app shows                               |
| 1.4  | 4       | S    | Next never sends an old take while a new one is being recorded           |
| 1.5  | 15      | S    | A corrected clock starts again by itself                                 |

Record the sleep rule in `docs/decisions/` and update `threat-model.md`.

### Phase 2: nothing lost, nothing hidden

| Step | Finding | Size | Done when                                                            |
| ---- | ------- | ---- | -------------------------------------------------------------------- |
| 2.1  | 5, 19   | M    | Recording carries on after an encoder error or a second page crash   |
| 2.2  | 12      | S    | A reviewer can see that identity checks stopped                      |
| 2.3  | 10, 11  | S    | A busy server gets fewer requests, and the candidate a fair message  |
| 2.4  | 9, 21   | S    | A locked file cannot bring an old account back                       |
| 2.5  | 6       | M    | Missing recording pieces are written to the interview they belong to |

### Phase 3: fewer false alarms and safer releases

| Step | Finding    | Size | Done when                                                     |
| ---- | ---------- | ---- | ------------------------------------------------------------- |
| 3.1  | 7          | S    | "USB Video Device" is a webcam; "USB Video" is still reported |
| 3.2  | 8          | S    | `2**3**2` reads the same on the app and the site              |
| 3.3  | 17, 22, 23 | M    | A wrong clock, a slow start or a double check blocks nobody   |
| 3.4  | 20         | S    | A tag that does not match the version stops the release       |

### Phase 4: real devices

Needs people and hardware, and can start now with the unsigned test build.

1. Two ordinary Windows laptops: sleep, lock screen, camera pulled out, Wi-Fi change, low battery.
2. One laptop with the NVIDIA App and one with AMD graphics (13).
3. One Mac with everyday menu bar apps (14), then one ARM Windows laptop.
4. A 60-minute interview on the slowest laptop we support, watching for failed scans (2).

### Phase 5: with the backend

In this order: event log (existing item 9, with finding 6), lost start (19), recording status (16, with finding 16),
time left and heartbeat (after step 1.5), skipped voice question (8), unreadable question (18).

### Before the first real candidate

- [ ] `fix/edge-cases` is merged, and the end-to-end tests pass.
- [ ] Phase 4, steps 1 and 2, are recorded in `lab-results.md`.
- [ ] The Windows build is signed, and the update feed is in a company repository.
- [ ] The server stores the event log, and a lost start no longer uses up an attempt.
- [ ] macOS stays off until phase 4, step 3, passes.

## 7. Already known and still open

Not repeated above: signing certificates; the update feed in a personal repository; deadline, strikes and heartbeat
checked by the server; signed rules; forced updates; a token for the AI service; consent for biometric data; the
100-word limit against the site's 200; and items 8, 9, 16 and 19 in `backend-follow-ups.md`.

## 8. Checked and fine

Suspicions that did not hold, so nobody has to look again:

- Question numbers start at 1 on the site and the mock too, so answers are not mixed up.
- Unknown question types with options still show as multiple choice.
- Starting a new interview does not overwrite an older one that has not been sent; each is stored separately.
- The Wi-Fi structures and connection levels match what Windows documents.
- A camera or microphone that is unplugged is opened again, in the interview and in the recording.
- The `cn` package is shadcn's own, not a lookalike.
