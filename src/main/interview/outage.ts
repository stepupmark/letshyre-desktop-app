import { performance } from "node:perf_hooks";
import type { OutageCause } from "@shared/interview/interview-machine";
import type { InternetLevel } from "@shared/wifi/wifi.schema";

// How long the clock waits in one interview, all outages together. Trouble on our side gets more,
// but not without end: a candidate who blocks our address looks the same from here.
export const PAUSE_LIMIT_MS: Record<OutageCause, number> = {
  network: 5 * 60_000,
  server: 15 * 60_000,
};

// Between reconnecting and the question opening again.
export const BACK_MS = 3000;

// Windows can go on reporting internet for a while after a router lost its line.
export const SERVER_CAUSE_AFTER_MS = 15_000;

export const createPauseBudget = (now: () => number = () => performance.now()) => {
  const usedMs: Record<OutageCause, number> = { network: 0, server: 0 };
  let running: { cause: OutageCause; since: number } | null = null;

  const settle = () => {
    if (!running) return;
    usedMs[running.cause] += now() - running.since;
    running = { ...running, since: now() };
  };

  return {
    start: (cause: OutageCause): void => {
      settle();
      running = { cause, since: now() };
    },
    stop: (): void => {
      settle();
      running = null;
    },
    // Time that passed without the monotonic clock seeing it, such as sleep.
    spend: (ms: number): void => {
      if (running) usedMs[running.cause] += Math.max(0, ms);
    },
    leftMs: (cause: OutageCause): number => {
      settle();
      return Math.max(0, Math.round(PAUSE_LIMIT_MS[cause] - usedMs[cause]));
    },
  };
};

// Whose trouble an outage is, from what Windows says about the internet while our server is out
// of reach. Until that has held for a while it counts as the candidate's connection.
export const createCauseWatch = (now: () => number = () => performance.now()) => {
  let onlineSince: number | null = null;
  return (level: InternetLevel): OutageCause => {
    if (level !== "internet") {
      onlineSince = null;
      return "network";
    }
    onlineSince ??= now();
    return now() - onlineSince >= SERVER_CAUSE_AFTER_MS ? "server" : "network";
  };
};
