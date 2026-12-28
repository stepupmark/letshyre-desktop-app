import type { ViolationCode, ViolationDecision } from "@shared/interview/violation-policy";
import {
  codesSeen,
  createCameraIncidents,
  localFindings,
  type CameraHint,
} from "@shared/vision/camera-incidents";
import type { DetectFinding } from "@shared/vision/detect-rules";
import { FRAME_GAP_MS } from "@shared/vision/feed-watch";
import type { VisionApi } from "@main/api/vision.api";
import { record } from "@main/journal/event-journal";

// While a finding builds up, frames come this often instead of every five seconds.
const BURST_MS = 1000;
// Enough quick frames to carry an empty seat past its grace period.
const MAX_BURSTS = 9;
const HINT_GAP_MS = 5000;
// On-device samples confirm on three of the last four.
const LOCAL_WINDOW = 4;
const LOCAL_NEEDED = 3;
const GAZE_SHARE_MS = 60_000;
// A television stays where it is, so one note a minute is enough.
const SCREEN_NOTE_MS = 60_000;

export const OUTAGE_HINT_MS = 30_000;
export const OUTAGE_FALLBACK_MS = 60_000;

export type OutageStep = "hint" | "fallbackOn" | "fallbackOff" | null;

// A vision host that stops answering while our own API still does gets a hint, then the
// on-device checks. It never strikes: our outage and a host the candidate blocked look the
// same from here, so a reviewer decides. An API that is down too is the network.
const createVisionOutage = () => {
  let since: number | null = null;
  let stage = 0;
  return (available: boolean, apiUp: boolean, now: number): OutageStep => {
    if (available) {
      const wasFallback = stage >= 2;
      since = null;
      stage = 0;
      return wasFallback ? "fallbackOff" : null;
    }
    if (!apiUp) {
      since = null;
      return null;
    }
    since ??= now;
    const elapsed = now - since;
    if (stage < 2 && elapsed >= OUTAGE_FALLBACK_MS) {
      stage = 2;
      return "fallbackOn";
    }
    if (stage < 1 && elapsed >= OUTAGE_HINT_MS) {
      stage = 1;
      return "hint";
    }
    return null;
  };
};

type CameraMonitorOptions = {
  api: VisionApi;
  heldMs: number;
  report: (code: ViolationCode, apps: string[]) => ViolationDecision | null;
  requestFrame: (delayMs: number) => void;
  hint: (hint: CameraHint) => void;
  apiUp: () => boolean;
  onFallback: (on: boolean) => void;
  // Each code the frame shows, counted or not, for the warning's live state.
  seen: (code: ViolationCode) => void;
  // The frame behind a strike that landed.
  evidence: (code: ViolationCode, jpeg: Uint8Array) => void;
  // Practice sends no frames anywhere: only the on-device checks run.
  localOnly?: boolean;
};

// Sends camera frames to the detector and turns what it sees into strikes. A detector that
// cannot answer never counts.
export const createCameraMonitor = (options: CameraMonitorOptions) => {
  const incidents = createCameraIncidents({ heldMs: options.heldMs });
  const local = createCameraIncidents({
    heldMs: options.heldMs,
    window: LOCAL_WINDOW,
    needed: LOCAL_NEEDED,
  });
  const outage = createVisionOutage();
  let inFlight = false;
  let stopped = false;
  let fallback = options.localOnly === true;
  let bursts = 0;
  const hinted = new Map<CameraHint, number>();
  let gaze: { at: number; away: boolean }[] = [];
  let gazeReportedAt = performance.now();
  let screenNotedAt = -Infinity;

  const hint = (each: CameraHint, now: number) => {
    if (now - (hinted.get(each) ?? -Infinity) < HINT_GAP_MS) return;
    hinted.set(each, now);
    record({ type: "camera.hint", hint: each });
    options.hint(each);
  };

  const strike = (
    source: typeof incidents,
    findings: DetectFinding[],
    now: number,
    jpeg: Uint8Array | null,
  ) => {
    for (const code of codesSeen(findings)) options.seen(code);
    const { due, pending, hints } = source.observe(findings, now);
    for (const each of hints) hint(each, now);
    for (const struck of due) {
      const decision = options.report(struck.code, struck.labels);
      if (decision !== "strike" && decision !== "terminate") continue;
      source.landed(struck.key, now);
      if (jpeg) options.evidence(struck.code, jpeg);
    }
    return pending;
  };

  // The share of the last minute spent looking away, for a reviewer until it is tuned.
  const trackGaze = (findings: DetectFinding[], now: number) => {
    gaze = [
      ...gaze.filter((sample) => now - sample.at < GAZE_SHARE_MS),
      { at: now, away: findings.some((finding) => finding.kind === "notLooking") },
    ];
    if (now - gazeReportedAt < GAZE_SHARE_MS) return;
    gazeReportedAt = now;
    const share = gaze.filter((sample) => sample.away).length / gaze.length;
    record({ type: "camera.gazeShare", share: Math.round(share * 100) / 100 });
  };

  const noteScreen = (findings: DetectFinding[], now: number) => {
    if (now - screenNotedAt < SCREEN_NOTE_MS) return;
    if (!findings.some((finding) => finding.kind === "screen")) return;
    screenNotedAt = now;
    record({ type: "camera.screenSeen" });
  };

  const onOutage = (step: OutageStep, now: number) => {
    if (step === null) return;
    record({ type: "camera.visionOutage", step });
    if (step === "hint") hint("checksUnavailable", now);
    if (step === "fallbackOn" || step === "fallbackOff") {
      fallback = step === "fallbackOn";
      options.onFallback(fallback);
    }
  };

  if (fallback) options.onFallback(true);

  return {
    frame: async (jpeg: Uint8Array): Promise<void> => {
      if (stopped || inFlight || options.localOnly) return;
      inFlight = true;
      try {
        const findings = await options.api.detect(jpeg);
        if (stopped) return;
        const now = performance.now();
        onOutage(outage(findings !== null, options.apiUp(), now), now);
        if (!findings) {
          record({ type: "camera.unavailable" });
          return;
        }
        trackGaze(findings, now);
        noteScreen(findings, now);
        const pending = strike(incidents, findings, now, jpeg);
        bursts = pending ? bursts + 1 : 0;
        if (pending && bursts <= MAX_BURSTS) options.requestFrame(BURST_MS);
      } finally {
        inFlight = false;
      }
    },

    // An on-device sample; it only counts while the cloud checks don't answer.
    local: (faces: number, phone: number | null): void => {
      if (stopped || !fallback) return;
      strike(local, localFindings(faces, phone), performance.now(), null);
    },

    stop: () => {
      stopped = true;
    },
  };
};

export type CameraMonitor = ReturnType<typeof createCameraMonitor>;

// A check this late means the computer slept, so the camera gets its full wait again.
const LATE_CHECK_MS = 15_000;

// Raises one `camera_lost` per silent gap; a frame resets it.
export const createFrameWatchdog = (onLost: () => void, now: () => number = Date.now) => {
  let last = now();
  let checkedAt = last;
  return {
    frame: () => {
      last = now();
    },
    check: () => {
      if (now() - checkedAt > LATE_CHECK_MS) last = now();
      checkedAt = now();
      if (now() - last < FRAME_GAP_MS) return;
      last = now();
      onLost();
    },
  };
};
