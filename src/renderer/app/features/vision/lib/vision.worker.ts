import { FaceDetector, ObjectDetector } from "@mediapipe/tasks-vision";
import loaderUrl from "@mediapipe/tasks-vision/vision_wasm_module_internal.js?url";
import binaryUrl from "@mediapipe/tasks-vision/vision_wasm_module_internal.wasm?url";
import faceModelUrl from "../models/blaze_face_short_range-v1.tflite?url";
import objectModelUrl from "../models/efficientdet_lite0-v1.tflite?url";

// The camera work the page's own thread must not do: the on-device face and phone watches
// (BlazeFace, EfficientDet-Lite0) and JPEG encoding for the cloud checks. Frames arrive as
// transferred ImageBitmaps and are always closed here.

// No CSP reaches a worker, so MediaPipe's usage logging would leave from here. Nothing this
// worker needs lives on another origin.
const ownFetch = self.fetch.bind(self);
self.fetch = (input, init) => {
  const url = input instanceof Request ? input.url : String(input);
  return new URL(url, self.location.href).origin === self.location.origin
    ? ownFetch(input, init)
    : Promise.reject(new TypeError("blocked"));
};

export type VisionRequest =
  | { type: "load"; phoneWatch: boolean }
  | { type: "watch"; id: number; frame: ImageBitmap; at: number; phone: boolean }
  | { type: "encode"; id: number; frame: ImageBitmap; quality: number };

export type VisionReply =
  | { type: "ready"; phoneWatch: boolean }
  | { type: "loadFailed"; error: string }
  | {
      type: "watched";
      id: number;
      faces: number;
      // Largest face as a share of the frame, 0 with none.
      faceArea: number;
      // The middle of the largest face, 0 to 1 across and down the frame.
      faceCentre: { x: number; y: number } | null;
      // Head turn of the largest face: nose offset from between the eyes, in eye widths.
      yaw: number | null;
      phone: number | null;
      // Mean luminance, and mean change from the last frame, both 0 to 1.
      brightness: number;
      change: number;
      ms: number;
    }
  | { type: "encoded"; id: number; jpeg: Uint8Array }
  | { type: "failed"; id: number; error: string };

const fileset = { wasmLoaderPath: loaderUrl, wasmBinaryPath: binaryUrl };
let faces: FaceDetector | null = null;
let phones: ObjectDetector | null = null;

const reply = (message: VisionReply, transfer: Transferable[] = []) =>
  self.postMessage(message, { transfer });

// MediaPipe clears the global loader factory after building each detector, and a module
// import never runs twice, so its own import() finds nothing the second time. The factory
// is kept from the first import and put back before each detector is built.
let factory: unknown = null;
const restoreFactory = async () => {
  if (!factory) {
    const loaded: unknown = await import(/* @vite-ignore */ loaderUrl);
    factory =
      typeof loaded === "object" && loaded !== null && "default" in loaded ? loaded.default : null;
  }
  Object.assign(self, { ModuleFactory: factory });
};

const load = async (phoneWatch: boolean) => {
  await restoreFactory();
  faces = await FaceDetector.createFromOptions(fileset, {
    baseOptions: { modelAssetPath: faceModelUrl, delegate: "CPU" },
    runningMode: "VIDEO",
    minDetectionConfidence: 0.5,
  });
  if (!phoneWatch) return false;
  // The phone model is the heavy one; a low tier never loads it.
  await restoreFactory();
  phones = await ObjectDetector.createFromOptions(fileset, {
    baseOptions: { modelAssetPath: objectModelUrl, delegate: "CPU" },
    runningMode: "VIDEO",
    categoryAllowlist: ["cell phone"],
    scoreThreshold: 0.3,
    maxResults: 3,
  });
  return true;
};

// A thumbnail is enough to tell a covered lens or a frame that never changes.
const THUMB_W = 16;
const THUMB_H = 12;
const thumbCanvas = new OffscreenCanvas(THUMB_W, THUMB_H);
const thumbContext = thumbCanvas.getContext("2d", { willReadFrequently: true });
let previousThumb: Float32Array | null = null;

