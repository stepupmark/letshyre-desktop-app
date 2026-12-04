import type { ScoreBand } from "@shared/scorecard/scorecard.schema";

// Tailwind needs whole class names, so each band's classes are spelled out.
export const BAND_SOLID: Record<ScoreBand, string> = {
  low: "bg-band-low",
  partial: "bg-band-partial",
  strong: "bg-band-strong",
};

export const BAND_SOFT: Record<ScoreBand, string> = {
  low: "bg-band-low-muted",
  partial: "bg-band-partial-muted",
  strong: "bg-band-strong-muted",
};

export const BAND_TEXT: Record<ScoreBand, string> = {
  low: "text-band-low",
  partial: "text-band-partial",
  strong: "text-band-strong",
};
