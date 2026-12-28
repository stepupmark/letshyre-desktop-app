import { beforeEach, expect, test, vi } from "vitest";
import {
  admitViolation,
  emptyLedger,
  type ViolationLedger,
} from "@shared/interview/violation-policy";
import type { CloseOutcome } from "@shared/sentinel/close-plan";
import { createAppCloser, type FoundApp } from "./app-closer";

vi.mock("@main/journal/event-journal", () => ({ record: () => undefined }));

const app = (name: string, extra: Partial<FoundApp> = {}): FoundApp => ({
  name,
  code: "blocked_app",
  targets: [{ kind: "app", process: `${name}.exe` }],
  remote: false,
  ...extra,
});
const slack = app("Slack");

let time = 0;
let outcome: CloseOutcome | null = "closed";
let ledger: ViolationLedger = emptyLedger;
let log: string[] = [];

const closer = () =>
  createAppCloser({
    now: () => time,
    close: async () => outcome,
    // The real policy, so a cooldown here is the one a candidate gets.
    report: (code, apps, state) => {
      const admitted = admitViolation(ledger, code, time);
      ledger = admitted.ledger;
      if (admitted.decision === "strike") log.push(`strike ${state} ${apps.join("+")}`);
      return admitted.decision;
    },
    onClosed: (apps) => log.push(`closed ${apps.join("+")}`),
    onCleared: () => log.push("cleared"),
  });

beforeEach(() => {
  time = 0;
  outcome = "closed";
  ledger = emptyLedger;
  log = [];
});

// One scan every five seconds, as in the interview.
const scans = async (it: ReturnType<typeof closer>, seconds: number, found: FoundApp[]) => {
  for (const end = time + seconds * 1000; time < end; time += 5000) await it.see(found);
};

test("an app closed in time is a warning, and opening it again is a strike", async () => {
  const it = closer();
  await it.see([slack]);
  await scans(it, 60, []);
  await it.see([slack]);
  expect(log).toEqual(["closed Slack", "strike reopened Slack"]);
});

test("an app that stays open costs a strike every 30 s until the Close button works", async () => {
  const it = closer();
  outcome = "stillRunning";
  await scans(it, 60, [slack]);
  expect(log).toEqual(["strike open Slack", "strike open Slack"]);

  expect(await it.retry()).toBe(false);
  outcome = "closed";
  expect(await it.retry()).toBe(true);
  expect(log.slice(2)).toEqual(["cleared"]);
});

test("an app we may not close counts once, unless it lets someone else in", async () => {
  outcome = "accessDenied";
  await scans(closer(), 120, [slack]);
  expect(log).toEqual(["strike denied Slack"]);

  log = [];
  ledger = emptyLedger;
  await scans(closer(), 60, [app("AnyDesk", { remote: true })]);
  expect(log).toEqual(["strike open AnyDesk", "strike open AnyDesk"]);
});

test("an app a partial scan cannot see is neither counted nor taken for closed", async () => {
  const it = closer();
  const helper = app("Helper", { targets: [{ kind: "pid", pid: 7 }] });
  outcome = "accessDenied";
  await it.see([helper]);
  time += 60_000;
  await it.see([], true);
  await it.see([helper]);
  expect(log).toEqual(["strike denied Helper"]);
});

test("our own failure to close an app never counts", async () => {
  const it = closer();
  outcome = null;
  await scans(it, 60, [slack]);
  expect(log).toEqual([]);
  outcome = "closed";
  await it.see([slack]);
  expect(log).toEqual(["closed Slack"]);
});

test("an app that keeps restarting itself is closed a few times before it counts", async () => {
  const it = closer();
  await scans(it, 20, [slack]);
  expect(log).toEqual(["closed Slack"]);
  await it.see([slack]);
  expect(log).toEqual(["closed Slack", "strike reopened Slack"]);
});

test("several apps stuck together cost one strike, also after one of them leaves", async () => {
  const it = closer();
  outcome = "stillRunning";
  const tool = app("Cluely", { code: "ai_tool" });
  await scans(it, 15, [tool, slack]);
  await scans(it, 10, [slack]);
  expect(log).toEqual(["strike open Cluely+Slack"]);
});

test("an app opened again gets a moment to show its window; a new one does not", async () => {
  const it = closer();
  expect([...it.waitingFor(["Slack"])]).toEqual([]);
  await it.see([slack]);
  time += 60_000;
  expect([...it.waitingFor(["Slack"])]).toEqual(["Slack"]);
  time += 5000;
  expect([...it.waitingFor(["Slack"])]).toEqual([]);
  // Gone and started once more: the wait begins again.
  it.waitingFor([]);
  expect([...it.waitingFor(["Slack"])]).toEqual(["Slack"]);
});

test("a close that finishes after the interview ended reports nothing", async () => {
  const it = closer();
  outcome = "stillRunning";
  const seen = it.see([slack]);
  it.stop();
  await seen;
  expect(log).toEqual([]);
});
