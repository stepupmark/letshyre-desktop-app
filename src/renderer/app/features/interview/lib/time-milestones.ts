// Read out once each, never per tick. Under a minute the clock is already red on screen.
export const MILESTONES = [300_000, 120_000, 60_000, 30_000] as const;

export type Milestone = (typeof MILESTONES)[number];

export const milestoneFor = (leftMs: number): Milestone | null =>
  MILESTONES.filter((mark) => leftMs <= mark).at(-1) ?? null;
