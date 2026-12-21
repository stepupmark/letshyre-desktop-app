# 0021: Setup without a header, and its step flow

Date: 2026-12-21.

## Context

The setup screens, from the security check to the rules, are being redesigned from an outside
HTML reference with six steps: Access, Voice, Photo, Verify, Role and Rules. The reference has no
account menu during setup. It reveals results as the candidate types, and it shows a role
duration and a "previous role" that our API doesn't have. Setup used to share the account bar,
so a candidate could open Profile or Score cards mid-setup and lose their place.

## Decision

- **No header:** setup has no bar at all: no logo, account menu, help, display menu or exit.
  The page starts with a "Step N of 6" counter and the step's name above the title. The security
  check comes before the six steps and has no counter. The way out is Back, step by step, to
  Home; Back on the security check leaves setup.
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
- **Look and motion:** the screens follow the design reference closely. Setup sits on a white
  canvas in a 780px column (`max-w-setup`), with 22px titles (`text-heading`), rows and cards on
  the `subtle` fill, and a footer under a hairline. The reference's motion is kept as drawn,
  even where it goes past the usual limits: steps glide 12px at 280ms, the result photos part
  20px over 480ms with the mark scaling from 0.86, and rows, chips and role cards rise in a
  stagger. Loops run only while they show something live: the permission check, the recording
  ring, the verify scan and the role search. Primary blue stays on the main actions where the
  reference uses near-black.
- **Left out:** "Test speaker", a role duration, and any field the API doesn't send.

## Consequences

Display settings and the account menu can't be reached during setup, and leaving from a late
step takes several Backs. Tests leave setup the same way.
