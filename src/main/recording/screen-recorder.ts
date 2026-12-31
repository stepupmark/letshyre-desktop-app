import { randomBytes } from "node:crypto";
import { statfs } from "node:fs/promises";
import { join } from "node:path";
import { app, session, type BrowserWindow } from "electron";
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
// The first data normally comes within a few seconds; each restart gets twice as long, for a slow
// computer.
const READY_MS = 10_000;
// Three missed 15-second chunks: the recorder page has stopped or never started.
const SILENCE_MS = 45_000;
// Counted in ticks, so a sleeping computer does not look like a silent page.
const QUIET_TICK_MS = 15_000;
const MAX_QUIET_TICKS = 4;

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
  let restarts: number[] = [];
  let restarting: ReturnType<typeof setTimeout> | null = null;
  let watch: ReturnType<typeof setInterval> | null = null;
  let quietTicks = 0;
  let readyTimer: ReturnType<typeof setTimeout> | null = null;
  // The page has written something since it was last loaded.
  let running = false;
  let hasSound = true;
  // Between `prepare` and `stop`, so a recorder that waits for the last one knows it is still wanted.
  let wanted = false;
  // The interview has started, so what the page records is kept.
  let live = false;
  let starting: Promise<void> | null = null;
  let recordedMs = 0;
  let runningSince: number | null = null;
  let savedAt: number | null = null;
  // Set while main waits to reload a page it found silent; one that writes after all is left alone.
  let doubted: { recordedMs: number; runningSince: number | null; live: boolean } | null = null;
  // The interview went live with nothing to save its recording under.
  let refused = false;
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

  // Only the recorder page gets a capture, and only of the interview window's own frame:
  // content protection hides that window from a capture of the screen.
  session.defaultSession.setDisplayMediaRequestHandler((request, callback) => {
    const [interview] = windowsWithRole("interview");
    if (window && request.frame === window.webContents.mainFrame && interview)
      return callback({ video: interview.webContents.mainFrame });
    logger.error("recording: capture refused, no source for it");
    callback(null);
  });

  const closeWindow = () => {
    if (watch) clearInterval(watch);
    if (restarting) clearTimeout(restarting);
    if (readyTimer) clearTimeout(readyTimer);
    readyTimer = null;
    live = false;
    running = false;
    runningSince = null;
    savedAt = null;
    doubted = null;
    refused = false;
    watch = null;
    restarting = null;
    if (window && !window.isDestroyed()) window.destroy();
    window = null;
    unsaved = null;
  };

  const awaitReady = () => {
    if (readyTimer) clearTimeout(readyTimer);
    readyTimer = setTimeout(
      () => restart("nothing recorded yet", true),
      READY_MS * 2 ** restarts.length,
    );
  };

  const onAlive = (saved = false) => {
    // Once live only a chunk proves that anything is kept.
    const proven = saved || !live || !doubted?.live;
    if (doubted && proven) {
      if (restarting) {
        clearTimeout(restarting);
        restarts.pop();
        logger.info("recording: the page writes after all, not restarted");
      }
      restarting = null;
      ({ recordedMs, runningSince } = doubted);
      doubted = null;
    }
    // The last pieces of a page that has said it stopped.
    if (restarting) return;
    if (readyTimer) clearTimeout(readyTimer);
    readyTimer = null;
    running = true;
    if (saved || !live) quietTicks = 0;
    down = false;
    if (live) runningSince ??= performance.now();
  };

  // Open from the lock, so it is already running when the interview starts.
  const open = () => {
    if (window) return;
    const opened = createRecorderWindow();
    window = opened;
    registerWindow(opened, "recorder");
    logger.info("recording: recorder page opened");
    restarts = [];
    quietTicks = 0;
    down = false;
    gaveUp = false;
    running = false;
    hasSound = true;
    awaitReady();
    watch = setInterval(() => {
      quietTicks += 1;
      if (quietTicks >= MAX_QUIET_TICKS) restart("no chunks", true);
    }, QUIET_TICK_MS);
    opened.webContents.on("render-process-gone", (_event, details) => restart(details.reason));
  };

  const restart = (reason: string, silent = false) => {
    if (silent) doubted ??= { recordedMs, runningSince, live: live && running };
    else doubted = null;
    down = true;
    running = false;
    quietTicks = 0;
    if (readyTimer) clearTimeout(readyTimer);
    readyTimer = null;
    if (runningSince !== null) recordedMs += Math.max(0, (savedAt ?? 0) - runningSince);
    runningSince = null;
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
      doubted = null;
      if (!window || window.isDestroyed() || stopping) return;
      window.webContents.reload();
      awaitReady();
    }, RESTART_DELAY_MS);
  };

  const stop = async (): Promise<void> => {
    if (!window) return;
    if (!live) {
      closeWindow();
      for (const each of sending.keys()) each.resume();
      return;
    }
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
    if (!prepared) throw new Error("The recorder is closed");
    if (queue) {
      logger.error("recording: not started, it is already recording");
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
    if (window !== prepared) {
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

  const begin = (scope: InterviewScope): Promise<void> => {
    unsaved = null;
    starting = openQueue(scope)
      .catch((error: unknown) => {
        if (window) unsaved = scope;
        throw error;
      })
      .finally(() => {
        starting = null;
      });
    return starting;
  };

  return {
    prepare: (): void => {
      wanted = true;
      if (!stopping) return open();
      void stopping
        .catch(() => undefined)
        .then(() => {
          if (wanted) open();
          return undefined;
        });
    },

    start: async (scope: InterviewScope | null): Promise<void> => {
      wanted = true;
      await stopping?.catch(() => undefined);
      if (!wanted) {
        logger.error("recording: not started, the interview has already ended");
        return;
      }
      open();
      if (!scope) {
        refused = true;
        logger.error("recording: not started, the interview has no id or candidate");
        return;
      }
      live = true;
      quietTicks = 0;
      recordedMs = 0;
      runningSince = running ? performance.now() : null;
      broadcast("recording.start", {});
      await begin(scope);
    },

    config: () => ({ bitsPerSecond: bitrate.current(), live }),

    chunk: async (bytes: Uint8Array): Promise<void> => {
      onAlive(true);
      savedAt = performance.now();
      await starting?.catch(() => undefined);
      if (!queue && unsaved)
        await begin(unsaved).catch((error: unknown) =>
          logger.error("recording: still cannot be saved", error),
        );
      if (!queue) {
        record({ type: "recording.chunkDropped", bytes: bytes.byteLength });
        logger.warn("recording: a chunk came with nowhere to save it");
        return;
      }
      lastChunkAt = Date.now();
      const kept = await queue.add(bytes);
      if (kept === "disk") return;
      record({ type: "recording.diskError", bytes: bytes.byteLength, kept });
      if (kept === "lost") trouble();
    },

    alive: (): void => onAlive(),

    sound: (working: boolean): void => {
      hasSound = working;
      record({ type: "recording.sound", working });
      logger.info(`recording: microphone ${working ? "connected" : "not working"}`);
    },
    hasSound: (): boolean => hasSound,

    // Close to the place in the joined video, counted up to the last chunk saved before a restart.
    videoMs: (): number | null =>
      runningSince === null ? null : Math.round(recordedMs + performance.now() - runningSince),

    // `pageStopped` means nothing is being recorded any more, not just a lost device.
    failed: (message: string, pageStopped: boolean): void => {
      trouble();
      if (pageStopped) return restart(message);
      record({ type: "recording.failed", reason: message });
      logger.warn(`recording: ${message}`);
    },

    status: (): "starting" | "on" | "trouble" => {
      const now = Date.now();
      if (down || unsaved || refused || (queue && now - lastChunkAt > SILENCE_MS)) return "trouble";
      if (now - troubleAt <= TROUBLE_SHOWN_MS) return "trouble";
      return running && queue ? "on" : "starting";
    },

    progress: (): { pending: number; total: number; failed: number; settled: boolean } => {
      let settled = true;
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
        if (!progress.settled) settled = false;
        if (progress.failed) failed += 1;
        else if (progress.settled) sending.delete(each);
        else if (progress.pending > 0) {
          pending += progress.pending;
          total += progress.total;
        }
      }
      return { pending, total, failed, settled };
    },

    stopped: (): void => stopped?.(),

    stop: async (): Promise<void> => {
      wanted = false;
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
