import type { ScorecardItem } from "@shared/scorecard/scorecard.schema";

export type Change = { points: number; since: string | null };

// How the interview with this id compares with the scored one before it. The list comes
// newest first; interviews without a score are skipped.
export const changeSince = (items: readonly ScorecardItem[], id: string): Change | null => {
  const scored = items.filter((item) => item.score !== null);
  const at = scored.findIndex((item) => item.id === id);
  const now = scored[at]?.score;
  const before = scored[at + 1];
  if (at < 0 || now == null || before?.score == null) return null;
  return { points: now - before.score, since: before.takenAt };
};
