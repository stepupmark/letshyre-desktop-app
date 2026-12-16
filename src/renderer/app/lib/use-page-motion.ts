import { useState } from "react";

export type PageMotion = "page-forward" | "page-back" | "page-fade";

// Chosen in the same render as the new page, so the view transition already carries it.
// A deeper rank in the same group goes forward, a shallower one back; anything else fades.
export function usePageMotion(group: string, rank: number): PageMotion {
  const [last, setLast] = useState({ group, rank });
  const [motion, setMotion] = useState<PageMotion>("page-fade");
  if (last.group !== group || last.rank !== rank) {
    setLast({ group, rank });
    setMotion(
      last.group !== group || last.rank === rank
        ? "page-fade"
        : rank > last.rank
          ? "page-forward"
          : "page-back",
    );
  }
  return motion;
}
