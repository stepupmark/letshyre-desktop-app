// "4:05" or, with padded minutes, "04:05". Time left rounds up so 0:00 means it has run out;
// time taken rounds down so a take never shows a second it has not reached.
export const formatClock = (
  ms: number,
  {
    padMinutes = false,
    round = Math.ceil,
  }: { padMinutes?: boolean; round?: (n: number) => number } = {},
): string => {
  const total = Math.max(0, round(ms / 1000));
  const minutes = String(Math.floor(total / 60));
  return `${padMinutes ? minutes.padStart(2, "0") : minutes}:${String(total % 60).padStart(2, "0")}`;
};
