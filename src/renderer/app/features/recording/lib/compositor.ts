import {
  drawFitted,
  HEIGHT,
  openMicrophone,
  pickMime,
  playing,
  release,
  WIDTH,
} from "./compositor-media";
import { startSegment, type Segment } from "./webm-segment";

const RECAPTURE_ATTEMPTS = 3;
const RECAPTURE_GAP_MS = 2000;
const ENCODER_RESTARTS = 3;

type CompositorOptions = {
  fps: number;
  bitsPerSecond: number;
  // The microphone that passed the identity step; null opens the default.
  microphoneId: string | null;
  onMicrophone: (stream: MediaStream) => void;
  onChunk: (chunk: Uint8Array) => void;
  // `stopped`: nothing more is recorded until the page is loaded again.
  onError: (message: string, stopped?: boolean) => void;
};

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

// Main always answers with the interview window, which already shows the camera.
const captureWindow = () => navigator.mediaDevices.getDisplayMedia({ video: true, audio: false });

// The interview window on a canvas of fixed size, with the microphone, recorded as standalone
// WebM chunks. A bitrate change starts a new MediaRecorder, since one cannot be retuned while
// running.
export const startCompositor = async ({
  fps,
  bitsPerSecond,
  microphoneId: chosenMicrophoneId,
  onMicrophone,
  onChunk,
  onError,
}: CompositorOptions) => {
  let microphoneId = chosenMicrophoneId;
  const sources: (MediaStream | null)[] = [];
  const canvas = Object.assign(document.createElement("canvas"), { width: WIDTH, height: HEIGHT });
  let windowStream: MediaStream;
  let micStream: MediaStream | null;
  let window: HTMLVideoElement;
  let context: CanvasRenderingContext2D;
  const mimeType = pickMime();
  // A start that fails halfway must not leave the window or microphone captured.
  try {
    windowStream = await captureWindow();
    sources.push(windowStream);
    // No microphone still records the window; it is reported and picked up when it returns.
    micStream = await openMicrophone(microphoneId);
    sources.push(micStream);
    window = await playing(windowStream);
    const drawing = canvas.getContext("2d", { alpha: false });
    if (!drawing) throw new Error("no 2d context");
    context = drawing;
    context.imageSmoothingQuality = "high";
  } catch (error) {
    sources.forEach(release);
    throw error;
  }
  if (micStream) onMicrophone(micStream);
  else onError("microphone unavailable");

  const draw = () => {
    context.fillStyle = "#000";
    context.fillRect(0, 0, WIDTH, HEIGHT);
    drawFitted(context, window);
  };
  draw();
  const timer = setInterval(draw, 1000 / fps);

  const videoTracks = canvas.captureStream(fps).getVideoTracks();
  let recorded = new MediaStream([...videoTracks, ...(micStream?.getAudioTracks() ?? [])]);
  // Segments drain one after another so chunks reach main in recording order.
  let flushes = Promise.resolve();
  let encoderRestarts = 0;
  const onEncoderFailed = () => {
    if (stopped) return;
    if (encoderRestarts >= ENCODER_RESTARTS) return onError("encoder keeps failing", true);
    encoderRestarts += 1;
    try {
      nextSegment();
    } catch {
      onError("recorder could not restart", true);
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

  // A page reload ends the capture; it is asked for again a few times.
  const restore = async () => {
    for (let attempt = 0; attempt < RECAPTURE_ATTEMPTS; attempt++) {
      if (stopped) return;
      let stream: MediaStream | null = null;
      try {
        stream = await captureWindow();
        const video = await playing(stream);
        window.srcObject = null;
        window = video;
        sources.push(stream);
        watchWindow(stream);
        return;
      } catch {
        if (stream) drop(stream);
        await sleep(RECAPTURE_GAP_MS);
      }
    }
    onError("interview capture lost", true);
  };

  function watchWindow(stream: MediaStream) {
    stream.getVideoTracks()[0]?.addEventListener("ended", () => {
      if (stopped) return;
      drop(stream);
      onError("interview capture ended");
      void restore();
    });
  }
  watchWindow(windowStream);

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

  // Queued, so a burst of device events opens the microphone once.
  let reopening = Promise.resolve();
  function onDeviceChange() {
    reopening = reopening.then(reopenMicrophone).catch(() => onError("device reopen failed"));
  }
  navigator.mediaDevices.addEventListener("devicechange", onDeviceChange);

  return {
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
