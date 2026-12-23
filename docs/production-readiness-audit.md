# Production readiness audit and implementation plan

Date: 2026-12-23. Branch `main` at f321472, about 31,600 lines in `src`.

This pass sits on top of `audit-plan.md`, `project-audit-plan.md`, `memory-security-audit.md` and the
others. Their findings are not repeated. The question here was what would stop, crash or lose data
in production, with every claim tested where it could be.

How each finding was established:

- **Reproduced**: it was made to happen, with this repository's own code. The proof says how.
- **Read**: it follows from the code cited. It was not made to happen.
- **Lab**: the code allows it; a real machine has to confirm it.

Severity follows `audit-plan.md`: Critical, High, Medium, Low.

## Progress

Branch `fix/production-readiness`, 2026-12-23. Phases 0 to 3 and 5 are done: all 25
findings. Phase 4 is started: what one laptop can cover is in `lab-results.md`, and the test machines
are still to run. The rest of this document describes `main` before those fixes.

- A packaged x64 build from a clean clone opens its sign-in window on Windows. It was unsigned.
- Both dependency audits report nothing. macOS signing with the new `plist` is still to be checked.
- A page that keeps crashing now leads back to the dashboard, before the start and during the
  interview. The first case was checked by hand; the second has an e2e test.
- The new CI and release steps have not run on GitHub yet.
- Phase 2: ending an interview waits for the answer being sent (15 s, or 2 s at shutdown) and then
  submits without repeating it. In Chromium, constant typing saved a draft every 2 s, and a voice take
  reached main every 5 s and stopped itself before the deadline. An answer still unanswered after the
  wait may be sent again; the server's idempotency key has to catch that.
- Phase 3: the browser reproductions of findings 12 and 16 were run again and no longer fail. An
  ended camera cleared its tile in the recording and came back (17). An unknown focus owner is noted, not
  counted (14). On macOS a lasting focus loss still counts, because the owner is never known there.
- Needs a device: shutdown while recording (Windows and macOS), focus handling under real lockdown, a
  real camera unplug, NVDA on the strike dialog, and every macOS native call. A wrong macOS binding now
  stops setup instead of passing, so a Mac must run it before a macOS release.
- Phase 4 so far: a kill, a quit, a 30 s outage, a recorder crash and a page hang all recovered on the
  development laptop, with the lockdown off. Two recovery checks could never pass as written, because
  Windows reports no hang while DevTools is open; they are corrected. A false `app.error` in the journal
  of every interview is gone.
- Phase 5: a failed recorder releases its devices, the setup guard survives a scan that throws, and
  seven finished plans are in `docs/archive`. `memory-security-audit.md` stays: S1 is still open.
- Correction to finding 9: the app already sends an idempotency key with every answer and
  submission, so the backend item is to confirm that the server honours it.

## 1. Verdict

**Do not release from the current `main`.** A clean build of it does not open. Nobody has noticed
because the working copy still has the previous Electron installed, and the CI job that would have
caught it stops before its first test.

Past that, the code is in good shape: the process boundaries, IPC, authentication and feature
layering hold up, and no memory leak was found. The remaining serious bugs are in failure paths: what
happens when a page keeps crashing, a file is damaged, or a server keeps refusing.

| Severity | Count | Findings |
| -------- | ----- | -------- |
| Critical | 1     | 1        |
| High     | 6     | 2–7      |
| Medium   | 9     | 8–16     |
| Low      | 9     | 17–25    |

## 2. What was run

A clean clone was installed from the lockfile outside the repository, so these ran on the pinned
versions rather than on what the working copy has installed.

| Check                                                                 | Result                                                   |
| --------------------------------------------------------------------- | -------------------------------------------------------- |
| `format:check`, `typecheck`, `lint`, `knip`, `ui:drift`               | Pass                                                     |
| `pnpm test`                                                           | Pass: 154 tests in 54 files                              |
| `pnpm build`                                                          | Pass, but the result does not start (finding 1)          |
| `pnpm audit --prod --audit-level high`                                | Pass                                                     |
| `pnpm audit --audit-level high`                                       | **Fail** (finding 3)                                     |
| `pnpm test:e2e` as committed                                          | **Fail**: no test runs (findings 1 and 2)                |
| e2e with bytecode off, Electron 45.7.0                                | 8 pass, 2 fail (finding 23), 1 skipped                   |
| axe scans of the sign-in, account and setup screens, and the practice | No violations, once the outdated line in 23 was removed  |
| 40 rounds of Home, Score cards, detail, Profile                       | No leak: heap 11.8 to 12.7 MB from round 10 to 40        |
| 5 practice interviews in one run                                      | No leak: main heap 14.2 to 14.8 MB, same listener counts |
| GitHub CI, last two runs on `main`                                    | **Both failed**                                          |

