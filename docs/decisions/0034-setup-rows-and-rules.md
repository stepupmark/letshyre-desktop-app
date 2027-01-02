# 0034: One row for setup, and rules by consequence

Date: 2027-01-02. Replaces the setup width, the blocked security layout and the Do and Don't rules of
[0024](./0024-panels-and-setup-bar.md).

## Context

The setup pages were tidy but plain. Short rows sat in a 960px column with the button far from its label, most pages
left a third of the window empty, and the title, ticks and footer repeated each other. Rules showed the same rule
twice and kept the one about a face that doesn't match in a dialog.

## Decision

- **Column:** `max-w-setup` is 768px of content. The space above the title grows with the window.
- **One row:** `FactRow` has an icon, a name, what we know about it and its state. It stacks where it has little
  room, such as the security dialog and 200% text. Security, Devices and advice all use it.
- **One blue button:** Continue is grey until it can be pressed.
- **Security:** the scan and its result are the same list. When something is open, one panel lists what to close and
  what to fix by hand, and a line names the checks that are clear.
- **Devices:** one button allows the camera and microphone. A refused device gets its own Try again.
- **Role:** Find role sits beside the search field. Skills are plain text unless they can be taken out.
- **Rules:** grouped by what happens: ends the interview, adds a strike, never a strike. Practice says that nothing is
  recorded.
- **Store apps:** their logo comes from the app's own package, since Windows gives their program a blank icon.

## Consequences

- The live camera view is narrower, about 430px at 1280×800.
- The camera and microphone can no longer be allowed one at a time.
