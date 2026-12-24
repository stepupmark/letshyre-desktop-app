# 0025: No strikes for what the candidate did not do

Date: 2026-12-24. Follows findings 1, 2, 4 and 5 of [platform-audit.md](../platform-audit.md).

## Context

Four ordinary events could end an honest interview: our camera service going down, a camera that
drops out for a moment, a Windows prompt taking focus, and a television in the room. The site and the
1.4.x app stopped counting these on 2026-12-04. A false ending costs a candidate their attempt, with
no appeal in the moment.

## Decision

- **Camera service down:** never counts. After 30 s the candidate is told, after 60 s the on-device
  checks take over, and the outage is recorded. The `camera_checks_blocked` strike is gone.
- **Camera gone:** opened again after 0.5, 1, 2 and 4 s, then every 5 s, and at once when a device is
  plugged in. A camera muted for 3 s is let go and opened again. While it is off its black picture is
  not checked, so it cannot count as an empty seat or a covered lens. After 20 s without a picture it
  still counts as `camera_lost`, and again every 30 s, or unplugging it would switch the checks off.
- **Windows prompts:** the list from 1.4.x, plus the lock screen, does not count. The prompt has to run
  from the Windows folder or as the system, so a renamed program is still a strike.
- **Televisions and monitors seen by the camera:** recorded once a minute for a reviewer, never
  counted. A second display connected to this computer is still caught by the display check.

## Consequences

- A candidate who blocks only the camera service is not stopped. The on-device checks still see faces
  and phones and the recording goes on, but nothing confirms it is still the same person.
- What is recorded for a reviewer stays on the candidate's computer until the server takes the log
  (finding 9). Until then a reviewer has only the recording.
- A monitor on a second computer, in view of the camera, is a note for a reviewer instead of a strike.
- Blocked apps, AI tools and remote sessions still ended the interview on the second scan. Decision
  [0028](./0028-close-apps-in-the-interview.md) replaced that.
- Another program that takes focus for more than a second is still a strike.