const feedOf = (frame: ImageBitmap) => {
  if (!thumbContext) return { brightness: 1, change: 1 };
  thumbContext.drawImage(frame, 0, 0, THUMB_W, THUMB_H);
  const { data } = thumbContext.getImageData(0, 0, THUMB_W, THUMB_H);
  const luma = new Float32Array(THUMB_W * THUMB_H);
  for (let i = 0; i < luma.length; i += 1) {
    const [r = 0, g = 0, b = 0] = data.subarray(i * 4, i * 4 + 3);
    luma[i] = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  }
  const brightness = luma.reduce((sum, value) => sum + value, 0) / luma.length;
  const last = previousThumb;
  const change = last
    ? luma.reduce((sum, value, i) => sum + Math.abs(value - (last[i] ?? 0)), 0) / luma.length
    : 1;
  previousThumb = luma;
  return { brightness, change };
};

const watch = (frame: ImageBitmap, at: number, phone: boolean) => {
  const started = performance.now();
  const detections = faces?.detectForVideo(frame, at).detections ?? [];
  const found = detections.length;
  const faceArea = Math.max(
    0,
    ...detections.map(
      ({ boundingBox: box }) =>
        ((box?.width ?? 0) * (box?.height ?? 0)) / (frame.width * frame.height),
    ),
  );
  const largest = detections.toSorted(
    (a, b) =>
      (b.boundingBox?.width ?? 0) * (b.boundingBox?.height ?? 0) -
      (a.boundingBox?.width ?? 0) * (a.boundingBox?.height ?? 0),
  )[0];
  const box = largest?.boundingBox;
  const faceCentre = box
    ? {
        x: (box.originX + box.width / 2) / frame.width,
        y: (box.originY + box.height / 2) / frame.height,
      }
    : null;
  const [eyeA, eyeB, nose] = largest?.keypoints ?? [];
  const eyes = eyeA && eyeB ? Math.abs(eyeA.x - eyeB.x) : 0;
  const yaw = eyeA && eyeB && nose && eyes > 0 ? (nose.x - (eyeA.x + eyeB.x) / 2) / eyes : null;
  const feed = feedOf(frame);
  const best =
    phone && phones
      ? Math.max(
          0,
          ...phones
            .detectForVideo(frame, at + 1)
            .detections.map((d) => d.categories[0]?.score ?? 0),
        )
      : null;
  return {
    faces: found,
    faceArea,
    faceCentre,
    yaw,
    phone: best,
    ...feed,
    ms: performance.now() - started,
  };
};

const encode = async (frame: ImageBitmap, quality: number) => {
  const canvas = new OffscreenCanvas(frame.width, frame.height);
  canvas.getContext("2d")?.drawImage(frame, 0, 0);
  const blob = await canvas.convertToBlob({ type: "image/jpeg", quality });
  return new Uint8Array(await blob.arrayBuffer());
};

self.addEventListener("message", ({ data }: MessageEvent<VisionRequest>) => {
  if (data.type === "load") {
    load(data.phoneWatch).then(
      (phoneWatch) => reply({ type: "ready", phoneWatch }),
      (error: unknown) => reply({ type: "loadFailed", error: String(error) }),
    );
    return;
  }
  const { id, frame } = data;
  const work =
    data.type === "watch"
      ? Promise.resolve().then(() => ({
          type: "watched" as const,
          id,
          ...watch(frame, data.at, data.phone),
        }))
      : encode(frame, data.quality).then((jpeg) => ({ type: "encoded" as const, id, jpeg }));
  work
    .then((message) => reply(message, message.type === "encoded" ? [message.jpeg.buffer] : []))
    .catch((error: unknown) => reply({ type: "failed", id, error: String(error) }))
    .finally(() => frame.close());
});
