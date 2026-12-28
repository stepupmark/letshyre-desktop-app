# 0029: One absence is one strike

Date: 2026-12-28. Settles findings 1 and 2 of [edge-case-audit.md](../edge-case-audit.md).

## Context

Closing the lid once could cost all three strikes: the sleep, the camera that had not reopened yet, and the
Windows lock screen after waking. A graphics driver reset can also minimise the window or drop full screen without
the candidate doing anything.

## Decision

- **A sleep or locked screen is one strike.** It lasts until the computer is awake and unlocked. During it, and for
  30 seconds after, `camera_lost` and `focus_lost` are recorded, not counted.
- **One more lock is part of it.** A sleep or lock within those 30 seconds is recorded only if the one before it cost
  a strike, so locking again and again still ends the interview.
- **Two window slips are only recorded.** The window is restored within a second. Another within a minute, one that
  cannot be restored within 5 seconds, or a third in the interview, is a strike.
- **A scan that could not look proves nothing.** A program it missed is neither counted nor taken for closed.

## Consequences

- A candidate gets 30 seconds after unlocking in which lost focus does not count. The sleep already cost a strike, and
  blocked programs, faces and phones still count.
- The live site only records leaving full screen, so the two now differ only on a repeat.
