import { startsApp } from "@shared/sentinel/close-plan";
import type { ProcessInfo } from "@shared/sentinel/deep-rules";
import {
  keepClosedSchema,
  type MainMessage,
  type SentinelCommand,
  type SentinelMessage,
} from "@shared/sentinel/sentinel-protocol";
import { createCloseApp } from "./close-app";
import { createMachineScan } from "./machine-scan";
import { createDarwinPlatform } from "./platform/darwin";
import { createWin32Lockdown, type Lockdown } from "./platform/lockdown-win32";
import type { Platform } from "./platform/platform";
import { createWin32Platform } from "./platform/win32";

const WATCH_INTERVAL_MS = 500;
const MAX_STARTS_PER_POLL = 50;
// Main pings every 2 s. A main process that hangs never closes our port, so after this much
// silence the sentinel gives the candidate their machine back on its own.
const DEAD_MAN_MS = 10_000;
// Still silent this long and main is ended, which closes its frozen kiosk window. The interview
// was saved to disk as it went and is sent at the next sign-in.
const GIVE_UP_MS = 40_000;
// A tick this late means the whole machine slept, or we stood still ourselves; main was not
// silent, so the count starts again.
const TICK_GAP_MS = 5000;

const send = (message: SentinelMessage): void => process.parentPort.postMessage(message);

const ownPaths = new Set([process.execPath.toLowerCase()]);

// Main passes this only in a development build.
const devAllowed = new Set(
  process.argv
    .find((arg) => arg.startsWith("--dev-allow="))
    ?.slice("--dev-allow=".length)
    .split(",") ?? [],
);

// Main passes this only in a packaged build, so a paused debugger never ends it.
const endHungMain = process.argv.includes("--end-hung-main");

const restoreFile = process.argv
  .find((arg) => arg.startsWith("--restore-file="))
  ?.slice("--restore-file=".length);

// macOS is locked by the window's kiosk presentation; there is nothing to change here.
const noLockdown: Lockdown = {
  start: async () => false,
  stop: () => undefined,
  isActive: () => false,
  unpin: () => undefined,
};

const createPlatform = (): Platform =>
  process.platform === "win32" ? createWin32Platform() : createDarwinPlatform();

const createLockdown = (): Lockdown =>
  process.platform === "win32" && restoreFile
    ? createWin32Lockdown(restoreFile, (report) => send({ type: "input", ...report }))
    : noLockdown;

// Pushes newly started processes so main can check at once instead of on its next tick.
const watchStarts = (platform: Platform, onStarts: (fresh: ProcessInfo[]) => void): void => {
  let known: Set<number> | null = null;
  setInterval(() => {
    try {
      const procs = platform.processes().filter((proc) => !devAllowed.has(proc.name.toLowerCase()));
      const fresh = known ? procs.filter((proc) => !known?.has(proc.pid)) : [];
      known = new Set(procs.map((proc) => proc.pid));
      if (fresh.length > 0) onStarts(fresh);
      for (const proc of fresh.slice(0, MAX_STARTS_PER_POLL)) {
        send({ type: "processStarted", name: proc.name.toLowerCase(), pid: proc.pid });
      }
    } catch {
      known = null;
    }
  }, WATCH_INTERVAL_MS);
};

const reply = (id: number, work: () => Promise<unknown>): void => {
  void Promise.resolve()
    .then(work)
    .then(
      (result) => send({ type: "result", id, data: result }),
      (error: unknown) =>
        send({
          type: "failed",
          id,
          message: error instanceof Error ? error.message : String(error),
        }),
    );
};

