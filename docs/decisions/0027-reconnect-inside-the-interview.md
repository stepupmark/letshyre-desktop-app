# 0027: Reconnect inside the interview

Date: 2026-12-24. Settles finding 12 of [platform-audit.md](../platform-audit.md) and replaces the
"Disconnects" rule of [0026](./0026-no-lost-answers.md).

## Context

Three lost connections used to end the interview. The candidate could do nothing about them: the
taskbar is hidden, so there was no way to join another network. Opening Windows' own Wi-Fi panel would
also have opened the rest of quick settings (casting, VPN, screen sharing) during a locked interview.

## Decision

- **No ending.** Losing the internet never ends the interview. The number of drops and how long each
  lasted are still recorded.
- **Our own screen.** After two missed check-ins the question gives way to a list of nearby Wi-Fi networks,
  inside the locked window. It can list and join networks and turn Wi-Fi on, nothing else, and main
  refuses all three unless the interview is offline. The question stays loaded behind it.
- **The clock** waits up to 5 minutes in all per interview, then runs again while the candidate can still
  reconnect. After reconnecting there are 3 seconds before the question opens.
- **Our own outages.** When Windows reports internet for 15 seconds and our server still can't be reached, the
  screen says so and the clock waits up to 15 minutes in all. It is not unlimited, because a candidate who
  blocks our address looks the same.
- **Camera rules** for faces, phones and other devices only record while offline and for 20 seconds after, since
  the candidate may need a phone's hotspot or the router. A mismatched face, a camera that is off, other
  apps and leaving the window still count.
- **Login pages.** Networks that need a web login can't be used. After joining an open network, browsers
  that start within 60 seconds are closed and recorded, not counted.
- **Passwords** are always hidden, because the window is recorded. They go to Windows and are never
  logged or recorded, and neither is the network's name. One that fails is not left saved on the computer.
- **Location.** Windows hides nearby networks from apps without its location permission and asks once. The
  permissions step looks first, so the question comes up there and not behind the lock. It is optional.

## Consequences

- Windows only. On a Mac the screen explains how to reconnect, and the Mac joins networks it knows.
- A computer without that permission, or without Wi-Fi, gets the same instructions instead of the list.
- Networks that are hidden, use WEP, or need a username not already saved can't be joined.
- When time runs out offline, the answers are saved and sent at the next sign-in, as before.
- The pauses are kept by the app. Once the server keeps the deadline, it must accept them, or its
  heartbeat takes the paused time away again.
- The server's `disconnects` rule is no longer read. `network_disconnects` stays a known reason, for
  submissions an older version saved.
