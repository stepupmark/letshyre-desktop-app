import { performance } from "node:perf_hooks";
import type {
  AppState,
  ViolationCode,
  ViolationDecision,
} from "@shared/interview/violation-policy";
import type { CloseOutcome, CloseTarget } from "@shared/sentinel/close-plan";
import { record } from "@main/journal/event-journal";

export type FoundApp = {
  name: string;
  code: ViolationCode;
  targets: CloseTarget[];
  // Someone else could be at the controls, so it goes on counting even when it can't be closed.
  remote: boolean;
};

// An app that can't be closed is tried again this often.
const RETRY_MS = 30_000;
// Back this soon after we closed it, the app restarted itself; the candidate has no way to open
// one. A few of those are closed again without counting.
const RESTART_MS = 15_000;
const MAX_RESTARTS = 3;
// How long an app the candidate was warned about gets to show its window. A scan can land between
// the start and the window, and the same act must not count one time and pass the next.
const WINDOW_WAIT_MS = 4000;

const WORST_FIRST = ["accessDenied", "respawned", "stillRunning"] as const;

type Incident = {
  app: FoundApp;
  openSince: number | null;
  closedAt: number | null;
  restarts: number;
  stuck: "open" | "denied" | null;
  triedAt: number;
  // A strike for an app that can't be closed is given once.
  excused: boolean;
  closing: boolean;
  // The latest scan found it. One that could not look says nothing either way.
  seen: boolean;
};

type Options = {
  close: (target: CloseTarget) => Promise<CloseOutcome | null>;
  report: (code: ViolationCode, apps: string[], state: AppState) => ViolationDecision | null;
  onClosed: (apps: string[]) => void;
  // Apps that had cost a strike are gone now.
  onCleared: () => void;
  now?: () => number;
};

const namesOf = (incidents: readonly Incident[]): string[] => [
  ...new Set(incidents.map(({ app }) => app.name).filter(Boolean)),
];

// Closes apps found during the interview, since the locked screen gives the candidate no way to.
// One closed in time is a warning; one that stays or comes back is a strike.
export const createAppCloser = ({
  close,
  report,
  onClosed,
  onCleared,
  now = () => performance.now(),
}: Options) => {
  const incidents = new Map<string, Incident>();
  let stopped = false;
  let running: Promise<void> = Promise.resolve();
  // Kept while anything is stuck, so one app leaving doesn't start a second count.
  let stuckCode: ViolationCode | null = null;
  let hiddenSince = new Map<string, number>();

  const wasClosed = (name: string): boolean => typeof incidents.get(name)?.closedAt === "number";
  const all = () => [...incidents.values()];

  const closeAll = async (targets: readonly CloseTarget[]): Promise<CloseOutcome | null> => {
    const outcomes = await Promise.all(targets.map((target) => close(target).catch(() => null)));
    return (
      WORST_FIRST.find((worst) => outcomes.includes(worst)) ??
      (outcomes.includes(null) ? null : "closed")
    );
  };

  const reportStuck = () => {
    const stuck = all().filter((incident) => incident.stuck && incident.seen && !incident.excused);
    const first = stuck[0];
    if (!first) {
      stuckCode = null;
      return;
    }
    stuckCode ??= first.app.code;
    const state = stuck.some((incident) => incident.stuck === "open") ? "open" : "denied";
    const decision = report(stuckCode, namesOf(stuck), state);
    if (decision !== "strike" && decision !== "terminate") return;
    for (const incident of stuck) incident.excused = incident.stuck === "denied";
  };

  const attempt = async (due: readonly Incident[], pressed = false): Promise<void> => {
    const closed: Incident[] = [];
    const reopened: Incident[] = [];
    let cleared = false;
    const tryOne = async (incident: Incident) => {
      incident.closing = true;
      incident.triedAt = now();
      const outcome = await closeAll(incident.app.targets);
      incident.closing = false;
      const { app, closedAt, openSince } = incident;
      record({
        type: "interview.appClose",
        app: app.name,
        code: app.code,
        outcome,
        openMs: now() - (openSince ?? now()),
        again: closedAt !== null,
      });
      // Our own failure to close it never counts; the next check tries again.
      if (outcome === null) return;
      if (outcome !== "closed") {
        incident.stuck = outcome === "accessDenied" && !app.remote ? "denied" : "open";
        return;
      }
      const restarted =
        closedAt !== null &&
        (openSince ?? 0) - closedAt < RESTART_MS &&
        incident.restarts < MAX_RESTARTS;
      if (incident.stuck) cleared = true;
      else if (closedAt === null) closed.push(incident);
      else if (restarted) incident.restarts += 1;
      else reopened.push(incident);
      Object.assign(incident, { stuck: null, excused: false, openSince: null, closedAt: now() });
    };
    await Promise.all(due.map(tryOne));
    if (stopped) return;
    if (closed.length > 0) onClosed(namesOf(closed));
    const back = reopened[0];
    if (back) report(back.app.code, namesOf(reopened), "reopened");
    // Pressing Close never costs a strike; the next scan counts what is still open.
    if (!pressed) reportStuck();
    if (cleared && !all().some(({ stuck }) => stuck)) onCleared();
  };

  return {
    // What the latest scan found. Safe to call while a close is still running. After a partial
    // scan, an app known only by its process ID may still be open.
    see: (found: readonly FoundApp[], partial = false): Promise<void> => {
      const names = new Set(found.map(({ name }) => name));
      for (const [name, incident] of incidents) {
        if (names.has(name) || incident.closing || incident.openSince === null) continue;
        incident.seen = false;
        if (partial && incident.app.targets.some(({ kind }) => kind === "pid")) continue;
        // Gone without us. The candidate was told about it only if it had counted.
        const closedAt = incident.stuck ? now() : incident.closedAt;
        Object.assign(incident, { stuck: null, excused: false, openSince: null, closedAt });
      }
      const due: Incident[] = [];
      for (const app of found) {
        const incident = incidents.get(app.name) ?? {
          app,
          openSince: null,
          closedAt: null,
          restarts: 0,
          stuck: null,
          triedAt: -Infinity,
          excused: false,
          closing: false,
          seen: true,
        };
        incidents.set(app.name, incident);
        incident.seen = true;
        if (incident.closing) continue;
        incident.app = app;
        incident.openSince ??= now();
        const waits = incident.excused || (incident.stuck && now() - incident.triedAt < RETRY_MS);
        if (!waits) due.push(incident);
      }
      if (due.length === 0) {
        reportStuck();
        return Promise.resolve();
      }
      const work = attempt(due);
      running = Promise.all([running, work]).then(() => undefined);
      return work;
    },

    wasClosed,

    // Of the apps running without a window, those still to wait for. The rest close quietly.
    waitingFor: (hidden: readonly string[]): Set<string> => {
      const warned = hidden.filter(wasClosed);
      hiddenSince = new Map(warned.map((name) => [name, hiddenSince.get(name) ?? now()]));
      return new Set(
        warned.filter((name) => now() - (hiddenSince.get(name) ?? 0) < WINDOW_WAIT_MS),
      );
    },

    // The candidate's Close button. True once nothing that counted is open any more.
    retry: async (): Promise<boolean> => {
      await running;
      const stuck = all().filter(({ stuck: state, closing }) => state === "open" && !closing);
      if (stuck.length > 0 && !stopped) await attempt(stuck, true);
      return !all().some(({ stuck: state }) => state === "open");
    },

    stop: (): void => {
      stopped = true;
    },
  };
};
