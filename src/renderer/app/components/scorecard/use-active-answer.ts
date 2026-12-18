import { useEffect, useState } from "react";

// Matches the cards' scroll-mt-24, so a card counts as current once it reaches that line.
const TOP_OFFSET_PX = 96;

// The answer card nearest the top of the window, for the jump list. `idList` is the card ids
// joined with commas, so the observer is only rebuilt when the cards change.
export function useActiveAnswer(idList: string): string | null {
  const [active, setActive] = useState<string | null>(null);

  useEffect(() => {
    const elements = idList
      .split(",")
      .map((id) => document.getElementById(id))
      .filter((element) => element !== null);
    if (elements.length === 0) return undefined;
    const tops = new Map<string, number>();
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) tops.set(entry.target.id, entry.boundingClientRect.top);
          else tops.delete(entry.target.id);
        }
        let nearest: string | null = null;
        let nearestTop = Infinity;
        for (const [id, top] of tops) {
          if (top < nearestTop) {
            nearest = id;
            nearestTop = top;
          }
        }
        if (nearest) setActive(nearest);
      },
      { rootMargin: `-${TOP_OFFSET_PX}px 0px -50% 0px` },
    );
    for (const element of elements) observer.observe(element);
    return () => observer.disconnect();
  }, [idList]);

  return active;
}
