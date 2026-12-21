# 0021: Setup header and step flow

Date: 2026-12-21.

## Context

The setup screens, from the security check to the rules, are being redesigned from an outside
HTML reference with six steps: Access, Voice, Photo, Verify, Role and Rules. The reference has no
account menu during setup. It reveals results as the candidate types, and it shows a role
duration and a "previous role" that our API doesn't have. Setup used to share the account bar,
so a candidate could open Profile or Score cards mid-setup and lose their place.

## Decision

- **Header:** setup has its own header instead of the account bar. It holds the logo, a "Step
  N of 6" counter with the step's name, a devices-ready badge once permissions pass, Help,
  Display and Exit setup. The security check comes before the six steps and shows its name
  only. A counter replaced a bar of numbered circles, which took the header's width and said
  no more. Exit setup goes through the existing leave dialog, so it is the
  only way out and always asks first.
- **Identity stages in the counter:** voice, photo and the result count as separate steps but
  stay one session step in main. The renderer publishes the current stage through a small
  zustand store, and main still moves the session only on its own evidence.
- **Footer:** every step uses the same footer: Back on the left, then status or error, then the
  actions. Back also answers Alt+Left.
- **Photo:** Capture photo starts a 3-2-1 that Space can also start. It stops if the liveness
  checks stop passing.
- **Role:** the lookup still runs only on submit, because it is a backend call. Matches and
  skills show under the search field instead of replacing it. There is no "use as typed" option,
  because that would skip main's validation.
- **Rules:** Do and Don't cards, with every limit in a Full proctoring rules dialog. Start
  interview uses `aria-disabled` while the box is unticked, so a press explains why nothing
  happened. `role.current` is allowed in the rules step so the chosen role can sit beside the
  title.
- **Left out:** "Test speaker", a role duration, and any field the API doesn't send.

## Consequences

The account menu can't be reached during setup; tests leave setup through Exit setup.
