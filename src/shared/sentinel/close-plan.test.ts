import { expect, test } from "vitest";
import { planClose, protectedPids } from "./close-plan";
import type { ProcessInfo } from "./deep-rules";

const proc = (
  pid: number,
  ppid: number,
  name: string,
  path: string | null = null,
): ProcessInfo => ({
  pid,
  ppid,
  name,
  path,
});

const own = "c:\\app\\letshyre.exe";

test("never closes this app's own processes, and closes parents before children", () => {
  const procs = [
    proc(1, 0, "explorer.exe"),
    proc(100, 1, "letshyre.exe", own),
    proc(101, 100, "letshyre.exe", own),
    // A browser this app launched is ours to keep, even though it is blocked.
    proc(102, 100, "chrome.exe"),
    proc(200, 1, "chrome.exe"),
    proc(201, 200, "chrome.exe"),
    proc(202, 201, "chrome.exe"),
  ];
  const shielded = protectedPids(procs, 101, new Set([own]));
  expect([...shielded].toSorted((a, b) => a - b)).toEqual([1, 100, 101, 102]);
  expect(planClose({ kind: "app", process: "chrome.exe" }, procs, shielded)).toEqual([
    200, 201, 202,
  ]);
  expect(planClose({ kind: "pid", pid: 100 }, procs, shielded)).toEqual([]);
});

test("a shared updater is closed only inside the blocked app's own folder", () => {
  const procs = [
    proc(10, 1, "discord.exe", "c:\\users\\a\\appdata\\local\\discord\\app\\discord.exe"),
    proc(11, 1, "update.exe", "c:\\users\\a\\appdata\\local\\discord\\update.exe"),
    proc(12, 1, "update.exe", "c:\\users\\a\\appdata\\local\\figma\\update.exe"),
    proc(13, 1, "update.exe", null),
  ];
  const plan = planClose({ kind: "app", process: "discord.exe" }, procs, new Set());
  expect(plan.toSorted((a, b) => a - b)).toEqual([10, 11]);
});

test("a PID is closed only while it runs the program the scan saw", () => {
  const procs = [proc(1, 0, "explorer.exe"), proc(300, 1, "Notepad.exe"), proc(301, 300, "x.exe")];
  expect(planClose({ kind: "pid", pid: 300 }, procs, new Set(), "notepad.exe")).toEqual([300, 301]);
  expect(planClose({ kind: "pid", pid: 300 }, procs, new Set(), "obs64.exe")).toEqual([]);
  expect(planClose({ kind: "pid", pid: 300 }, procs, new Set())).toEqual([]);
});
