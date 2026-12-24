# 0028: Apps found during the interview are closed, not fatal

Date: 2026-12-24. Settles finding 3 of [platform-audit.md](../platform-audit.md) and replaces the last
open point of [0025](./0025-no-unfair-strikes.md).

## Context

A blocked app seen in two scans 3 seconds apart ended the interview without a word. The candidate had
already passed setup with everything closed, and behind the locked screen they have no taskbar to close
anything with. An app that opens by itself cost them the attempt. The site and 1.4.x close the app and
give a strike only if it stays.

## Decision

- **The app closes it.** Blocked apps, AI tools, renamed apps, overlays, hidden or suspicious windows and
  virtual devices with a running program are closed as soon as a scan finds them.
- **Closed in time is a warning.** The candidate is told which app it was. The same app opened again is a
  strike. One that comes back within 15 seconds restarted itself, so it is closed up to three more times first.
- **Still open is a strike,** with a Close button. It counts again every 30 seconds, and only the strike limit
  ends the interview. Pressing the button never costs anything.
- **One we are not allowed to close,** such as an app running as administrator, counts once and is
  recorded. A remote control app is the exception and goes on counting, since someone else may be answering.
- **Remote sessions and virtual machines** have no program to close, so they are strikes once a second scan
  sees them.
- **One app is one strike,** however many rules it breaks. Several apps stuck together share one.
- **Focus an app like this takes** from the window is not a second strike.
- **Our own failure** to close an app is recorded and never counts.
- The server can still set a rule to end the interview or only to flag. Flagged programs are left running.

The candidate is never given the taskbar or the unlocked screen to close something themselves.

## Consequences

- Closing is forced, so unsaved work in that app is lost. The rules step says so.
- An app that starts without a window is closed quietly, as before, often before the candidate sees it. One
  the candidate was warned about gets 4 seconds to show a window first, or whether it counted would depend
  on when the scan landed. If no window comes, it does not count.
- A cheating app run as administrator costs one strike and is then only a note for a reviewer. Starting one
  needs the desktop, which is locked, and setup refuses one that is already running.
- `interview.appClose` records the app, how it went and how long it was open. Until the server takes the log
  (finding 9), a reviewer sees it only on the candidate's computer.
