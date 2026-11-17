import {
  applyFaceVerdict,
  emptyFaceRun,
  RECHECK_MS,
  type FaceLimits,
  type FaceRun,
} from "@shared/vision/face-policy";
import type { VisionApi } from "@main/api/vision.api";
import { record } from "@main/journal/event-journal";
import { logger } from "@main/platform/logger";

// The service forgets registered faces when it restarts, so a lost session is registered
// again a couple of times before it counts as the service failing.
const MAX_REREGISTERS = 2;

type FaceMonitorOptions = {
  api: VisionApi;
  sessionId: string;
  reference: Uint8Array | null;
  limits: FaceLimits;
  onMismatchLimit: () => void;
  onCounted: (count: number, of: number) => void;
  requestFrame: (delayMs: number) => void;
};

const RETRY_DELAYS_MS = [2000, 5000, 15_000, 30_000];
// Identity checking off for longer than this is worth a reviewer's attention.
const OVERDUE_MS = 60_000;

// Checks camera frames against the photo from the identity step. Only verdicts the policy
// counts can end the interview; an unavailable service never does.
export const createFaceMonitor = (options: FaceMonitorOptions) => {
  let run: FaceRun = emptyFaceRun;
  let registered = false;
  let reregisters = 0;
  let inFlight = false;
  let stopped = false;
  let attempts = 0;
  let retry: NodeJS.Timeout | null = null;
  let overdueReported = false;
  const startedAt = Date.now();

  const register = async (): Promise<void> => {
    if (!options.reference || stopped) return;
    try {
      await options.api.registerFace(options.sessionId, options.reference);
      registered = true;
      record({ type: "face.registered", attempts: attempts + 1 });
    } catch (error) {
      logger.warn("face registration failed", error);
      record({ type: "face.registerFailed", attempt: attempts + 1 });
      if (!overdueReported && Date.now() - startedAt >= OVERDUE_MS) {
        overdueReported = true;
        record({ type: "face.registerOverdue" });
      }
      const delay = RETRY_DELAYS_MS[Math.min(attempts, RETRY_DELAYS_MS.length - 1)];
      attempts += 1;
      if (!stopped) retry = setTimeout(() => void register(), delay);
    }
  };

  if (options.reference) void register();
  else record({ type: "face.noReference" });

  return {
    frame: async (jpeg: Uint8Array): Promise<void> => {
      if (stopped || inFlight || !registered) return;
      inFlight = true;
      try {
        const verdict = await options.api.verify(options.sessionId, jpeg);
        if (stopped) return;
        if (verdict.kind === "notRegistered" && reregisters < MAX_REREGISTERS) {
          reregisters += 1;
          registered = false;
          await register();
          return;
        }
        const result = applyFaceVerdict(run, verdict, options.limits);
        run = result.run;
        if (verdict.kind !== "match") {
          record({ type: "face.verdict", verdict: verdict.kind, action: result.action });
        }
        if (result.action === "recheck") options.requestFrame(RECHECK_MS);
        if (result.action === "counted") options.onCounted(run.total, options.limits.total);
        if (result.action === "terminate") options.onMismatchLimit();
      } finally {
        inFlight = false;
      }
    },
    stop: () => {
      stopped = true;
      if (retry) clearTimeout(retry);
    },
  };
};

export type FaceMonitor = ReturnType<typeof createFaceMonitor>;
