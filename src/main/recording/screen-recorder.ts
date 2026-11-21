import { randomBytes } from "node:crypto";
import { statfs } from "node:fs/promises";
import { join } from "node:path";
import { app, desktopCapturer, screen, session, type BrowserWindow } from "electron";
import { createBitrateController } from "@shared/recording/bitrate";
import type { RecordingApi } from "@main/api/recording.api";
import { record } from "@main/journal/event-journal";
import { logger } from "@main/platform/logger";
import { protectedFile } from "@main/platform/protected-file";
import { createRecorderWindow } from "@main/windows/recorder-window";
import { broadcast, registerWindow, windowsWithRole } from "@main/windows/window-registry";
import { createSpillStore, type SpillStore } from "./spill-store";
import { createUploadQueue, type UploadQueue } from "./upload-queue";

// The page gets this long to flush its last chunk before the window goes.
const STOP_GRACE_MS = 10_000;
// About 15 minutes of recording with room to spare.
const MIN_FREE_BYTES = 500 * 1024 ** 2;
// A failure or a stalled upload shows as trouble for this long.
const TROUBLE_SHOWN_MS = 30_000;

const loadKey = async (dir: string): Promise<Buffer> => {
  const file = protectedFile(join(dir, "recording.key"));
  const stored = await file.read();
  if (stored) return Buffer.from(stored, "base64");
  const key = randomBytes(32);
  // Without the keystore the key lives in memory only: chunks stay sealed but cannot resume.
  if (!(await file.write(key.toString("base64"))))
    logger.warn("OS keystore unavailable; interrupted recordings will not resume");
  return key;
};

