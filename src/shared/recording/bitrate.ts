// Picks the recording bitrate from the upload backlog (v1's adaptiveBitrate). Steps down
// while uploads fall behind and back up only after they keep pace for a while, so a brief
// dip does not make quality flap. 500 kbps is the floor: below it faces smear.
export const BITRATE_LADDER = [1_000_000, 750_000, 500_000] as const;

const STEP_DOWN_AT = 3;
const CALM_AT = 1;
const HOLD_MS = 45_000;
const STEP_UP_AFTER_MS = 180_000;

const at = (index: number): number => BITRATE_LADDER[index] ?? BITRATE_LADDER[0];

export const createBitrateController = () => {
  let level = 0;
  let changedAt = -Infinity;
  let calmSince: number | null = null;

  return {
    current: (): number => at(level),
    // The new bitrate, or null when it stays.
    observe: (backlog: number, now: number): number | null => {
      if (backlog > CALM_AT) calmSince = null;
      else calmSince ??= now;
      if (now - changedAt < HOLD_MS) return null;
      if (backlog >= STEP_DOWN_AT && level < BITRATE_LADDER.length - 1) {
        level += 1;
        changedAt = now;
        return at(level);
      }
      if (level > 0 && calmSince !== null && now - calmSince >= STEP_UP_AFTER_MS) {
        level -= 1;
        changedAt = now;
        calmSince = now;
        return at(level);
      }
      return null;
    },
  };
};
