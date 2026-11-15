# 0005: Phase 4 interview and lockdown

Date: 2026-11-15. Verified on Windows 11 with the built app, the mock backend (four questions
of each kind and a score card) and Chromium's fake camera and microphone. Not run against the
real API, on macOS, or from a packaged build.

## Main runs the interview

The interview is a pure state machine (`shared/interview/interview-machine.ts`) with a
controller in main around it. The renderer only shows main's state and sends answers.

- **Clock.** Main's monotonic clock decides when time is up, so changing the system clock buys
  nothing. The window is sent time left, not a deadline.
- **Auto-submit** fires once, for the first of: strike limit, network drops, time up, a
  terminating violation, or the candidate leaving. Later triggers cannot change the reason. A
  failed submit is retried every 10 seconds and when the network returns.
- **Drafts** are kept in main, so an auto-submit sends the unfinished answer.
- **Network drops** are counted from `net.isOnline()` in main, not the page's events.

## Violations

| Kind                                                                                         | Effect                                |
| -------------------------------------------------------------------------------------------- | ------------------------------------- |
| Blocked app, AI tool, renamed app, automation, remote session, VM, checks unverified 3 times | Ends the interview                    |
| Overlay, hidden window, suspicious window, virtual camera or audio                           | Strike first, ends it the second time |
| Extra display, focus lost, minimise, close attempt, fullscreen exit                          | Strike                                |

The same violation within 15 seconds counts once, and a strike within 10 seconds of the last
one is held back without being counted (`shared/interview/violation-policy.ts`). Detection runs
once at the start, every 5 seconds, and at once when a blocked app starts or a display is
plugged in.

## Lockdown

- **Interview window** is created already locked: kiosk, fullscreen, always on top at
  screen-saver level, content protection on. A 1-second watchdog restores focus, fullscreen and
  minimise, and reports each as a violation. Other displays get black shields.
- **Keyboard hook** (Windows key, Alt+Tab, Alt+Esc, Ctrl+Esc) runs in a worker thread inside
  the sentinel with its own message loop, re-installed every 5 seconds.
- **Taskbar** is hidden and re-hidden every second. A restore file is written first.
- **Dead man's switch.** After 10 seconds without a ping from main the sentinel releases the
  keys and taskbar, and locks again when main answers.
- **Emergency chord** Ctrl+Alt+Shift+E always opens the exit dialog. Leaving after the first
  question submits the interview as `candidate_exit`; leaving before it uses no attempt.

Touchpad gestures, virtual desktops and the separate Win32 desktop (plan section 12, item 13)
are not done. Changing touchpad settings writes the candidate's registry, which needs your
decision.

## Not in this phase

- Camera, face match, phone detection and recording (Phase 5). Face mismatch has its
  termination reason but nothing triggers it yet.
- Voice answers are recorded and submitted; the voice enrolment and comparison the site logged
  for reviewers are not.
- Resuming after a crash. The lockdown is undone on next launch, but the interview is not
  resumed; that needs the backend to say whether the session is still open.
- The site's held-incident strike policy, which is about camera findings, comes with Phase 5.

## Verified here

- Setup → Start interview: the setup window closes, the locked window opens, taskbar hidden.
- All four question types answered through the UI, including a recorded voice answer; the
  mock received each answer and the score page showed the card.
- Back to dashboard: the setup window returns and the taskbar is back.
- A blurred window became strike 1 of 3 and focus came back on its own.
- Teams running (with the developer clean-scan switch turned off mid-interview) ended the
  interview within one check; the mock received `reason=electron_security`.
- The Windows key did nothing while locked, and opened Start once unlocked.
- Main paused in the debugger: the taskbar came back after 10 seconds and was hidden again when
  main resumed.
- Main force-killed while locked: the taskbar stayed hidden until the next launch, which
  restored it and removed the restore file.
- Leaving from the pre-start screen unlocked without a start request.

## Strings

New strings are English only (`interviewWindow.*` in `desktop.json`); other languages fall back.
