import { expect, test } from "vitest";
import type { ProcessInfo } from "@shared/sentinel/deep-rules";
import { createCloseApp } from "./close-app";
import type { Platform } from "./platform/platform";

const teams = { kind: "app", process: "ms-teams.exe" } as const;

// Like Teams: when a child dies under a running, unfrozen parent, the parent starts itself again.
const supervisedApp = (options: { refuse?: boolean } = {}) => {
  let procs: ProcessInfo[] = [
    { pid: 10, ppid: 1, name: "ms-teams.exe", path: null },
    { pid: 11, ppid: 10, name: "msedgewebview2.exe", path: null },
    { pid: 12, ppid: 10, name: "ms-teams.exe", path: null },
  ];
  let nextPid = 100;
  const frozen = new Set<number>();
  const resumed: number[] = [];
  const alive = (pid: number) => procs.some((proc) => proc.pid === pid);
  const platform = {
    processes: () => procs,
    suspend: (pid: number) => frozen.add(pid) && true,
    resume: (pid: number) => {
      frozen.delete(pid);
      resumed.push(pid);
    },
    terminate: (pid: number) => {
      if (options.refuse) return false;
      const gone = procs.find((proc) => proc.pid === pid);
      procs = procs.filter((proc) => proc.pid !== pid);
      if (gone && alive(gone.ppid) && !frozen.has(gone.ppid)) {
        procs.push({ pid: nextPid++, ppid: gone.ppid, name: "ms-teams.exe", path: null });
      }
      return true;
    },
  } satisfies Partial<Platform>;
  return { platform: platform as Platform, resumed, left: () => procs };
};

test("closes an app that restarts itself when its children die", async () => {
  const app = supervisedApp();
  expect(await createCloseApp(app.platform, new Set())(teams)).toBe("closed");
  expect(app.left()).toEqual([]);
});

test("thaws a process it froze but could not end", async () => {
  const app = supervisedApp({ refuse: true });
  expect(await createCloseApp(app.platform, new Set())(teams)).toBe("accessDenied");
  expect(new Set(app.resumed)).toEqual(new Set([10, 11, 12]));
});
