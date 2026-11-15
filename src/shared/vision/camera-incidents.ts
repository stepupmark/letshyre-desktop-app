import type { ViolationCode } from "@shared/interview/violation-policy";
import type { DetectFinding, ObjectLabel } from "./detect-rules";

// When a camera finding becomes a strike, ported from the site's incident tracker,
// violation stabilizer and strike policy. One frame is not evidence: a finding has to show
// in two of the last three frames (a clear phone in one). Each incident strikes once, and
// once more for every `heldMs` it stays (objects only once more).

export type IncidentKey = "noFace" | "multipleFaces" | "object";

export type CameraStrike = { key: IncidentKey; code: ViolationCode; labels: ObjectLabel[] };

const WINDOW = 3;
const NEEDED = 2;
// Looking down at notes is not leaving; an empty seat strikes only after this long.
export const NO_FACE_STRIKE_AFTER_MS = 7000;

// How long a finding has to be gone before it coming back is a new incident.
const RETURN_RULES: Record<IncidentKey, { gapMs: number; misses: number }> = {
  noFace: { gapMs: 1500, misses: 1 },
  multipleFaces: { gapMs: 6000, misses: 2 },
  object: { gapMs: 6000, misses: 2 },
};

const MAX_RESTRIKES: Record<IncidentKey, number> = {
  noFace: Infinity,
  multipleFaces: Infinity,
  object: 1,
};

type Incident = {
  hits: boolean[];
  startedAt: number;
  lastSeenAt: number;
  misses: number;
  struckAt: number | null;
  restrikes: number;
};

type Seen = { key: IncidentKey; instant: boolean; labels: ObjectLabel[] };

// Every object in view is one incident, so a phone and a laptop together strike once.
const group = (findings: DetectFinding[]): Seen[] => {
  const seen: Seen[] = [];
  const objects = findings.filter((finding) => finding.kind === "object");
  for (const finding of findings) {
    if (finding.kind !== "object") seen.push({ key: finding.kind, instant: false, labels: [] });
  }
  if (objects.length > 0) {
    seen.push({
      key: "object",
      instant: objects.some((object) => object.instant),
      labels: objects.map((object) => object.label),
    });
  }
  return seen;
};

const codeOf = ({ key, labels }: Seen): ViolationCode => {
  if (key === "noFace") return "no_face";
  if (key === "multipleFaces") return "multiple_faces";
  return labels.length === 1 && labels[0] === "cell phone" ? "phone" : "device";
};

export const createCameraIncidents = ({ heldMs }: { heldMs: number }) => {
  const incidents = new Map<IncidentKey, Incident>();

  const isDue = (key: IncidentKey, incident: Incident, instant: boolean, now: number) => {
    const confirmed = instant || incident.hits.filter(Boolean).length >= NEEDED;
    if (!confirmed) return false;
    if (key === "noFace" && now - incident.startedAt < NO_FACE_STRIKE_AFTER_MS) return false;
    if (incident.struckAt === null) return true;
    return incident.restrikes < MAX_RESTRIKES[key] && now - incident.struckAt >= heldMs;
  };

  return {
    // Takes one frame's findings. `due` are the strikes to report; `pending` means a
    // finding is building up and a quicker frame would settle it.
    observe: (findings: DetectFinding[], now: number) => {
      const seen = group(findings);
      const present = new Set(seen.map((each) => each.key));
      for (const [key, incident] of incidents) {
        if (present.has(key)) continue;
        incident.misses += 1;
        incident.hits = [...incident.hits, false].slice(-WINDOW);
      }

      const due: CameraStrike[] = [];
      let pending = false;
      for (const each of seen) {
        const rule = RETURN_RULES[each.key];
        const previous = incidents.get(each.key);
        const isNew =
          !previous || (previous.misses >= rule.misses && now - previous.lastSeenAt >= rule.gapMs);
        const incident: Incident = isNew
          ? { hits: [], startedAt: now, lastSeenAt: now, misses: 0, struckAt: null, restrikes: 0 }
          : previous;
        incident.hits = [...incident.hits, true].slice(-WINDOW);
        incident.lastSeenAt = now;
        incident.misses = 0;
        incidents.set(each.key, incident);

        if (isDue(each.key, incident, each.instant, now)) {
          due.push({ key: each.key, code: codeOf(each), labels: each.labels });
        } else if (incident.struckAt === null) {
          pending = true;
        }
      }
      return { due, pending };
    },

    // Only a strike that actually landed ends the wait; one held back by the reaction
    // window keeps its evidence and is due again on the next frame.
    landed: (key: IncidentKey, now: number) => {
      const incident = incidents.get(key);
      if (!incident) return;
      if (incident.struckAt !== null) incident.restrikes += 1;
      incident.struckAt = now;
      incident.hits = [];
    },
  };
};
