export type Battery = { charging: boolean; level: number };
export type Readiness = { battery: Battery | null; freeMegabytes: number | null };
export type ReadinessState = "good" | "warn" | "bad";

// The camera, recording and checks drain a laptop fast: under 60% it is worth a word, under
// 30% it may not last the interview.
const HALF_BATTERY = 0.6;
const LOW_BATTERY = 0.3;
// The recording alone may hold about 110 MB until it uploads; the rest is room for the system.
export const MIN_FREE_MB = 1024;

export const gigabytes = (megabytes: number) => Math.floor(megabytes / 102.4) / 10;

export const powerState = (battery: Battery | null): ReadinessState | null => {
  if (!battery) return null;
  if (battery.charging || battery.level >= HALF_BATTERY) return "good";
  return battery.level < LOW_BATTERY ? "bad" : "warn";
};

export const diskState = (freeMegabytes: number | null): ReadinessState | null => {
  if (freeMegabytes === null) return null;
  return freeMegabytes < MIN_FREE_MB ? "bad" : "good";
};
