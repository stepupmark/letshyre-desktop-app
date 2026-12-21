import { useEffect, useEffectEvent, useState } from "react";

const FROM = 3;

// Space belongs to whatever control has focus, and to nothing under a dialog.
const spaceIsFree = (target: EventTarget | null) =>
  !(
    target instanceof HTMLElement && target.closest("button, input, select, textarea, a, [role]")
  ) &&
  document.querySelector('[role="dialog"][data-open], [role="alertdialog"][data-open]') === null;

// A 3-2-1 before the photo, so the candidate can settle and look at the camera. It stops if the
// checks stop passing, and Space starts it.
export function useCaptureCountdown(canCapture: boolean, onCapture: () => void) {
  const [count, setCount] = useState<number | null>(null);
  if (count !== null && !canCapture) setCount(null);

  const capture = useEffectEvent(onCapture);
  useEffect(() => {
    if (count === null) return undefined;
    const timer = window.setTimeout(() => {
      if (count > 1) {
        setCount(count - 1);
        return;
      }
      setCount(null);
      capture();
    }, 1000);
    return () => window.clearTimeout(timer);
  }, [count]);

  const start = () => {
    if (canCapture) setCount(FROM);
  };
  const onSpace = useEffectEvent((event: KeyboardEvent) => {
    if (event.code !== "Space" || event.repeat || !spaceIsFree(event.target)) return;
    event.preventDefault();
    if (count === null) start();
  });
  useEffect(() => {
    window.addEventListener("keydown", onSpace);
    return () => window.removeEventListener("keydown", onSpace);
  }, []);

  return { count, start, cancel: () => setCount(null) };
}