// Records the screen and the interview window side by side for the whole interview.
// Recording trouble is logged and never blocks the interview.
export const createScreenRecorder = (api: RecordingApi, isSignedIn: () => boolean) => {
  let store: SpillStore | null = null;
  let window: BrowserWindow | null = null;
  let queue: UploadQueue | null = null;
  let captures: ("screen" | "interview")[] = [];
  let stopped: (() => void) | null = null;
  let stopping: Promise<void> | null = null;
  // Uploads with a queue in this run, so a leftover scan never starts a second one.
  const queued = new Set<string>();
  // Every queue still sending, this interview's and leftovers alike.
  const sending = new Set<UploadQueue>();
  let troubleAt = -Infinity;
  const trouble = () => {
    troubleAt = Date.now();
  };
  const bitrate = createBitrateController();

  const ready = async (): Promise<SpillStore> => {
    if (store) return store;
    const dir = join(app.getPath("userData"), "recordings");
    store = createSpillStore(dir, await loadKey(dir));
    return store;
  };

  // The page asks twice: the screen first, then the interview window's own frame, which the
  // screen capture shows black because of content protection.
  const answer = async (frame: Electron.WebFrameMain | null): Promise<Electron.Streams> => {
    const next =
      window && frame?.top === window.webContents.mainFrame ? captures.shift() : undefined;
    if (next === "interview") {
      const [interview] = windowsWithRole("interview");
      return interview ? { video: interview.webContents.mainFrame } : {};
    }
    if (next !== "screen") return {};
    // The display showing the interview, which is not always the primary one.
    const sources = await desktopCapturer.getSources({ types: ["screen"] });
    const [interview] = windowsWithRole("interview");
    const shown = interview
      ? screen.getDisplayMatching(interview.getBounds())
      : screen.getPrimaryDisplay();
    const source = sources.find((each) => each.display_id === String(shown.id)) ?? sources[0];
    return source ? { video: source } : {};
  };

  session.defaultSession.setDisplayMediaRequestHandler((request, callback) => {
    const reply = async () => callback(await answer(request.frame).catch(() => ({})));
    void reply();
  });

  const closeWindow = () => {
    if (window && !window.isDestroyed()) window.destroy();
    window = null;
  };

  // Open from the lock, so the first seconds are not lost; chunks are kept from `start` on.
  const open = () => {
    if (window) return;
    captures = ["screen", "interview"];
    const opened = createRecorderWindow();
    window = opened;
    registerWindow(opened, "recorder");
    // One restart: a page that keeps crashing would only take the machine down with it.
    let restarted = false;
    opened.webContents.on("render-process-gone", (_event, details) => {
      record({ type: "recording.failed", reason: details.reason, restarting: !restarted });
      if (restarted || opened.isDestroyed()) return;
      restarted = true;
      captures = ["screen", "interview"];
      opened.webContents.reload();
    });
  };

  const stop = async (): Promise<void> => {
    if (!window) return;
    const done = new Promise<void>((resolve) => {
      stopped = resolve;
      setTimeout(resolve, STOP_GRACE_MS);
    });
    broadcast("recording.stop", {});
    await done;
    stopped = null;
    closeWindow();
    await queue?.finish();
    queue = null;
  };

  return {
    prepare: open,

    start: async (interviewId: string, userId: string): Promise<void> => {
      await stopping;
      if (queue) return;
      const spill = await ready();
      const manifest = {
        id: `${interviewId}-${Date.now()}`,
        interviewId,
        userId,
        uploadId: null,
        nextIndex: 0,
        finished: false,
        createdAt: Date.now(),
      };
      await spill.saveManifest(manifest);
      queue = createUploadQueue({
        api,
        store: spill,
        manifest,
        isSignedIn,
        onPark: trouble,
        onBacklog: (backlog) => {
          const changed = bitrate.observe(backlog, performance.now());
          if (changed) {
            record({ type: "recording.bitrate", bitsPerSecond: changed, backlog });
            broadcast("recording.setBitrate", { bitsPerSecond: changed });
          }
        },
      });
      queued.add(manifest.id);
      sending.add(queue);
      open();
      record({ type: "recording.started" });
    },

    config: () => ({ bitsPerSecond: bitrate.current() }),

    chunk: async (bytes: Uint8Array): Promise<void> => {
      if (!queue) {
        // Before the interview is live there is nothing to keep; after it, it is lost.
        if (!window) record({ type: "recording.chunkDropped", bytes: bytes.byteLength });
        return;
      }
      try {
        await queue.add(bytes);
      } catch (error) {
        logger.warn("recording chunk could not be written", error);
        trouble();
        record({ type: "recording.diskError", bytes: bytes.byteLength });
      }
    },

    // A capture the page lost (a display change, a reload) is asked for again.
    recapture: (source: "screen" | "interview"): void => {
      captures.push(source);
      record({ type: "recording.recapture", source });
    },

    failed: (message: string): void => {
      trouble();
      record({ type: "recording.failed", reason: message });
    },

    healthy: (): boolean => Date.now() - troubleAt > TROUBLE_SHOWN_MS,

    // What is still to upload across every queue; a finished one drops out.
    progress: (): { pending: number; total: number } => {
      let pending = 0;
      let total = 0;
      for (const each of sending) {
        const progress = each.progress();
        if (progress.pending === 0) sending.delete(each);
        pending += progress.pending;
        total += progress.total;
      }
      return { pending, total };
    },

    stopped: (): void => stopped?.(),

    stop: async (): Promise<void> => {
      const current = stop();
      stopping = current;
      await current;
      if (stopping === current) stopping = null;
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
      const spill = await ready();
      const { found, expired } = await spill.leftovers(Date.now(), queued);
      for (const manifest of expired) {
        record({ type: "recording.expired", interviewId: manifest.interviewId });
      }
      for (const manifest of found) {
        if (queued.has(manifest.id) || manifest.userId !== userId) continue;
        queued.add(manifest.id);
        manifest.finished = true;
        const sent = new Set(manifest.sent ?? []);
        const waiting = (await spill.waiting(manifest.id)).filter((index) => !sent.has(index));
        record({ type: "recording.resumed", chunks: waiting.length });
        const leftover = createUploadQueue({ api, store: spill, manifest, waiting, isSignedIn });
        sending.add(leftover);
        leftover.resume();
      }
    },
  };
};

export type ScreenRecorder = ReturnType<typeof createScreenRecorder>;