## 3. Findings

### 3.1 Critical

**1. The app does not open on the pinned Electron.** Reproduced.
`electron.vite.config.ts:18` (`bytecode: true`), `package.json` (`electron` 45.7.0, set by a572b59).

- Built and run on 45.3.2, the app starts. Built and run on 45.7.0, it stops at the first line of
  `main.cjs` with `cachedDataRejected`. Every e2e and production build tried did the same.
- The packaged 45.3.2 build shows the sign-in window. The packaged 45.7.0 build stays running with no
  window and no message, so a candidate would see nothing at all.
- Cause: electron-vite ships compiled code and gives V8 a blank placeholder in place of the source.
  V8 in 45.7.0 refuses a cache whose source differs, even at the same length. 45.5.0 and 45.6.0
  accept it; 45.7.0 and 45.8.2 (the newest) refuse it. electron-vite 6.0.0 is the latest release, so
  there is no update to take.
- With `bytecode: false` the app starts on 45.7.0 and 45.8.2.

Fix: set `bytecode: false` for main. The alternative is to hold Electron at 45.6, which gives up
Chromium security fixes to keep an obfuscation step. Tampering is stopped by asar integrity, the
fuses and signing, which stay. What is lost: the main-process code becomes readable to anyone who
unpacks the app. Update the threat model row and record the decision.

### 3.2 High

**2. The full candidate test has never run in CI.** Reproduced. `ci.yml` and `release.yml`, `e2e` jobs.
Electron 45 has no install script, so `pnpm install` leaves no binary, and `electron-vite build`
stops with `Electron uninstall`. The `check` job passes only because a unit test happens to download
Electron first. Removing the binary from the clean clone gives the same error. Releases need this
job, so none can be built. Fix: run `pnpm exec install-electron` after install in every job that builds.

**3. The dependency audit fails, which also blocks CI and releases.** Reproduced.
`plist` below 5.0.1 (GHSA-rwwr-mcmf-whxp, high) and `semver` below 7.8.6 (GHSA-rfgr-cjwv-66j6,
moderate). `plist` is only used while packaging; `semver` also ships, through `electron-updater`.
Fix: override `plist` to `^5.0.1`, and `semver` to `^7.8.6` for `app-builder-lib` and
`electron-updater`. The `plist` and `app-builder-lib` overrides were tried: the audit exits 0 and
`plist` loads the way the packaging tools load it. macOS signing with it is still to be checked.

**4. A page that keeps crashing traps the candidate in the locked window.** Reproduced in the built app.
`interview-window.ts:90-98`, `interview-flow.ts:362`, `interview-machine.ts:92`.

- At the crash limit main asks to submit. That does nothing unless the interview is live. Before the
  start, after a failed start or on the score page, the window just reloads every 5 seconds.
- Even live, the interview is submitted but the window stays and keeps reloading. In both cases 12
  crashes in 43 seconds left the interview window up and no other window open.
- The only way out is Ctrl+Alt+Shift+E, which a candidate has no reason to know from a blank screen.
  If another program holds that shortcut, it is only logged (`lockdown-guard.ts`).

Fix: past the limit, submit or save if live, then always leave the lock and show setup with a notice.

**5. One damaged file switches off recovery or recording for good.** Reproduced.
`protected-file.ts:16-29`, `pending-submission.ts:57-95`, `screen-recorder.ts:24-37`,
`event-journal.ts:49-64`.

- `pending-submission.enc` cut short: every later save returned `false` across three launches, and
  nothing was ever sent. The crash safety net is gone and nobody is told.
- `recording.key` damaged: recording failed to start on every launch, so every later interview is
  unrecorded.
- `journal.key` damaged: a new key each launch, held in memory, so journals cannot be read after a restart.
- Real Electron `safeStorage` rejects a truncated, zero-filled or one-bit-changed file, so a power cut
  is enough. Nothing removes the damaged file, and uninstalling keeps app data.

