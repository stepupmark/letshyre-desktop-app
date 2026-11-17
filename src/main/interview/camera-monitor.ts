import type { ViolationCode, ViolationDecision } from "@shared/interview/violation-policy";
import { createCameraIncidents, type CameraHint } from "@shared/vision/camera-incidents";
import type { VisionApi } from "@main/api/vision.api";
import { record } from "@main/journal/event-journal";

// While a finding builds up, frames come this often instead of every five seconds.
const BURST_MS = 1000;
// Enough quick frames to carry an empty seat past its grace period.
const MAX_BURSTS = 9;
// The same hint is not repeated sooner than this.
const HINT_GAP_MS = 5000;

type CameraMonitorOptions = {
  api: VisionApi;
  heldMs: number;
  report: (code: ViolationCode, apps: string[]) => ViolationDecision | null;
  requestFrame: (delayMs: number) => void;
  hint: (hint: CameraHint) => void;
};

// Sends camera frames to the detector and turns what it sees into strikes. A detector
// that cannot answer never counts against the candidate.
export const createCameraMonitor = (options: CameraMonitorOptions) => {
  const incidents = createCameraIncidents({ heldMs: options.heldMs });
  let inFlight = false;
  let stopped = false;
  let bursts = 0;
  const hinted = new Map<CameraHint, number>();

  return {
    frame: async (jpeg: Uint8Array): Promise<void> => {
      if (stopped || inFlight) return;
      inFlight = true;
      try {
        const findings = await options.api.detect(jpeg);
        if (stopped) return;
        if (!findings) {
          record({ type: "camera.unavailable" });
          return;
        }
        const now = performance.now();
        const { due, pending, hints } = incidents.observe(findings, now);
        for (const hint of hints) {
          if (now - (hinted.get(hint) ?? -Infinity) < HINT_GAP_MS) continue;
          hinted.set(hint, now);
          options.hint(hint);
        }
        for (const strike of due) {
          const decision = options.report(strike.code, strike.labels);
          if (decision === "strike" || decision === "terminate") incidents.landed(strike.key, now);
        }
        bursts = pending ? bursts + 1 : 0;
        if (pending && bursts <= MAX_BURSTS) options.requestFrame(BURST_MS);
      } finally {
        inFlight = false;
      }
    },
    stop: () => {
      stopped = true;
    },
  };
};

export type CameraMonitor = ReturnType<typeof createCameraMonitor>;

// No frame for this long while live means the camera is gone or covered with a dead feed.
export const FRAME_GAP_MS = 20_000;

// Raises one `camera_lost` per silent gap; a frame resets it.
export const createFrameWatchdog = (onLost: () => void, now: () => number = Date.now) => {
  let last = now();
  return {
    frame: () => {
      last = now();
    },
    check: () => {
      if (now() - last < FRAME_GAP_MS) return;
      last = now();
      onLost();
    },
  };
};
