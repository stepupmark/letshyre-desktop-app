import { randomBytes } from "node:crypto";
import { statfs } from "node:fs/promises";
import { join } from "node:path";
import { app, desktopCapturer, screen, session, type BrowserWindow } from "electron";
import { createBitrateController } from "@shared/recording/bitrate";
import type { RecordingApi } from "@main/api/recording.api";
import { record, type InterviewScope } from "@main/journal/event-journal";
import { logger } from "@main/platform/logger";
import { protectedFile } from "@main/platform/protected-file";
import { createRecorderWindow } from "@main/windows/recorder-window";
import { broadcast, registerWindow, windowsWithRole } from "@main/windows/window-registry";
import { createSpillStore, scopeOf, type SpillStore } from "./spill-store";
import { createUploadQueue, type UploadQueue } from "./upload-queue";

// The page gets this long to flush its last chunk before the window goes.
const STOP_GRACE_MS = 10_000;
// Chunks stay on disk until the upload completes; this is about an hour at the top bitrate.
const MIN_FREE_BYTES = 500 * 1024 ** 2;
// A failure or a stalled upload shows as trouble for this long.
const TROUBLE_SHOWN_MS = 30_000;
// A page that keeps failing would only take the machine down with it.
const MAX_RESTARTS = 3;
const RESTART_WINDOW_MS = 10 * 60_000;
const RESTART_DELAY_MS = 2000;
// Three missed 15-second chunks: the recorder page has stopped or never started.
const SILENCE_MS = 45_000;
// Counted in ticks, so a sleeping computer does not look like a silent page.
const QUIET_TICK_MS = 15_000;
const MAX_QUIET_TICKS = 4;

type CaptureSource = "screen" | "interview";

const loadKey = async (dir: string): Promise<Buffer> => {
  const file = protectedFile(join(dir, "recording.key"));
  const stored = await file.read(true);
  const existing = Buffer.from(stored ?? "", "base64");
  if (existing.length === 32) return existing;
  const key = randomBytes(32);
  // Without the keystore the key lives in memory only: chunks stay sealed but cannot resume.
  if (!(await file.write(key.toString("base64"))))
    logger.warn("OS keystore unavailable; interrupted recordings will not resume");
  return key;
};