Fix: when decryption fails with the keystore available, rename the file to `*.corrupt`, record it and
start fresh. Keep the file when the keystore itself is unavailable, since that can pass.

**6. A server that keeps answering 404 is called without a pause.** Reproduced.
`upload-queue.ts:206-215`. When the upload session is lost the queue restarts at once and skips its
30-second rest. With 5 ms of latency it made 65 start calls and 65 chunk calls in one second, and
rested 0 times. From every affected candidate at once, that is a self-made denial of service.
Fix: rest after a restart, with a growing delay, and stop as incomplete after a few lost sessions.

**7. One failed read deletes recorded evidence.** Reproduced. `upload-queue.ts:116-122`.
Any read error counts as an unreadable chunk and deletes it. A single `EBUSY`, which antivirus causes
routinely, dropped chunk 0 and completed the upload as incomplete. `atomic-write.ts` already retries
this case for writes. Fix: retry on `EBUSY`, `EPERM` and `EACCES`; drop only when the file is missing
or fails authentication.

### 3.3 Medium

**8. A failed stop sends the next interview's video to the previous one.** Reproduced.
`screen-recorder.ts:131-132`. If `finish()` throws, `queue` is never cleared, so the next `start()`
returns early. With one failed manifest write, the second interview's chunk was uploaded to the
first interview. Fix: clear `queue` in a `finally`.

**9. An answer in flight is sent twice when the interview ends.** Reproduced.
`interview-controller.ts:269-311`. If a strike, disconnect or termination lands while an answer is
being sent, a voice take is sent again, or the same text goes again as the draft. The server saw
"answer 1, answer 1, auto-submit". The effect depends on the backend. Fix: wait briefly for the
answer in flight, and clear the draft or take once it is accepted. Ask the backend for an idempotency key.

**10. "Update now" can end the app with unsent answers.** Read. `app-updater.ts:90-95`.
`quitAndInstall` starts the installer first and asks the app to quit second. The setup window refuses
to close while answers or a recording are pending, and the installer then force-closes the app. Answers
held only in memory are lost. Read in electron-updater and the NSIS template; not run. Fix: refuse in
`install()` while anything is pending, and say so in the banner.

**11. A draft is never saved while someone types without pausing.** Reproduced in Chromium.
`use-answer-draft.ts:44-48`. Every key resets a 400 ms timer. Typing one key per 100, 200 or 300 ms for
over 20 seconds sent 0 drafts until the first pause. A termination or crash loses everything since the
last pause. Fix: save at least every 2 seconds while typing.

**12. One failed camera frame stops the on-device camera watch for the rest of the interview.**
Reproduced in Chromium. `use-camera-vision.ts:101-136`. `step()` schedules the next step only at its
end, with no `catch`. One rejected frame took the watch from 18 checks in 6 seconds to 1. Rejections
happen naturally when the camera is reopened: 16 across 60 camera changes. A covered or frozen camera then
goes unnoticed on the device; the 5-second cloud checks go on. Fix: schedule the next step in a `finally`.

**13. A voice answer being recorded when time runs out is lost.** Read. `voice-recorder.tsx:46`.
Finished takes were fixed as N6 in `audit-plan.md`. A take still running is aborted when the page
changes. Fix: at the deadline, stop the recorder and save the take before submitting.

**14. A Windows security prompt probably counts as a strike.** Read, Lab.
`win32.ts:475-477`, `lockdown-guard.ts:33-37`. The guard excuses `consent.exe` by name, but on the secure
desktop Windows can report no foreground window, and "none" is treated as a violation. The same goes
for a blur while the sentinel restarts. A unit test asserts this result. Fix: treat an unknown owner
as a journaled system event, and count it only if focus stays away once the owner is known.

**15. The working copy runs old packages without saying so.** Reproduced.
`node_modules` has Electron 45.3.2 while the lockfile pins 45.7.0. This is what hid finding 1. Fix:
run `pnpm install`, and set `verifyDepsBeforeRun: error` in `pnpm-workspace.yaml`.

**16. The strike dialog talks over screen reader users.** Reproduced in Chromium.
`violation-warning.tsx:36-42`. The countdown is inside `role="status"`, so it changed 10 times in 10
seconds and each change is announced over the explanation. Fix: keep "Still detected" in the status and
move the seconds outside it, hidden from assistive technology.

