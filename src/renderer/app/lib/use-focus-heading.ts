import { useEffect } from "react";

// When the focused control left with the old screen, focus goes to the new heading.
export function useFocusHeading(swapped: boolean): void {
  useEffect(() => {
    if (!swapped || document.activeElement !== document.body) return;
    const heading = document.querySelector("main h1");
    if (!(heading instanceof HTMLElement)) return;
    heading.tabIndex = -1;
    heading.focus({ preventScroll: true });
  }, [swapped]);
}
