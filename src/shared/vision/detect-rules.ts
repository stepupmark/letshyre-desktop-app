// What a `/api/v1/detect` answer shows, ported from the site's detectViolations. Objects are
// reported whatever the faces show: a phone held up while leaning out of frame is still a
// phone. Gaze only counts for a candidate seen alone. A television is noted, never counted.

// What a candidate must not have in reach. A book is notes.
const OBJECT_LABELS = ["cell phone", "laptop", "book"] as const;

export type ObjectLabel = (typeof OBJECT_LABELS)[number];

export type DetectFinding =
  | { kind: "noFace" }
  | { kind: "multipleFaces" }
  | { kind: "object"; label: ObjectLabel; instant: boolean }
  | { kind: "screen" }
  | { kind: "notLooking" }
  | { kind: "eyesClosed" };

// Below this the detector's box is logged by the service and dropped here.
export const OBJECT_CONFIDENCE_FLOOR = 0.35;
// A background figure smaller than this share of the main face is not a second person.
export const SECOND_PERSON_SCALE = 0.25;

// COCO class ids survive a model relabelling; the label string doesn't. A clear phone is
// often in view for one frame, so it confirms on one.
const OBJECT_RULES: Record<ObjectLabel, { classId: number; minArea: number; instantAt?: number }> =
  {
    "cell phone": { classId: 67, minArea: 0.004, instantAt: 0.6 },
    laptop: { classId: 63, minArea: 0.005 },
    // A larger floor: a shelf of books across the room is not in reach.
    book: { classId: 73, minArea: 0.02 },
  };

// A television or monitor. Most are furniture, so it is noted for a reviewer, never counted.
const SCREEN = { classId: 62, label: "tv", minArea: 0.03 };

type Json = Record<string, unknown>;

const record = (value: unknown): Json =>
  typeof value === "object" && value !== null ? { ...value } : {};

const num = (value: unknown): number | undefined =>
  typeof value === "number" && Number.isFinite(value) ? value : undefined;

const list = (value: unknown): Json[] => (Array.isArray(value) ? value.map(record) : []);

const areaOf = (item: Json): number => {
  const ratio = num(item["area_ratio"]) ?? num(item["area"]);
  if (ratio !== undefined && ratio > 0) return ratio;
  const box = item["bbox"] ?? item["box"];
  if (Array.isArray(box) && box.length === 4) {
    const [x1, y1, x2, y2] = box.map((v) => num(v) ?? Number.NaN);
    const area = Math.abs(((x2 ?? 0) - (x1 ?? 0)) * ((y2 ?? 0) - (y1 ?? 0)));
    return Number.isFinite(area) ? area : 0;
  }
  return 0;
};

// Null when the boxes say nothing, so the scalar counts get the say.
const hasSignificantSecond = (items: Json[]): boolean | null => {
  if (items.length < 2) return null;
  const areas = items
    .map(areaOf)
    .filter((area) => area > 0)
    .toSorted((a, b) => b - a);
  const [primary, ...rest] = areas;
  if (primary === undefined || rest.length === 0) return null;
  return rest.some((area) => area / primary >= SECOND_PERSON_SCALE);
};

const isPerson = (item: Json) =>
  item["class_id"] === 0 || String(item["label"]).toLowerCase() === "person";

const hasSecondPerson = (result: Json): boolean => {
  const faces = list(result["faces"] ?? result["faces_detected"] ?? result["face_details"]);
  const persons = Array.isArray(result["persons"])
    ? list(result["persons"])
    : list(result["objects_detected"]).filter(isPerson);
  const byFaces = hasSignificantSecond(faces);
  const byPersons = hasSignificantSecond(persons);
  if (byFaces || byPersons) return true;
  if (byFaces === false || byPersons === false) return false;
  return (num(result["face_count"]) ?? 0) > 1 || (num(result["yolo_person_count"]) ?? 0) > 1;
};

const labelOf = (item: Json): ObjectLabel | null => {
  const byClass = OBJECT_LABELS.find((label) => OBJECT_RULES[label].classId === item["class_id"]);
  if (byClass) return byClass;
  const label = String(item["label"]).toLowerCase();
  return OBJECT_LABELS.find((known) => known === label) ?? null;
};

const isScreen = (item: Json) =>
  item["class_id"] === SCREEN.classId || String(item["label"]).toLowerCase() === SCREEN.label;

// A payload without a score is matched on its label rather than dropped.
const confidenceOf = (item: Json) => num(item["confidence"]) ?? num(item["score"]) ?? 1;

const isClear = (item: Json, minArea: number): boolean =>
  confidenceOf(item) >= OBJECT_CONFIDENCE_FLOOR && (num(item["area_ratio"]) ?? minArea) >= minArea;

const objectFindings = (result: Json): DetectFinding[] => {
  const items = list(result["objects_detected"]);
  const best = new Map<ObjectLabel, number>();
  for (const item of items) {
    const label = labelOf(item);
    if (!label || !isClear(item, OBJECT_RULES[label].minArea)) continue;
    best.set(label, Math.max(best.get(label) ?? 0, confidenceOf(item)));
  }
  const objects = [...best].map(([label, confidence]): DetectFinding => {
    const instantAt = OBJECT_RULES[label].instantAt;
    return { kind: "object", label, instant: instantAt !== undefined && confidence >= instantAt };
  });
  const screen = items.some((item) => isScreen(item) && isClear(item, SCREEN.minArea));
  return screen ? [...objects, { kind: "screen" }] : objects;
};

// Null when the service gave no verdict; a failed check never counts against anyone.
export const readDetection = (body: unknown): DetectFinding[] | null => {
  const result = record(body);
  if (result["success"] !== true) return null;
  const objects = objectFindings(result);
  if (hasSecondPerson(result)) return [{ kind: "multipleFaces" }, ...objects];
  if (result["face_detected"] !== true || result["face_count"] === 0) {
    return [{ kind: "noFace" }, ...objects];
  }
  // Gaze and closed eyes are only ever hints, and only for a candidate seen alone.
  const gaze: DetectFinding[] =
    result["looking_at_camera"] === false
      ? [{ kind: "notLooking" }]
      : result["eyes_open"] === false
        ? [{ kind: "eyesClosed" }]
        : [];
  return [...objects, ...gaze];
};