const start = (): void => {
  let lastPing = Date.now();
  let lockdown = noLockdown;
  try {
    lockdown = createLockdown();
  } catch {
    lockdown = noLockdown;
  }

  let platform: Platform | null = null;
  let failure = "";
  try {
    platform = createPlatform();
  } catch (error) {
    failure = error instanceof Error ? error.message : String(error);
  }

  const mainWindows = (): number[] => {
    try {
      return (platform?.windows() ?? [])
        .filter((win) => win.pid === process.ppid)
        .map((win) => Number(win.id));
    } catch {
      return [];
    }
  };

  // Set when silence released the lockdown, so it comes back once main answers again.
  let releasedBySilence = false;
  let mainEnded = false;
  let lastTick = Date.now();
  setInterval(() => {
    const now = Date.now();
    if (now - lastTick > TICK_GAP_MS) lastPing = now;
    lastTick = now;
    const silence = now - lastPing;
    if (lockdown.isActive() && silence > DEAD_MAN_MS) {
      lockdown.stop();
      lockdown.unpin(mainWindows());
      releasedBySilence = true;
    }
    if (releasedBySilence && endHungMain && !mainEnded && silence > GIVE_UP_MS) {
      mainEnded = true;
      try {
        platform?.terminate(process.ppid);
      } catch {
        // Unpinned and unlocked already; nothing more can be done from here.
      }
    }
  }, 1000);
  const scan = platform && createMachineScan(platform, ownPaths, devAllowed);
  const closeApp = platform && createCloseApp(platform, ownPaths);

  // Names behind each PID at the last scan, so a close by PID can check it is still the same.
  let scannedNames = new Map<number, string>();
  let keepClosed = new Set<string>();
  const reclosing = new Set<string>();
  const reclose = async (image: string): Promise<void> => {
    if (!closeApp || reclosing.has(image)) return;
    reclosing.add(image);
    try {
      const outcome = await closeApp({ kind: "app", process: image });
      if (outcome !== "alreadyGone") send({ type: "keptClosed", image, outcome });
    } catch {
      // The next start or the next scan tries again.
    } finally {
      reclosing.delete(image);
    }
  };
  // Paused while main is silent, like the lockdown, so a hung app never holds the machine.
  const enforce = (fresh: readonly ProcessInfo[]): void => {
    if (Date.now() - lastPing > DEAD_MAN_MS) return;
    for (const image of keepClosed) {
      if (fresh.some((proc) => startsApp(image, proc.name))) void reclose(image);
    }
  };

  const run = (command: SentinelCommand): Promise<unknown> => {
    if (command.op === "lockdown") {
      if (!command.input.on) {
        releasedBySilence = false;
        lockdown.stop();
        return Promise.resolve({ keysBlocked: false });
      }
      return lockdown.start().then((keysBlocked) => ({ keysBlocked }));
    }
    if (command.op === "keepClosed") {
      keepClosed = new Set(keepClosedSchema.parse(command.input).images);
      return Promise.resolve(null);
    }
    // Without the native layer every check fails, which main treats as unverified.
    if (!scan || !closeApp)
      return Promise.reject(new Error(`native layer unavailable: ${failure}`));
    if (command.op === "foreground") {
      const owner = platform?.foregroundProcess() ?? null;
      return Promise.resolve(owner ?? { name: null, pid: null, fromWindows: false });
    }
    if (command.op === "internet") return Promise.resolve(platform?.internet?.() ?? "unknown");
    if (command.op === "wifiLook" || command.op === "wifiJoin" || command.op === "wifiOn") {
      const wifi = platform?.wifi;
      if (!wifi) return Promise.reject(new Error("no Wi-Fi access on this platform"));
      if (command.op === "wifiJoin") return wifi.join(command.input);
      return Promise.resolve(command.op === "wifiOn" ? wifi.turnOn() : wifi.look());
    }
    if (command.op === "close") {
      const target = command.input;
      return closeApp(target, target.kind === "pid" ? scannedNames.get(target.pid) : undefined);
    }
    scannedNames = new Map(
      platform?.processes().map((proc) => [proc.pid, proc.name.toLowerCase()]),
    );
    return Promise.resolve(scan());
  };

  process.parentPort.on("message", ({ data }: { data: MainMessage }) => {
    lastPing = Date.now();
    if (releasedBySilence) {
      releasedBySilence = false;
      mainEnded = false;
      void lockdown.start();
    }
    if (data.op === "ping") send({ type: "pong" });
    else reply(data.id, () => run(data));
  });

  if (platform) watchStarts(platform, enforce);
  send({ type: "ready" });
};

start();