// Recording trouble is logged and never blocks the interview.
export const createScreenRecorder = (
  api: RecordingApi,
  getCandidateId: () => string | null,
  onLateLoss: (scope: InterviewScope) => void,
) => {
  let store: Promise<SpillStore> | null = null;
  let window: BrowserWindow | null = null;
  let queue: UploadQueue | null = null;
  let nextCapture: CaptureSource | null = null;
  let restarts: number[] = [];
  let restarting: ReturnType<typeof setTimeout> | null = null;
  let watch: ReturnType<typeof setInterval> | null = null;
  let quietTicks = 0;
  // The page records nothing until its next chunk arrives.
  let down = false;
  let gaveUp = false;
  // An interview whose recording could not be set up on disk yet.
  let unsaved: InterviewScope | null = null;
  let stopped: (() => void) | null = null;
  let stopping: Promise<void> | null = null;
  // Uploads with a queue in this run, so a leftover scan never starts a second one.
  const queued = new Set<string>();
  const sending = new Map<UploadQueue, string>();
  let troubleAt = -Infinity;
  let lastChunkAt = 0;
  const trouble = () => {
    troubleAt = Date.now();
  };
  const bitrate = createBitrateController();

  const ready = (): Promise<SpillStore> => {
    const dir = join(app.getPath("userData"), "recordings");
    return (store ??= loadKey(dir).then(
      (key) => createSpillStore(dir, key),
      (error: unknown) => {
        store = null;
        throw error;
      },
    ));
  };

  // The page names each capture before asking for it. The interview window is captured from its
  // own frame, because content protection turns it black in the screen capture.
  const answer = async (frame: Electron.WebFrameMain | null): Promise<Electron.Streams | null> => {
    if (!window || frame !== window.webContents.mainFrame) return null;
    const next = nextCapture;
    nextCapture = null;
    // The mock end-to-end suite records only its own interview content.
    if (
      next === "interview" ||
      (next === "screen" && !app.isPackaged && import.meta.env.MODE === "e2e")
    ) {
      const [interview] = windowsWithRole("interview");
      return interview ? { video: interview.webContents.mainFrame } : null;
    }
    if (next !== "screen") return null;
    // The display showing the interview, which is not always the primary one.
    const sources = await desktopCapturer.getSources({ types: ["screen"] });
    const [interview] = windowsWithRole("interview");
    const shown = interview
      ? screen.getDisplayMatching(interview.getBounds())
      : screen.getPrimaryDisplay();
    const source = sources.find((each) => each.display_id === String(shown.id)) ?? sources[0];
    return source ? { video: source } : null;
  };

  session.defaultSession.setDisplayMediaRequestHandler((request, callback) => {
    const reply = async () => {
      const streams = await answer(request.frame).catch((error: unknown) => {
        logger.error("recording: capture source could not be read", error);
        return null;
      });
      if (!streams) logger.error("recording: capture refused, no source for it");
      callback(streams);
    };
    void reply();
  });

  const closeWindow = () => {
    if (watch) clearInterval(watch);
    if (restarting) clearTimeout(restarting);
    watch = null;
    restarting = null;
    if (window && !window.isDestroyed()) window.destroy();
    window = null;
    unsaved = null;
  };

  // Open from the lock, so the first seconds are not lost; chunks are kept from `start` on.
  const open = () => {
    if (window) return;
    const opened = createRecorderWindow();
    window = opened;
    registerWindow(opened, "recorder");
    logger.info("recording: recorder page opened");
    nextCapture = null;
    restarts = [];
    quietTicks = 0;
    down = false;
    gaveUp = false;
    watch = setInterval(() => {
      quietTicks += 1;
      if (quietTicks >= MAX_QUIET_TICKS) restart("no chunks");
    }, QUIET_TICK_MS);
    opened.webContents.on("render-process-gone", (_event, details) => restart(details.reason));
  };

  const restart = (reason: string) => {
    down = true;
    quietTicks = 0;
    if (restarting || stopping) return;
    const now = Date.now();
    restarts = restarts.filter((at) => now - at < RESTART_WINDOW_MS);
    const allowed = restarts.length < MAX_RESTARTS;
    if (!allowed && gaveUp) return;
    gaveUp = !allowed;
    record({ type: "recording.failed", reason, restarting: allowed });
    logger.error(`recording: page stopped (${reason}), ${allowed ? "restarting" : "giving up"}`);
    if (!allowed) return;
    restarts.push(now);
    restarting = setTimeout(() => {
      restarting = null;
      if (!window || window.isDestroyed() || stopping) return;
      nextCapture = null;
      window.webContents.reload();
    }, RESTART_DELAY_MS);
  };

  const stop = async (): Promise<void> => {
    if (!window) return;
    const done = new Promise<void>((resolve) => {
      stopped = resolve;
      setTimeout(resolve, STOP_GRACE_MS);
    });
    logger.info("recording: stopping");
    broadcast("recording.stop", {});
    await done;
    stopped = null;
    closeWindow();
    for (const each of sending.keys()) each.resume();
    const finished = queue;
    queue = null;
    await finished?.finish();
  };

  const openQueue = async (scope: InterviewScope): Promise<void> => {
    const { interviewId, sessionId, userId } = scope;
    const prepared = window;
    if (!prepared || queue || getCandidateId() !== userId) {
      logger.error("recording: not started, the recorder or the candidate has changed");
      return;
    }
    const spill = await ready();
    const manifest = {
      id: `${interviewId}-${Date.now()}`,
      interviewId,
      sessionId,
      userId,
      uploadId: null,
      nextIndex: 0,
      finished: false,
      createdAt: Date.now(),
    };
    await spill.saveManifest(manifest);
    if (window !== prepared || getCandidateId() !== userId) {
      await spill.remove(manifest.id);
      return;
    }
    queue = createUploadQueue({
      api,
      store: spill,
      manifest,
      canSend: () => getCandidateId() === userId,
      onPark: trouble,
      onLateLoss,
      onBacklog: (backlog) => {
        const changed = bitrate.observe(backlog, performance.now());
        if (changed) {
          record({ type: "recording.bitrate", bitsPerSecond: changed, backlog });
          broadcast("recording.setBitrate", { bitsPerSecond: changed });
        }
      },
    });
    queued.add(manifest.id);
    sending.set(queue, userId);
    lastChunkAt = Date.now();
    record({ type: "recording.started" });
    logger.info(`recording: started for interview ${interviewId}`);
    queue.open();
  };

  // Set only after a failure, so a chunk that arrives meanwhile cannot open a second queue.
  const begin = async (scope: InterviewScope): Promise<void> => {
    unsaved = null;
    try {
      await openQueue(scope);
    } catch (error) {
      if (window) unsaved = scope;
      throw error;
    }
  };

  return {
    prepare: open,

    start: async (scope: InterviewScope): Promise<void> => {
      await stopping?.catch(() => undefined);
      await begin(scope);
    },

    config: () => ({ bitsPerSecond: bitrate.current() }),

    chunk: async (bytes: Uint8Array): Promise<void> => {
      quietTicks = 0;
      down = false;
      if (!queue && unsaved)
        await begin(unsaved).catch((error: unknown) =>
          logger.error("recording: still cannot be saved", error),
        );
      if (!queue) {
        // Before the interview is live there is nothing to keep; after it, it is lost.
        if (!window) record({ type: "recording.chunkDropped", bytes: bytes.byteLength });
        return;
      }
      lastChunkAt = Date.now();
      try {
        await queue.add(bytes);
      } catch (error) {
        logger.warn("recording chunk could not be written", error);
        trouble();
        record({ type: "recording.diskError", bytes: bytes.byteLength });
      }
    },

    nextCapture: (source: CaptureSource): void => {
      nextCapture = source;
    },

    // `pageStopped` means nothing is being recorded any more, not just a lost device.
    failed: (message: string, pageStopped: boolean): void => {
      trouble();
      if (pageStopped) return restart(message);
      record({ type: "recording.failed", reason: message });
      logger.warn(`recording: ${message}`);
    },

    healthy: (): boolean => {
      if (down || unsaved) return false;
      const now = Date.now();
      if (queue && now - lastChunkAt > SILENCE_MS) return false;
      return now - troubleAt > TROUBLE_SHOWN_MS;
    },

    progress: (): { pending: number; total: number; failed: number } => {
      let pending = 0;
      let total = 0;
      let failed = 0;
      const candidate = getCandidateId();
      for (const [each, owner] of sending) {
        const progress = each.progress();
        if (candidate !== owner) {
          if (progress.settled) sending.delete(each);
          continue;
        }
        if (progress.failed) failed += 1;
        else if (progress.settled) sending.delete(each);
        else if (progress.pending > 0) {
          pending += progress.pending;
          total += progress.total;
        }
      }
      return { pending, total, failed };
    },

    stopped: (): void => stopped?.(),

    stop: async (): Promise<void> => {
      if (stopping) return stopping;
      const current = stop();
      stopping = current;
      try {
        await current;
      } finally {
        if (stopping === current) stopping = null;
      }
    },

    // Below this, a full disk would lose chunks partway through the interview.
    hasSpace: async (): Promise<boolean> => {
      try {
        const stats = await statfs(app.getPath("userData"));
        const free = stats.bavail * stats.bsize;
        record({ type: "recording.freeSpace", megabytes: Math.round(free / 1024 ** 2) });
        return free >= MIN_FREE_BYTES;
      } catch {
        return true;
      }
    },

    // Uploads an earlier run left behind, picked up when the same user signs in again.
    resumeLeftovers: async (userId: string): Promise<void> => {
      if (getCandidateId() !== userId) return;
      for (const [item, owner] of sending) if (owner === userId) item.resume();
      const spill = await ready();
      const { found, expired } = await spill.leftovers(Date.now(), queued);
      for (const manifest of expired) {
        const scope = scopeOf(manifest);
        record({ type: "recording.expired", interviewId: manifest.interviewId }, scope);
        if (scope) onLateLoss(scope);
      }
      for (const manifest of found) {
        if (getCandidateId() !== userId) return;
        if (queued.has(manifest.id) || manifest.userId !== userId) continue;
        queued.add(manifest.id);
        manifest.finished = true;
        const sent = new Set(manifest.sent ?? []);
        const indexes = await spill.waiting(manifest.id);
        const available = new Set([...indexes, ...sent]);
        if (!manifest.nextIndex || available.size < manifest.nextIndex) manifest.incomplete = true;
        const waiting = indexes.filter((index) => !sent.has(index));
        record({ type: "recording.resumed", chunks: waiting.length });
        const leftover = createUploadQueue({
          api,
          store: spill,
          manifest,
          waiting,
          onLateLoss,
          // Waits while an interview is being recorded, so it takes none of its connection.
          canSend: () => !window && getCandidateId() === userId,
        });
        sending.set(leftover, userId);
        leftover.resume();
      }
    },
  };
};

export type ScreenRecorder = ReturnType<typeof createScreenRecorder>;
