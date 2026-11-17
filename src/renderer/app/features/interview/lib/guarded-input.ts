import type { SyntheticEvent } from "react";

const block = (event: SyntheticEvent) => event.preventDefault();

// Answers are typed here: nothing pasted, dropped or copied out, and none of the browser's
// own spelling or completion help.
export const guardedInputProps = {
  onPaste: block,
  onCopy: block,
  onCut: block,
  onDrop: block,
  onContextMenu: block,
  spellCheck: false,
  autoCapitalize: "off",
  autoComplete: "off",
  autoCorrect: "off",
} as const;
