import { drawFitted, HEIGHT, pickMime, playing, release, WIDTH } from "./compositor-media";
import { createSound } from "./sound";
import { startSegment, type Segment } from "./webm-segment";

const RECAPTURE_ATTEMPTS = 3;
const RECAPTURE_GAP_MS = 2000;
const ENCODER_RESTARTS = 3;

type CompositorOptions = {
  fps: number;
  bitsPerSecond: number;
  // The microphone that passed the identity step; null opens the default.
  microphoneId: string | null;
  // The interview has started, so what is recorded is kept.
  live: boolean;
  onMicrophone: (stream: MediaStream) => void;
  onSound: (working: boolean) => void;
  // Video is being written, kept or not.
  onAlive: () => void;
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
  microphoneId,
  live: startsLive,
  onMicrophone,
  onSound,
  onAlive,
  onChunk,
  onError,
}: CompositorOptions) => {
  const canvas = Object.assign(document.createElement("canvas"), { width: WIDTH, height: HEIGHT });
  const context = canvas.getContext("2d", { alpha: false });
  if (!context) throw new Error("no 2d context");
  context.imageSmoothingQuality = "high";
  const mimeType = pickMime();
  let source: MediaStream | null = await captureWindow();
  let window: HTMLVideoElement;
  try {
    window = await playing(source);
  } catch (error) {
    release(source);
    throw error;
  }

  const draw = () => {
    context.fillStyle = "#000";
    context.fillRect(0, 0, WIDTH, HEIGHT);
    drawFitted(context, window);
  };
  draw();
  const timer = setInterval(draw, 1000 / fps);
  const sound = createSound({
    microphoneId,
    onMicrophone,
    onWorking: onSound,
    onStopped: () => {
      if (!stopped) onError("sound stopped", true);
    },
  });
  const releaseAll = () => {
    clearInterval(timer);
    sound.close();
    release(source);
  };

  let stopped = false;
  const recorded = new MediaStream([
    ...canvas.captureStream(fps).getVideoTracks(),
    ...sound.tracks,
  ]);
  let live = startsLive;
  let currentBitrate = bitsPerSecond;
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
  const record = (): Segment =>
    startSegment(recorded, {
      mimeType,
      fps,
      videoBitsPerSecond: currentBitrate,
      onStarted: onAlive,
      onChunk: live ? onChunk : onAlive,
      onError,
      onFailed: onEncoderFailed,
    });
  const finish = (ending: Segment): Promise<void> => {
    ending.stop();
    flushes = flushes.then(ending.drain);
    return flushes;
  };

  let segment: Segment;
  try {
    segment = record();
  } catch (error) {
    releaseAll();
    throw error;
  }

  // The next segment starts before this one stops, so no frames fall between them.
  const nextSegment = () => {
    const previous = segment;
    segment = record();
    void finish(previous);
  };

  // A page reload can end the capture; it is asked for again a few times.
  const restore = async () => {
    for (let attempt = 0; attempt < RECAPTURE_ATTEMPTS; attempt++) {
      if (stopped) return;
      let stream: MediaStream | null = null;
      try {
        stream = await captureWindow();
        const video = await playing(stream);
        if (stopped) return release(stream);
        window.srcObject = null;
        window = video;
        source = stream;
        watchWindow(stream);
        return;
      } catch {
        release(stream);
        await sleep(RECAPTURE_GAP_MS);
      }
    }
    onError("interview capture lost", true);
  };

  function watchWindow(stream: MediaStream) {
    stream.getVideoTracks()[0]?.addEventListener("ended", () => {
      if (stopped) return;
      source = null;
      onError("interview capture ended");
      void restore();
    });
  }
  watchWindow(source);

  return {
    // The video starts with the interview; what came before is thrown away.
    goLive: () => {
      if (live || stopped) return;
      live = true;
      try {
        nextSegment();
      } catch {
        onError("recorder could not start", true);
      }
    },
    setMicrophone: sound.setMicrophone,
    setBitrate: (next: number) => {
      currentBitrate = next;
      if (!stopped) nextSegment();
    },
    stop: async (): Promise<void> => {
      stopped = true;
      try {
        await finish(segment);
      } finally {
        releaseAll();
      }
    },
  };
};
