import type { ProcessCategory } from "@shared/blocklist/blocklist";
import type { CheckId, Verdict } from "@shared/policy/scan.schema";
import type { CloseTarget } from "@shared/sentinel/close-plan";
import type { Threat, ThreatType } from "@shared/sentinel/threat.schema";

export type Reason =
  { kind: "check"; check: ProcessCategory } | { kind: "threat"; type: ThreatType };

// One running app, however many checks caught it. Closing it closes every target.
export type AppIssue = { key: string; name: string; reasons: Reason[]; targets: CloseTarget[] };

// Something only the candidate can fix: a display, a VM, a threat with no process.
export type ManualIssue =
  | { key: string; kind: "display"; verdict: Verdict }
  | { key: string; kind: "threat"; threat: Threat }
  | { key: string; kind: "check"; verdict: Verdict };

export type Issues = {
  apps: AppIssue[];
  manual: ManualIssue[];
  unverified: Verdict[];
  passed: Verdict[];
  notices: string[];
};

const isProcessCheck = (id: CheckId): id is ProcessCategory => id !== "hdmi" && id !== "deep";

const sameReason = (a: Reason, b: Reason) =>
  a.kind === "check"
    ? b.kind === "check" && a.check === b.check
    : b.kind === "threat" && a.type === b.type;

const sameTarget = (a: CloseTarget, b: CloseTarget) =>
  a.kind === "app"
    ? b.kind === "app" && a.process === b.process
    : b.kind === "pid" && a.pid === b.pid;

export const buildIssues = (verdicts: readonly Verdict[]): Issues => {
  const byName = new Map<string, AppIssue>();
  const manual: ManualIssue[] = [];
  const unverified: Verdict[] = [];
  const passed: Verdict[] = [];
  const notices = new Set<string>();

  let named = false;
  // Two processes called "Claude" are one app to the candidate.
  const addApp = (name: string, reason: Reason, target: CloseTarget) => {
    named = true;
    const id = name.trim().toLowerCase();
    const found = byName.get(id);
    if (!found) {
      byName.set(id, { key: `app:${id}`, name, reasons: [reason], targets: [target] });
      return;
    }
    if (!found.reasons.some((each) => sameReason(each, reason))) found.reasons.push(reason);
    if (!found.targets.some((each) => sameTarget(each, target))) found.targets.push(target);
  };

  for (const verdict of verdicts) {
    for (const notice of verdict.notices ?? []) notices.add(notice);
    if (verdict.status === "pass") {
      passed.push(verdict);
      continue;
    }
    if (verdict.status === "unverified") {
      unverified.push(verdict);
      continue;
    }
    if (verdict.id === "hdmi") {
      manual.push({ key: "display", kind: "display", verdict });
      continue;
    }
    named = false;
    if (isProcessCheck(verdict.id)) {
      for (const app of verdict.apps) {
        addApp(
          app.name,
          { kind: "check", check: verdict.id },
          { kind: "app", process: app.process },
        );
      }
    }
    for (const threat of verdict.threats ?? []) {
      if (threat.pid !== undefined && threat.name) {
        addApp(
          threat.name,
          { kind: "threat", type: threat.type },
          { kind: "pid", pid: threat.pid },
        );
      } else {
        named = true;
        manual.push({ key: `threat:${threat.type}:${threat.name}`, kind: "threat", threat });
      }
    }
    // A failing check must never vanish just because it named nothing.
    if (!named) {
      manual.push({ key: `check:${verdict.id}`, kind: "check", verdict });
    }
  }

  return { apps: [...byName.values()], manual, unverified, passed, notices: [...notices] };
};
