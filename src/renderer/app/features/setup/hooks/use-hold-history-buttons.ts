import { useEffect } from "react";

const BACK_BUTTON = 3;
const FORWARD_BUTTON = 4;

// A mouse's side buttons would move window history behind main's back; setup moves only
// through its own links.
export function useHoldHistoryButtons() {
  useEffect(() => {
    const hold = (event: MouseEvent) => {
      if (event.button === BACK_BUTTON || event.button === FORWARD_BUTTON) event.preventDefault();
    };
    window.addEventListener("mouseup", hold);
    return () => window.removeEventListener("mouseup", hold);
  }, []);
}
