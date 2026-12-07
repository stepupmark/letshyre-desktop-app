# 0017: Freeze and sweep when closing apps, and keep them closed

Date: 2026-12-07.

## Context

Close ended an app's processes one at a time, children first, waiting up to 2 s on each, then
watched for 2.5 s. New Teams watches its WebView2 and its native-module child: when one dies it
starts a fresh `ms-teams.exe` (`--restart-reason=22`) before the parent's turn comes. Every Close
reported `respawned`, and the copy told the candidate to turn off an auto-start setting that was
not the cause. An app that was closed could also come back during setup unnoticed until the
next guard tick, and during the interview a background relaunch was closed at most once a minute.

## Decision

- The close plan runs parents first. The sentinel suspends the whole tree (`NtSuspendProcess`,
  `SIGSTOP` on macOS), then ends it, so no supervisor sees a child die. A process it froze but
  could not end is resumed.
- Close sweeps: after each round it polls every 250 ms and starts another round as soon as
  anything matching appears, up to four rounds and 6 s. `closed` needs 1.5 s with nothing
  matching; `respawned` now means something outside the tree keeps starting it.
- Every app the candidate closes, and every background app closed in the interview, joins a
  keep-closed list held by the sentinel. The sentinel's 500 ms start watch closes it again the
  moment it starts, with no round trip to main. Main re-sends the list to a restarted sentinel
  and clears it when the session returns to sign-in or the interview is done. Enforcement pauses
  while main is silent, like the lockdown.
- `msteams_autostarter.exe` is a companion of new Teams.

## Consequences

- A relaunch during the interview is closed within about half a second. A relaunch with a
  window can still be seen by a detection tick first and counts as before.
- The app never changes startup entries, scheduled tasks or services; it only ends processes
  for the length of the session.
- If the sentinel dies between suspending and ending a tree, those processes stay frozen until
  the candidate ends them. The window is a few milliseconds.
