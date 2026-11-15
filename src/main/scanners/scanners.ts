import { execFile } from "node:child_process";
import { app, screen } from "electron";
import { ALL_BLOCKED } from "@shared/blocklist/blocklist";
import type { DisplayScan, ProcessScan } from "@shared/policy/scan.schema";
import { matchMacCommands, matchWindowsImages } from "./process-list";

const PROCESS_TIMEOUT_MS = 4000;

// Developers usually have a browser or chat app open. A packaged build ignores this.
const isFakeClean = (): boolean => !app.isPackaged && process.env["PROCTOR_FAKE_SCAN"] === "clean";

export const scanProcesses = (): Promise<ProcessScan> =>
  new Promise((resolve) => {
    if (isFakeClean()) {
      resolve({ status: "clear", found: [] });
      return;
    }
    const isMac = process.platform === "darwin";
    const [command, args] = isMac ? ["ps", ["-Aco", "comm="]] : ["tasklist", ["/FO", "CSV", "/NH"]];
    execFile(command, args, { timeout: PROCESS_TIMEOUT_MS, windowsHide: true }, (error, stdout) => {
      if (error) {
        resolve({ status: "indeterminate" });
        return;
      }
      const match = isMac ? matchMacCommands : matchWindowsImages;
      resolve({ status: "clear", found: match(stdout, ALL_BLOCKED) });
    });
  });

// Mirrored screens count as one display here; the sentinel's panel count covers them in Phase 3.
export const scanDisplays = (): DisplayScan => {
  try {
    const count = screen.getAllDisplays().length;
    return { status: count > 1 ? "violation" : "clear", count };
  } catch {
    return { status: "indeterminate" };
  }
};