### 3.4 Low

| #   | How        | Where                                                            | Finding and fix                                                                                                                                                                                                                              |
| --- | ---------- | ---------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 17  | Read       | `compositor.ts:68-75,161-162`                                    | The recording watches the screen, window and microphone for an unplug, but not the camera. Its last frame stays in the video as if the candidate were there. Clear the tile and reopen the camera.                                           |
| 18  | Read       | `desktop.json:427`, `update-banner.tsx:10-11`                    | The banner says an update installs when the app closes. `autoInstallOnAppQuit` is `false`, so it does not. Correct the copy and the comment.                                                                                                 |
| 19  | Read       | `atomic-write.ts:48-51`, `spill-store.ts:90-92`                  | Files are renamed without being flushed to disk first, and chunks are written in place, so a power cut can leave an empty or partial file. This feeds finding 5. Flush before renaming, and write chunks atomically.                         |
| 20  | Read       | `main.ts:236,294-302`                                            | Shutdown is not held back on macOS, and quitting does not wait for the last recording chunk (up to 15 seconds). Hold the event and await `recorder.stop()` within the existing limit.                                                        |
| 21  | Read       | `darwin.ts:225-233`                                              | One native error on macOS drops every native check for the rest of the run, silently. Record it and report the checks as unverified.                                                                                                         |
| 22  | Read       | `ci.yml`                                                         | No `permissions:` block, so jobs get the repository's default token rights. Add `contents: read`, as in `release.yml`.                                                                                                                       |
| 23  | Reproduced | `accessibility.spec.ts:39-40`, `screens.spec.ts:104-108`         | The first expects the illustration hidden at 200% text, but 6576377 now maximises the window, so it depends on the screen's size. The second waits for text that is on both pages and once captured the wrong one. Fix both tests.           |
| 24  | Read       | `flow-guard.ts:66-71`, `use-voice-recorder.ts:100`, `compositor` | Three places where an unexpected error would stop a loop or leave a microphone or capture open. No real trigger is known. Add `finally` blocks when next in these files.                                                                     |
| 25  | Read       | `docs/`, `src/main/interview`                                    | Fourteen earlier documents (3,500 lines), many of them finished plans. Move those to `docs/archive`. The 300-line rule covers the renderer only; `interview-controller.ts` is 566 lines. Take answer sending out of it as part of finding 9. |

### 3.5 By area

- **Architecture:** sound. One invoke channel with schema, role and step checks; main decides and the
  renderer asks. No change of structure is needed.
- **Files and folders:** sound. Feature layers and import direction are enforced by lint, which passes,
  and `knip` finds nothing unused. Only the tidying in 25.
- **Memory:** no leak found, by reading every timer, listener and stream, and by the two soaks above.
- **Security:** no new hole found in the renderer sandbox, content policy, navigation, token
  handling, IPC or external links. Open items are 1, 3 and 22.
- **App closing by itself:** no path found where it closes mid-interview without submitting, except the
  installer in 10. The opposite faults are real: it does not open (1) or cannot be left (4).
- **Operating systems:** Windows x64 was tested here. macOS and Windows on ARM have still never been run.

### 3.6 Suspected and dropped

- The package named `cn` is shadcn's own, not an impostor.
- `.mjs` is missing from the served file types, but no `.mjs` file is built.

## 4. Implementation plan

Size: **S** one or two files, **M** several files with tests, **L** several modules. Each phase can be
released on its own. Tests are listed only where a candidate depends on the behaviour.

### Phase 0: make it build and open

Nothing else can be trusted until this is in.

| Step | Finding | Change                                                                                                 | Size |
| ---- | ------- | ------------------------------------------------------------------------------------------------------ | ---- |
| 0.1  | 15      | `pnpm install`; `verifyDepsBeforeRun: error`                                                           | S    |
| 0.2  | 1       | `bytecode: false` for main; threat model row; decision 0022                                            | S    |
| 0.3  | 2, 22   | `pnpm exec install-electron` in the jobs that build; `permissions: contents: read`                     | S    |
| 0.4  | 3       | The three overrides, with a comment each                                                               | S    |
| 0.5  | 23      | Fix the two tests: set the text size expectation from the real width; wait for the detail page heading | S    |
| 0.6  | 1       | In `release.yml`, start the packaged app and require its window before publishing                      | M    |

