import {
  drawInto,
  HEIGHT,
  openCamera,
  openMicrophone,
  pickMime,
  playing,
  release,
  softwareMime,
  WIDTH,
} from "./compositor-media";
import { startSegment, type Segment } from "./webm-segment";

// The interview window and the camera get the space; in kiosk mode the screen capture is
// mostly the protected window shown black, so it is a strip.
const WINDOW_TILE = { left: 0, width: 960 };
const CAMERA_TILE = { left: 960, width: 480 };
const SCREEN_TILE = { left: 1440, width: 480 };
const RECAPTURE_ATTEMPTS = 3;
const RECAPTURE_GAP_MS = 2000;
const ENCODER_RESTARTS = 3;

type CompositorOptions = {
  fps: number;
  bitsPerSecond: number;
  // The microphone that passed the identity step; null opens the default.
  microphoneId: string | null;
  cameraId: string | null;
  // Asks main to hand out a lost capture again before the page asks for it.
  recapture: (source: "screen" | "interview") => Promise<void>;
  // Each microphone stream recorded, the first and any reopened after an unplug.
  onMicrophone: (stream: MediaStream) => void;
  onChunk: (chunk: Uint8Array) => void;
  onError: (message: string) => void;
};

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

// The screen and the interview window side by side on one canvas, with the microphone,
// recorded as standalone WebM chunks. A bitrate change starts a new MediaRecorder, since
// one cannot be retuned while running.
export const startCompositor = async ({
  fps,
  bitsPerSecond,
  microphoneId: chosenMicrophoneId,
  cameraId,
  recapture,
  onMicrophone,
  onChunk,
  onError,
}: CompositorOptions) => {
  let microphoneId = chosenMicrophoneId;
  const sources: (MediaStream | null)[] = [];
  const canvas = Object.assign(document.createElement("canvas"), { width: WIDTH, height: HEIGHT });
  let screenStream: MediaStream;
  let windowStream: MediaStream;
  let micStream: MediaStream | null;
  let cameraStream: MediaStream | null;
  let screen: HTMLVideoElement;
  let window: HTMLVideoElement;
  let camera: HTMLVideoElement | null;
  let context: CanvasRenderingContext2D;
  let mimeType: string;
  // A start that fails halfway must not leave the screen, camera or microphone captured.
  try {
    screenStream = await navigator.mediaDevices.getDisplayMedia({ video: true, audio: false });
    sources.push(screenStream);
    windowStream = await navigator.mediaDevices.getDisplayMedia({ video: true, audio: false });
    sources.push(windowStream);
    // No microphone still records the screen; it is reported and picked up when it returns.
    micStream = await openMicrophone(microphoneId);
    sources.push(micStream);
    // No camera still records the rest; main's watchdog reports a camera that is gone.
    cameraStream = await openCamera(cameraId);
    sources.push(cameraStream);
    [screen, window, camera] = await Promise.all([
      playing(screenStream),
      playing(windowStream),
      cameraStream ? playing(cameraStream) : null,
    ]);
    const drawing = canvas.getContext("2d", { alpha: false });
    if (!drawing) throw new Error("no 2d context");
    context = drawing;
    mimeType = await pickMime(fps, bitsPerSecond);
  } catch (error) {
    sources.forEach(release);
    throw error;
  }
  if (micStream) onMicrophone(micStream);
  else onError("microphone unavailable");

  const draw = () => {
    context.fillStyle = "#000";
    context.fillRect(0, 0, WIDTH, HEIGHT);
    drawInto(context, window, WINDOW_TILE);
    drawInto(context, camera, CAMERA_TILE);
    drawInto(context, screen, SCREEN_TILE);
  };
  draw();
  const timer = setInterval(draw, 1000 / fps);

  const videoTracks = canvas.captureStream(fps).getVideoTracks();
  let recorded = new MediaStream([...videoTracks, ...(micStream?.getAudioTracks() ?? [])]);
  // Segments drain one after another so chunks reach main in recording order.
  let flushes = Promise.resolve();
  let encoderRestarts = 0;
  // Tried once more as it was: the server may not be able to join pieces of two codecs. A
  // hardware encoder that fails again is given up for VP8.
  const onEncoderFailed = () => {
    if (stopped || encoderRestarts >= ENCODER_RESTARTS) return;
    encoderRestarts += 1;
    if (encoderRestarts > 1) mimeType = softwareMime();
    try {
      nextSegment();
    } catch {
      onError("recorder could not restart");
    }
  };
  const record = (videoBitsPerSecond: number): Segment =>
    startSegment(recorded, {
      mimeType,
      videoBitsPerSecond,
      onChunk,
      onError,
      onFailed: onEncoderFailed,
    });
  const finish = (ending: Segment): Promise<void> => {
    ending.stop();
    flushes = flushes.then(ending.drain);
    return flushes;
  };

  let stopped = false;
  let currentBitrate = bitsPerSecond;
  let segment: Segment;
  try {
    segment = record(currentBitrate);
  } catch (error) {
    clearInterval(timer);
    sources.forEach(release);
    throw error;
  }

  // The next segment starts before this one stops, so no frames fall between them.
  const nextSegment = () => {
    const previous = segment;
    segment = record(currentBitrate);
    void finish(previous);
  };

  const drop = (stream: MediaStream) => {
    release(stream);
    const index = sources.indexOf(stream);
    if (index !== -1) sources.splice(index, 1);
  };

  // A display change or a page reload ends a capture; it is asked for again a few times.
  const restore = async (source: "screen" | "interview") => {
    for (let attempt = 0; attempt < RECAPTURE_ATTEMPTS; attempt++) {
      if (stopped) return;
      let stream: MediaStream | null = null;
      try {
        await recapture(source);
        stream = await navigator.mediaDevices.getDisplayMedia({ video: true, audio: false });
        const video = await playing(stream);
        const previous = source === "screen" ? screen : window;
        previous.srcObject = null;
        if (source === "screen") screen = video;
        else window = video;
        sources.push(stream);
        watchTile(stream, source);
        return;
      } catch {
        if (stream) drop(stream);
        await sleep(RECAPTURE_GAP_MS);
      }
    }
    onError(`${source} capture lost`);
  };

  // One at a time: main hands out captures in request order, so parallel restores could swap tiles.
  let restores = Promise.resolve();
  function watchTile(stream: MediaStream, source: "screen" | "interview") {
    stream.getVideoTracks()[0]?.addEventListener("ended", () => {
      if (stopped) return;
      drop(stream);
      onError(`${source} capture ended`);
      restores = restores.then(() => restore(source));
    });
  }
  watchTile(screenStream, "screen");
  watchTile(windowStream, "interview");

  // A microphone that is missing or unplugged comes back when a device appears.
  const watchMicrophone = () => {
    const current = micStream;
    current?.getAudioTracks()[0]?.addEventListener("ended", () => {
      if (stopped) return;
      drop(current);
      onError("microphone ended");
      micStream = null;
    });
  };
  watchMicrophone();
  const reopenMicrophone = async () => {
    if (stopped || micStream) return;
    const reopened = await openMicrophone(microphoneId);
    if (!reopened) return;
    if (stopped) return release(reopened);
    micStream = reopened;
    sources.push(reopened);
    recorded = new MediaStream([...videoTracks, ...reopened.getAudioTracks()]);
    watchMicrophone();
    onMicrophone(reopened);
    onError("microphone restored");
    nextSegment();
  };

  // A camera that ends would leave its last frame in the recording.
  const watchCamera = (stream: MediaStream) => {
    stream.getVideoTracks()[0]?.addEventListener("ended", () => {
      if (stopped) return;
      drop(stream);
      camera = null;
      onError("camera ended");
      onDeviceChange();
    });
  };
  const reopenCamera = async () => {
    if (stopped || camera) return;
    const reopened = await openCamera(cameraId);
    if (!reopened) return;
    const video = await playing(reopened).catch(() => null);
    if (!video || stopped) return release(reopened);
    camera = video;
    sources.push(reopened);
    watchCamera(reopened);
    onError("camera restored");
  };

  // Queued, so a burst of device events opens each device once.
  let reopening = Promise.resolve();
  function onDeviceChange() {
    reopening = reopening
      .then(reopenMicrophone)
      .then(reopenCamera)
      .catch(() => onError("device reopen failed"));
  }
  if (cameraStream) watchCamera(cameraStream);
  navigator.mediaDevices.addEventListener("devicechange", onDeviceChange);

  return {
    mimeType,
    setMicrophone: (next: string) => {
      microphoneId = next;
      if (micStream) drop(micStream);
      micStream = null;
      onDeviceChange();
    },
    setBitrate: (next: number) => {
      currentBitrate = next;
      nextSegment();
    },
    stop: async (): Promise<void> => {
      stopped = true;
      navigator.mediaDevices.removeEventListener("devicechange", onDeviceChange);
      clearInterval(timer);
      try {
        await finish(segment);
      } finally {
        sources.forEach(release);
      }
    },
  };
};
