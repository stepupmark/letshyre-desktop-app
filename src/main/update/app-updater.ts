import { app } from "electron";
import electronUpdater, { type CancellationToken } from "electron-updater";
import type { UpdateState } from "@shared/update/update.schema";
import type { SessionStep } from "@shared/session/session-machine";
import { record } from "@main/journal/event-journal";
import { logger } from "@main/platform/logger";
import { getSession, onSessionChange } from "@main/session/session-store";

const CHECK_EVERY_MS = 6 * 60 * 60_000;
// A failed check or download is tried again sooner than the next scheduled one.
const RETRY_MS = 15 * 60_000;

// Updates are fetched and installed only away from an interview: from sign-in up to the
// dashboard. Once setup starts nothing is downloaded, and an update never installs while
// the machine is locked.
const QUIET_STEPS: readonly SessionStep[] = ["idle", "authenticated"];

const isQuiet = () => QUIET_STEPS.includes(getSession().step);

const idle: UpdateState = { status: "idle", version: null, percent: null };

export const startAppUpdater = (onChange: (state: UpdateState) => void) => {
  // The packaged app only: development builds have no feed.
  if (!app.isPackaged) return { get: (): UpdateState => idle, install: () => undefined };
  const { autoUpdater } = electronUpdater;
  autoUpdater.autoDownload = false;
  // Only through install() in a quiet step; a quit forced mid-interview must not install.
  autoUpdater.autoInstallOnAppQuit = false;
  autoUpdater.logger = logger;

  let state: UpdateState = idle;
  let download: CancellationToken | null = null;
  const set = (next: UpdateState) => {
    state = next;
    onChange(state);
  };

  const check = () => {
    if (!isQuiet() || state.status !== "idle" || download) return;
    autoUpdater
      .checkForUpdates()
      .catch((error: unknown) => logger.warn("update check failed", error));
  };

  autoUpdater.on("update-available", (info) => {
    record({ type: "update.available", version: info.version });
    if (!isQuiet() || download) return;
    const token = new electronUpdater.CancellationToken();
    download = token;
    set({ status: "downloading", version: info.version, percent: 0 });
    void autoUpdater
      .downloadUpdate(token)
      .catch((error: unknown) => {
        if (!token.cancelled) logger.warn("update download failed", error);
        if (state.status !== "ready") set(idle);
      })
      .finally(() => {
        download = null;
        if (token.cancelled) check();
      });
  });
  autoUpdater.on("download-progress", ({ percent }) => {
    if (download && !download.cancelled)
      set({ ...state, status: "downloading", percent: Math.round(percent) });
  });
  autoUpdater.on("update-downloaded", (info) => {
    record({ type: "update.downloaded", version: info.version });
    set({ status: "ready", version: info.version, percent: 100 });
  });
  // One retry pending at a time; offline, every failed check would otherwise add another.
  let retry: NodeJS.Timeout | null = null;
  autoUpdater.on("error", (error) => {
    logger.warn("updater error", error);
    if (state.status !== "ready") set(idle);
    retry ??= setTimeout(() => {
      retry = null;
      check();
    }, RETRY_MS);
  });

  check();
  setInterval(check, CHECK_EVERY_MS);
  onSessionChange(({ step }) => {
    if (QUIET_STEPS.includes(step)) check();
    else download?.cancel();
  });

  return {
    get: (): UpdateState => state,
    install: (): void => {
      if (state.status !== "ready" || !isQuiet()) return;
      record({ type: "update.installing", version: state.version });
      // Silent, and the app comes back on its own: v2 needs no link to reopen.
      autoUpdater.quitAndInstall(true, true);
    },
  };
};

export type AppUpdater = ReturnType<typeof startAppUpdater>;
