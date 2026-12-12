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

export const restoreGuardTarget = (argv: readonly string[]): number | null => {
  const pid = Number(argv.find((arg) => arg.startsWith(FLAG))?.slice(FLAG.length));
  return Number.isInteger(pid) && pid > 0 ? pid : null;
};

const isRunning = (pid: number): boolean => {
  try {
    process.kill(pid, 0);
    return true;
  } catch {
    return false;
  }
};

// A killed or crashed main takes the sentinel with it, so nothing would bring the taskbar
// back. This copy of the app waits outside main's process tree to do it.
export const startRestoreGuard = (): (() => void) => {
  if (process.platform !== "win32") return () => undefined;
  let guard: ChildProcess | null = null;
  try {
    guard = spawn(
      process.execPath,
      [...(app.isPackaged ? [] : [app.getAppPath()]), `${FLAG}${process.pid}`],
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
export const runRestoreGuard = async (pid: number): Promise<void> => {
  // It lives as long as the interview, so it keeps off main's profile and starts no GPU process.
  app.disableHardwareAcceleration();
  app.setPath("sessionData", join(app.getPath("temp"), "letshyre-restore-guard"));
  while (isRunning(pid)) await new Promise((resolve) => setTimeout(resolve, POLL_MS));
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
