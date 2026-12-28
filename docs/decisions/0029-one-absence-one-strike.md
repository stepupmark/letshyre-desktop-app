# 0029: One absence is one strike

Date: 2026-12-28. Settles findings 1 and 2 of [edge-case-audit.md](../edge-case-audit.md).

## Context

Closing the lid once could cost all three strikes: the sleep, the camera that had not reopened yet, and the
Windows lock screen after waking. A graphics driver reset can also minimise the window or drop full screen without
the candidate doing anything.

## Decision

- **A sleep or locked screen is one strike.** For 30 seconds after waking, `camera_lost`, `system_suspend` and
  `focus_lost` are recorded, not counted. A second sleep in that time does not extend it.
- **The first window slip is only recorded.** The window is restored within a second. Another within a minute, or one
  that cannot be restored within 5 seconds, is a strike.
- **A scan that could not look proves nothing.** A program it missed is neither counted nor taken for closed.

## Consequences

- A candidate gets 30 seconds after waking in which lost focus does not count. The sleep already cost a strike, and
  blocked programs, faces and phones still count.
- The live site only records leaving full screen, so the two now differ only on a repeat.
