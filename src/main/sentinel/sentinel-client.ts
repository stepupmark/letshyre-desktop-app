import { app, type UtilityProcess } from "electron";
import type { z } from "zod";
import {
  closeOutcomeSchema,
  type CloseOutcome,
  type CloseTarget,
} from "@shared/sentinel/close-plan";
import {
  foregroundResultSchema,
  internetResultSchema,
  lockdownResultSchema,
  type ForegroundOwner,
  machineScanSchema,
  sentinelMessageSchema,
  wifiLookSchema,
  wifiOnSchema,
  type MachineScan,
  type MainMessage,
  type SentinelCommand,
  type SentinelOp,
} from "@shared/sentinel/sentinel-protocol";
import {
  joinOutcomeSchema,
  type InternetLevel,
  type JoinOutcome,
  type WifiJoin,
  type WifiStatus,
} from "@shared/wifi/wifi.schema";
import { record } from "@main/journal/event-journal";
import { logger } from "@main/platform/logger";
import { startUtility } from "@main/platform/utility-host";
import { restoreFilePath } from "@main/lockdown/restore-guard";
import { devAllowList } from "@main/scanners/fake-scan";

const TIMEOUT_MS: Record<SentinelOp, number> = {
  scan: 8000,
  close: 8000,
  lockdown: 5000,
  foreground: 1000,
  keepClosed: 1000,
  internet: 1000,
  wifiLook: 5000,
  // Longer than the sentinel itself waits for a network to answer.
  wifiJoin: 35_000,
  wifiOn: 5000,
};
const PING_INTERVAL_MS = 2000;
// Silence this long means the sentinel is hung; it is killed and restarted.
const SILENCE_LIMIT_MS = 10_000;
// Loading native code takes longer on a slow disk or with antivirus reading along.
const START_LIMIT_MS = 30_000;
// A beat this late means the machine slept or main stood still, not that the sentinel did.
const BEAT_GAP_MS = 5000;
const RESTART_DELAYS_MS = [1000, 2000, 5000, 10_000, 30_000];
// Up this long and the next crash starts the backoff from the beginning again.
const STABLE_AFTER_MS = 60_000;

type Pending = { op: SentinelOp; settle: (data: unknown) => void; timer: NodeJS.Timeout };

let child: UtilityProcess | null = null;
let ready = false;
let stopping = false;
let restarts = 0;
let startedAt = 0;
let lastHeard = 0;
let nextId = 1;
let heartbeat: NodeJS.Timeout | null = null;
let restart: NodeJS.Timeout | null = null;
let scanning: Promise<MachineScan | null> | null = null;
// Whether the machine should be locked; re-applied when a restarted sentinel says ready.
let lockdownWanted = false;
// Re-sent when a restarted sentinel says ready, like the lockdown.
const keptClosed = new Set<string>();
const pending = new Map<number, Pending>();
const startListeners = new Set<(name: string, pid: number) => void>();
const inputListeners = new Set<(injected: number, printScreen: number) => void>();
const exitListeners = new Set<() => void>();

const settleAll = (): void => {
  for (const [id, entry] of pending) {
    clearTimeout(entry.timer);
    entry.settle(null);
    pending.delete(id);
  }
};

const onMessage = (raw: unknown): void => {
  lastHeard = Date.now();
  const parsed = sentinelMessageSchema.safeParse(raw);
  if (!parsed.success) {
    logger.warn("sentinel sent an unknown message");
    return;
  }
  const message = parsed.data;
  switch (message.type) {
    case "ready":
      ready = true;
      if (lockdownWanted) void ask({ op: "lockdown", input: { on: true } });
      if (keptClosed.size > 0) sendKeptClosed();
      return;
    case "pong":
      return;
    case "input":
      for (const listener of inputListeners) listener(message.injected, message.printScreen);
      return;
    case "processStarted":
      for (const listener of startListeners) listener(message.name, message.pid);
      return;
    case "keptClosed":
      record({ type: "apps.keptClosed", image: message.image, outcome: message.outcome });
      return;
    case "result":
    case "failed": {
      const entry = pending.get(message.id);
      if (!entry) return;
      pending.delete(message.id);
      clearTimeout(entry.timer);
      if (message.type === "failed") logger.warn(`sentinel ${entry.op} failed: ${message.message}`);
      entry.settle(message.type === "result" ? message.data : null);
    }
  }
};