Done when: CI on `main` is green including e2e, and a packaged build from a clean clone shows the
sign-in window on Windows. Step 0.6 needs a way to start the packaged app with a throwaway profile,
since it refuses `--user-data-dir` by design.

### Phase 1: never trap a candidate, never lose evidence

| Step | Finding | Change                                                            | Test                                                                                        | Size |
| ---- | ------- | ----------------------------------------------------------------- | ------------------------------------------------------------------------------------------- | ---- |
| 1.1  | 4       | At the crash limit: submit or save if live, then release the lock | The lock is released from ready, start failed, live and ended                               | M    |
| 1.2  | 5, 19   | Set damaged files aside and start fresh; flush before rename      | A truncated file is set aside and the next save works; keystore unavailable leaves it alone | M    |
| 1.3  | 6       | Rest with a growing delay after a lost session; give up in time   | A constant 404 makes a handful of calls, not a loop                                         | S    |
| 1.4  | 7       | Retry busy reads                                                  | One `EBUSY` still uploads every chunk                                                       | S    |
| 1.5  | 8       | Clear the queue in `finally`                                      | After a failed stop, the next interview gets its own upload                                 | S    |

Done when: each reproduction in section 3 gives the new result, and the crash loop in the built app
ends on the setup window.

### Phase 2: never lose an answer

| Step | Finding | Change                                                      | Test                                                         | Size |
| ---- | ------- | ----------------------------------------------------------- | ------------------------------------------------------------ | ---- |
| 2.1  | 9, 25   | Move answer sending to its own module; settle before submit | Ending mid-answer sends it once, for voice and for text      | M    |
| 2.2  | 11      | Save at most every 2 seconds while typing                   | Constant typing saves on time                                | S    |
| 2.3  | 13      | Save the running take at the deadline                       | Time running out mid-take sends the take                     | M    |
| 2.4  | 10, 18  | Block the update while work is pending; correct the copy    | `install()` does nothing with a pending submission or upload | S    |
| 2.5  | 20      | Hold shutdown; wait for the last chunk within the limit     | None: check on a device, with `recovery-checks.md`           | S    |
| 2.6  | 9       | Ask the backend for idempotent answers and submissions      | Backend item: add it to the list in `audit-plan.md`, phase 9 | —    |

Done when: ending an interview at any moment delivers the current answer exactly once.

### Phase 3: fair monitoring and accessibility

| Step | Finding | Change                                               | Test                                                           | Size |
| ---- | ------- | ---------------------------------------------------- | -------------------------------------------------------------- | ---- |
| 3.1  | 14      | An unknown foreground owner is recorded, not counted | Replace the test that asserts a violation; confirm on a device | S    |
| 3.2  | 12      | Schedule the next camera check in `finally`          | None: cover by re-running the browser reproduction             | S    |
| 3.3  | 17      | Clear and reopen the recording's camera tile         | None: check on a device by unplugging the camera               | S    |
| 3.4  | 16      | Move the countdown out of the status                 | None: check with NVDA                                          | S    |
| 3.5  | 21      | Report lost macOS checks as unverified               | The result says unverified after a native error                | S    |

### Phase 4: device lab

Unchanged from `project-audit-plan.md`, phase L, and still required before release. Run it on a build
from Phase 0 or later: results from builds on Electron 45.3.2 do not carry over. Add three rows to
`lab-results.md`: a UAC prompt during an interview (14), a power cut during recording (5 and 19), and
"Update now" with an upload pending (10).

### Phase 5: tidy

Findings 24 and 25, when next working in those files.

### Order

Phase 0 comes first and alone. Phases 1 and 2 share `interview-controller.ts` and
`interview-flow.ts`, so do them one after the other. Phase 3 is independent of both. The lab can start
as soon as Phase 0 is in, and repeats the recovery rows after Phase 2.

## 5. Not covered

- The real lockdown (kiosk, keyboard hook, closing apps) was not exercised: the e2e build leaves it
  off, and running it would have locked the working machine.
- macOS, Windows on ARM, code signing and a live update were not run.
- Nothing was tested against the production backend. Its handling of repeated answers is unknown.
- Finding 1 was confirmed on Windows only. The macOS build uses the same loader and Electron version,
  so expect the same there.
