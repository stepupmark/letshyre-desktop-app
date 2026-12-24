import type { ScoreBand } from "@shared/scorecard/scorecard.schema";

// Tailwind needs whole class names, so each band's classes are spelled out.
export const BAND_SOLID: Record<ScoreBand, string> = {
  low: "bg-band-low",
  partial: "bg-band-partial",
  strong: "bg-band-strong",
};
