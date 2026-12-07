import type { Scorecard } from "@shared/scorecard/scorecard.schema";

// Spoken and written answers are scored, not marked right or wrong.
export const isMarked = (key: Scorecard["sections"][number]["key"]) =>
  key !== "audio" && key !== "typing";