const spawn = (): void => {
  ready = false;
  startedAt = Date.now();
  lastHeard = startedAt;
  const allowed = devAllowList(app.isPackaged, process.env["PROCTOR_DEV_ALLOW"]);
  const current = startUtility("sentinel", [
    `--restore-file=${restoreFilePath()}`,
    ...(app.isPackaged ? ["--end-hung-main"] : []),
    ...(allowed.length > 0 ? [`--dev-allow=${allowed.join(",")}`] : []),
  ]);
  child = current;
  current.on("message", onMessage);
  current.once("exit", (code) => {
    if (child !== current) return;
    child = null;
    ready = false;
    settleAll();
    if (stopping) return;
    record({ type: "sentinel.exited", code });
    for (const listener of exitListeners) listener();
    if (Date.now() - startedAt > STABLE_AFTER_MS) restarts = 0;
    const delay = RESTART_DELAYS_MS[Math.min(restarts, RESTART_DELAYS_MS.length - 1)];
    restarts += 1;
    restart = setTimeout(spawn, delay);
  });
};

export const startSentinel = (): void => {
  stopping = false;
  const allowed = devAllowList(app.isPackaged, process.env["PROCTOR_DEV_ALLOW"]);
  if (allowed.length > 0) logger.warn(`development scan skips ${allowed.join(", ")}`);
  spawn();
  let lastBeat = Date.now();
  heartbeat = setInterval(() => {
    const now = Date.now();
    if (now - lastBeat > BEAT_GAP_MS) lastHeard = now;
    lastBeat = now;
    if (!child) return;
    if (now - lastHeard > (ready ? SILENCE_LIMIT_MS : START_LIMIT_MS)) {
      logger.warn("sentinel stopped answering; restarting it");
      child.kill();
      return;
    }
    child.postMessage({ op: "ping" } satisfies MainMessage);
  }, PING_INTERVAL_MS);
};

export const stopSentinel = (): void => {
  stopping = true;
  if (heartbeat) clearInterval(heartbeat);
  if (restart) clearTimeout(restart);
  child?.kill();
};

// Resolves to null when the sentinel is down or slow.
const ask = (command: SentinelCommand): Promise<unknown> => {
  if (!child || !ready) return Promise.resolve(null);
  const target = child;
  return new Promise((resolve) => {
    const id = nextId++;
    const timer = setTimeout(() => {
      pending.delete(id);
      logger.warn(`sentinel ${command.op} timed out`);
      resolve(null);
    }, TIMEOUT_MS[command.op]);
    pending.set(id, { op: command.op, timer, settle: resolve });
    target.postMessage({ ...command, id } satisfies MainMessage);
  });
};

const validated = <T>(schema: z.ZodType<T>, data: unknown): T | null => {
  if (data === null) return null;
  const result = schema.safeParse(data);
  if (!result.success) logger.warn("sentinel returned an invalid result");
  return result.success ? result.data : null;
};

// Null means unverified to every caller.
export const scanWithSentinel = (): Promise<MachineScan | null> =>
  (scanning ??= ask({ op: "scan" })
    .then((result) => validated(machineScanSchema, result))
    .finally(() => {
      scanning = null;
    }));

export const closeWithSentinel = async (target: CloseTarget): Promise<CloseOutcome | null> =>
  validated(closeOutcomeSchema, await ask({ op: "close", input: target }));

const sendKeptClosed = (): void => {
  void ask({ op: "keepClosed", input: { images: [...keptClosed] } });
};

// From now until the session ends, this app is closed again whenever it starts.
export const keepClosed = (image: string): void => {
  if (keptClosed.has(image)) return;
  keptClosed.add(image);
  sendKeptClosed();
};

export const releaseKeptClosed = (): void => {
  if (keptClosed.size === 0) return;
  keptClosed.clear();
  sendKeptClosed();
};

export const setLockdown = async (on: boolean): Promise<boolean> => {
  lockdownWanted = on;
  const result = validated(lockdownResultSchema, await ask({ op: "lockdown", input: { on } }));
  return result?.keysBlocked ?? false;
};

export const foregroundWithSentinel = async (): Promise<ForegroundOwner | null> =>
  validated(foregroundResultSchema, await ask({ op: "foreground" }));

export const internetLevel = async (): Promise<InternetLevel> =>
  validated(internetResultSchema, await ask({ op: "internet" })) ?? "unknown";

export const lookForWifi = async (): Promise<Omit<WifiStatus, "internet"> | null> =>
  validated(wifiLookSchema, await ask({ op: "wifiLook" }));

export const joinWifi = async (input: WifiJoin): Promise<JoinOutcome | null> =>
  validated(joinOutcomeSchema, await ask({ op: "wifiJoin", input }));

export const turnWifiOn = async (): Promise<boolean> =>
  validated(wifiOnSchema, await ask({ op: "wifiOn" })) ?? false;

export const onInputReport = (
  listener: (injected: number, printScreen: number) => void,
): (() => void) => {
  inputListeners.add(listener);
  return () => inputListeners.delete(listener);
};

export const onSentinelExit = (listener: () => void): (() => void) => {
  exitListeners.add(listener);
  return () => exitListeners.delete(listener);
};

export const onProcessStarted = (listener: (name: string, pid: number) => void): (() => void) => {
  startListeners.add(listener);
  return () => startListeners.delete(listener);
};
