# 0023: The stage, the room plan and one type scale

Date: 2026-12-23. Updates [0018](./0018-type-and-width-tokens.md) (type sizes),
[0020](./0020-interview-and-scorecard-layout.md) (dark code editor) and
[0021](./0021-setup-header-and-flow.md) (motion past the usual limits).

## Context

The rules, consent and strike limits were set at 12px. Bold text and tabular figures made clocks and
decimals uneven. The class merger didn't know our own sizes, so `text-page` beside a colour could be
dropped. The screens shared parts but no idea that tied them together. The full plan is in
[ui-redesign-plan.md](../ui-redesign-plan.md).

## Decision

- **The stage:** a pale blue panel (`surface-tint`) at the start side, with the white sheet of
  controls beside it. `StageLayout` and `Stage` own it. In a narrow or cramped window the stage goes
  on top. Sign-in, Home, setup and the interview use it. In setup the stage holds what the
  step is about: the room, the camera, the voice, the two photos or the role.
- **The room plan:** one line drawing of the candidate's desk. A check, a permission or a violation
  colours the part of the room it is about. It repeats what the text says and is hidden from screen
  readers. Every violation code maps to a part, and a new code without one fails the typecheck.
- **Light only:** the code editor and code samples are light, like the rest of the app. Only the
  lockdown shields stay black.
- **Type:** the scale in `app.css` is the only source of sizes, and lint refuses others. 16px is the
  default, 14px is for supporting text and 12px for times and axis numbers. Nothing is heavier than 600.
- **Figures:** `font-figures` is the same typeface with equal-width digits only. `tabular-nums` also
  widened ":" and "." and left holes in clocks.
- **Class merger:** `lib/cn-tables.ts` is generated from `app.css` by the Vite plugin and committed.
  `cn` resolves to our merger everywhere, `components/ui` included, without editing those files.
- **Home:** the greeting, the attempts left and the ways to start are on the stage. The computer check
  is beside it and colours the room plan. No score is shown.
- **The score card:** the overall score, each question type and each communication score share one
  0 to 100 axis, with the overall line running through all of them. A strip of answers under it shows
  every result and jumps to it. The account page and the interview window share these parts.
- **Controls:** shadcn components first. Lint refuses a bare `<button>`, `<input>`, `<select>`,
  `<textarea>` or `<table>` outside `components/ui`. The code editor's text box is the one exception.
- **The door:** once main accepts the start, the stage spreads over the setup window, and the
  interview window opens in the same colour and uncovers the first question. It is drawn over the
  existing hand-over between the windows and changes nothing in the lockdown.
- **Motion:** three moments may run past 300 ms: the two photos meeting (600), the door into the
  interview (480 each way) and the score reveal (800). The scan line loops only while a scan runs.

## Consequences

- The first load grows by about 1 kB. The font is preloaded, so the first frame no longer shows
  Segoe UI.
- A theme change can rewrite `cn-tables.ts`; commit it with the change.
- `backgroundColor` in `setup-window.ts` and `interview-window.ts` repeats `background` and
  `surface-tint`; change them together.
