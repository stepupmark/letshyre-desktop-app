import { useEffect, useEffectEvent, type RefObject } from "react";

const isTyping = (target: EventTarget | null) =>
  target instanceof HTMLElement &&
  (target.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName));

const modalOpen = () =>
  document.querySelector('[role="dialog"][data-open], [role="alertdialog"][data-open]') !== null;

// Alt+Left goes back as in a browser; Esc is left to dialogs.
export function useBackShortcut(
  button: RefObject<HTMLButtonElement | null>,
  onBack: () => void,
  disabled: boolean,
) {
  // A button on its way out, or under a dialog, is not the one the candidate means.
  const isLive = useEffectEvent(() => {
    const element = button.current;
    return Boolean(element?.isConnected && !element.closest("[inert]") && !modalOpen());
  });
  const goBack = useEffectEvent(() => {
    if (!disabled) onBack();
  });

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (!event.altKey || event.key !== "ArrowLeft" || event.repeat) return;
      // On macOS Option+Left moves by word in a text field.
      if (event.defaultPrevented || isTyping(event.target) || !isLive()) return;
      event.preventDefault();
      goBack();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);
}
