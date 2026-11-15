import type { MainMessage, SentinelMessage } from "@shared/sentinel/sentinel-protocol";
import { createCloseApp } from "./close-app";
import { createMachineScan } from "./machine-scan";
import { createDarwinPlatform } from "./platform/darwin";
import type { Platform } from "./platform/platform";
import { createWin32Platform } from "./platform/win32";

const WATCH_INTERVAL_MS = 500;
const MAX_STARTS_PER_POLL = 50;

const send = (message: SentinelMessage): void => process.parentPort.postMessage(message);

const ownPaths = new Set([process.execPath.toLowerCase()]);

const createPlatform = (): Platform =>
  process.platform === "win32" ? createWin32Platform() : createDarwinPlatform();

// Pushes newly started processes so main can check at once instead of on its next tick.
const watchStarts = (platform: Platform): void => {
  let known: Set<number> | null = null;
  setInterval(() => {
    try {
      const procs = platform.processes();
      const fresh = known ? procs.filter((proc) => !known?.has(proc.pid)) : [];
      known = new Set(procs.map((proc) => proc.pid));
      for (const proc of fresh.slice(0, MAX_STARTS_PER_POLL)) {
        send({ type: "processStarted", name: proc.name.toLowerCase(), pid: proc.pid });
      }
    } catch {
      known = null;
    }
  }, WATCH_INTERVAL_MS);
};

const start = (): void => {
  let platform: Platform;
  try {
    platform = createPlatform();
  } catch (error) {
    // Without the native layer every request fails, which main treats as unverified.
    const reason = error instanceof Error ? error.message : String(error);
    process.parentPort.on("message", ({ data }: { data: MainMessage }) => {
      if (data.op === "ping") send({ type: "pong" });
      else send({ type: "failed", id: data.id, message: `native layer unavailable: ${reason}` });
    });
    send({ type: "ready" });
    return;
  }

  const scan = createMachineScan(platform, ownPaths);
  const closeApp = createCloseApp(platform, ownPaths);

  process.parentPort.on("message", ({ data }: { data: MainMessage }) => {
    if (data.op === "ping") {
      send({ type: "pong" });
      return;
    }
    const run = async () => (data.op === "close" ? closeApp(data.input) : scan());
    run().then(
      (result) => send({ type: "result", id: data.id, data: result }),
      (error: unknown) =>
        send({
          type: "failed",
          id: data.id,
          message: error instanceof Error ? error.message : String(error),
        }),
    );
  });

  watchStarts(platform);
  send({ type: "ready" });
};

start();
