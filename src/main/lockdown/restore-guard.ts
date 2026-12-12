import { spawn, type ChildProcess } from "node:child_process";
import { existsSync } from "node:fs";
import { join } from "node:path";
import { app } from "electron";
import { logger } from "@main/platform/logger";
import { startUtility } from "@main/platform/utility-host";

const FLAG = "--restore-guard=";
const POLL_MS = 1000;
// The sentinel undoes a left-behind lockdown as it starts; this is plenty for that.
const RESTORE_WAIT_MS = 10_000;

export const restoreFilePath = (): string => join(app.getPath("userData"), "lockdown-restore.json");

type GuardTarget = { pid: number; startedAt: number };

// Main is named by PID and start time, since Windows reuses PIDs.
export const restoreGuardTarget = (argv: readonly string[]): GuardTarget | null => {
  const value = argv.find((arg) => arg.startsWith(FLAG))?.slice(FLAG.length);
  if (value === undefined) return null;
  const [pid = 0, startedAt = 0] = value.split(":").map(Number);
  return Number.isInteger(pid) && pid > 0 && startedAt > 0 ? { pid, startedAt } : null;
};

// A killed or crashed main takes the sentinel with it, so nothing would bring the taskbar
// back. This copy of the app waits outside main's process tree to do it.
export const startRestoreGuard = (): (() => void) => {
  if (process.platform !== "win32") return () => undefined;
  const startedAt = app.getAppMetrics().find((metric) => metric.pid === process.pid)?.creationTime;
  if (!startedAt) {
    logger.warn("Restore guard not started: main's start time is unknown");
    return () => undefined;
  }
  let guard: ChildProcess | null = null;
  try {
    guard = spawn(
      process.execPath,
      [
        ...(app.isPackaged ? [] : [app.getAppPath()]),
        `${FLAG}${process.pid}:${Math.round(startedAt)}`,
      ],
      { detached: true, stdio: "ignore", windowsHide: true },
    );
    guard.on("error", (error) => logger.warn("Restore guard could not start", error));
    guard.unref();
  } catch (error) {
    logger.warn("Restore guard could not start", error);
  }
  return () => {
    guard?.kill();
    guard = null;
  };
};

// The guard's whole life: wait for main to go, then let the sentinel undo what it left.
export const runRestoreGuard = async ({ pid, startedAt }: GuardTarget): Promise<void> => {
  // It lives as long as the interview, so it keeps off main's profile and starts no GPU process.
  app.disableHardwareAcceleration();
  app.setPath("sessionData", join(app.getPath("temp"), "letshyre-restore-guard"));
  const alive =
    process.platform === "win32"
      ? await import("./process-watch")
          .then(({ watchProcess }) => watchProcess(pid, startedAt))
          .catch(() => null)
      : null;
  // Not the main that started us: restoring now could undo a live interview's lockdown, and the
  // next launch restores anything left behind anyway.
  if (!alive) {
    app.exit(0);
    return;
  }
  while (alive()) await new Promise((resolve) => setTimeout(resolve, POLL_MS));
  await app.whenReady();
  const restoreFile = restoreFilePath();
  if (existsSync(restoreFile)) {
    const sentinel = startUtility("sentinel", [`--restore-file=${restoreFile}`]);
    await new Promise<void>((resolve) => {
      sentinel.once("message", () => resolve());
      sentinel.once("exit", () => resolve());
      setTimeout(resolve, RESTORE_WAIT_MS);
    });
    sentinel.kill();
  }
  app.exit(0);
};
