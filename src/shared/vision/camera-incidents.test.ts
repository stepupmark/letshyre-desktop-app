import { expect, test } from "vitest";
import { createCameraIncidents, localFindings } from "./camera-incidents";
import { readDetection, type DetectFinding } from "./detect-rules";

const HELD_MS = 30_000;
const noFace: DetectFinding = { kind: "noFace" };
const phone = (instant: boolean): DetectFinding => ({
  kind: "object",
  label: "cell phone",
  instant,
});
const laptop: DetectFinding = { kind: "object", label: "laptop", instant: false };

const codes = (result: { due: { code: string }[] }) => result.due.map((strike) => strike.code);

const face = (area: number) => ({ area_ratio: area });
const withFaces = (faces: object[]) => ({
  success: true,
  face_detected: true,
  face_count: faces.length,
  faces,
  objects_detected: [{ label: "cell phone", confidence: 0.9, area_ratio: 0.02 }],
});

test("a second person is reported with what is in view; a small face behind is not one", () => {
  expect(readDetection(withFaces([face(0.2), face(0.1)]))).toEqual([
    { kind: "multipleFaces" },
    { kind: "object", label: "cell phone", instant: true },
  ]);
  expect(readDetection(withFaces([face(0.2), face(0.01)]))).toEqual([
    { kind: "object", label: "cell phone", instant: true },
  ]);
});

test("faint boxes are dropped, and a failed check says nothing", () => {
  const objects = [{ class_id: 67, label: "phone", confidence: 0.3, area_ratio: 0.02 }];
  expect(readDetection({ success: true, face_detected: false, objects_detected: objects })).toEqual(
    [noFace],
  );
  expect(
    readDetection({ success: true, face_detected: true, face_count: 1, objects_detected: objects }),
  ).toEqual([]);
  expect(readDetection({ success: false, face_detected: false })).toBeNull();
});

test("one frame is not evidence, except a clear phone", () => {
  const incidents = createCameraIncidents({ heldMs: HELD_MS });
  expect(incidents.observe([laptop], 0)).toEqual({ due: [], pending: true, hints: [] });
  expect(codes(incidents.observe([], 5000))).toEqual([]);

  const fresh = createCameraIncidents({ heldMs: HELD_MS });
  expect(codes(fresh.observe([phone(true)], 0))).toEqual(["phone"]);
  expect(
    codes(createCameraIncidents({ heldMs: HELD_MS }).observe([phone(false), laptop], 0)),
  ).toEqual([]);
});

test("an empty seat is hinted at after three seconds and strikes only after seven", () => {
  const incidents = createCameraIncidents({ heldMs: HELD_MS });
  const seen = [0, 1000, 3000, 6000].map((at) => incidents.observe([noFace], at));
  expect(seen.map(codes).flat()).toEqual([]);
  expect(seen.map((frame) => frame.hints)).toEqual([[], [], ["noFace"], ["noFace"]]);
  expect(codes(incidents.observe([noFace], 7000))).toEqual(["no_face"]);
});

test("a held object strikes once more after the held time, then never again", () => {
  const incidents = createCameraIncidents({ heldMs: HELD_MS });
  incidents.observe([laptop], 0);
  expect(codes(incidents.observe([laptop], 1000))).toEqual(["device"]);
  incidents.landed("object", 1000);

  for (let at = 6000; at < 31_000; at += 5000)
    expect(codes(incidents.observe([laptop], at))).toEqual([]);
  expect(codes(incidents.observe([laptop], 31_000))).toEqual(["device"]);
  incidents.landed("object", 31_000);
  for (let at = 36_000; at < 100_000; at += 5000) {
    expect(codes(incidents.observe([laptop], at))).toEqual([]);
  }
});

test("a strike held back stays due, and a phone joining a laptop strikes once as devices", () => {
  const incidents = createCameraIncidents({ heldMs: HELD_MS });
  incidents.observe([laptop, phone(false)], 0);
  expect(codes(incidents.observe([laptop, phone(false)], 1000))).toEqual(["device"]);
  expect(codes(incidents.observe([laptop, phone(false)], 2000))).toEqual(["device"]);
});

test("a phone seen with no face still strikes as a phone", () => {
  const body = {
    success: true,
    face_detected: false,
    objects_detected: [{ class_id: 67, confidence: 0.9, area_ratio: 0.02 }],
  };
  const findings = readDetection(body) ?? [];
  expect(codes(createCameraIncidents({ heldMs: HELD_MS }).observe(findings, 0))).toEqual(["phone"]);
});

const roomWithTv = (...objects: object[]) =>
  readDetection({
    success: true,
    face_detected: true,
    face_count: 1,
    objects_detected: [{ class_id: 62, label: "tv", confidence: 0.9, area_ratio: 0.3 }, ...objects],
  }) ?? [];

test("a television in the room never strikes, and does not hide a phone", () => {
  expect(roomWithTv()).toEqual([{ kind: "screen" }]);

  const incidents = createCameraIncidents({ heldMs: HELD_MS });
  for (let at = 0; at < 15 * 60_000; at += 5000)
    expect(incidents.observe(roomWithTv(), at)).toEqual({ due: [], pending: false, hints: [] });
  const phoneInHand = { class_id: 67, confidence: 0.9, area_ratio: 0.02 };
  expect(codes(incidents.observe(roomWithTv(phoneInHand), 15 * 60_000))).toEqual(["phone"]);
});

test("on-device samples need three of the last four", () => {
  const incidents = createCameraIncidents({ heldMs: HELD_MS, window: 4, needed: 3 });
  const phoneSample = localFindings(1, 0.9);
  expect(codes(incidents.observe(phoneSample, 0))).toEqual([]);
  expect(codes(incidents.observe(localFindings(1, 0.1), 1000))).toEqual([]);
  expect(codes(incidents.observe(phoneSample, 2000))).toEqual([]);
  expect(codes(incidents.observe(phoneSample, 3000))).toEqual(["phone"]);
});
