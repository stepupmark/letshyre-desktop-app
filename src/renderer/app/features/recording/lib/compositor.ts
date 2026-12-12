import { createWebmChunker } from "@shared/recording/webm-chunker";

const WIDTH = 1920;
const HEIGHT = 540;
// The interview window and the camera get the space; in kiosk mode the screen capture is
// mostly the protected window shown black, so it is a strip.
const WINDOW_TILE = { left: 0, width: 960 };
const CAMERA_TILE = { left: 960, width: 480 };
const SCREEN_TILE = { left: 1440, width: 480 };
const RECAPTURE_ATTEMPTS = 3;
const RECAPTURE_GAP_MS = 2000;
const CHUNK_MS = 15_000;
const TIMESLICE_MS = 1000;
const AUDIO_BITS_PER_SECOND = 64_000;
// Chromium starts a Cluster at each keyframe, so every chunk cut starts on one and decodes
// on its own. Without it only the first chunk does.
const KEYFRAME_MS = 5000;
const H264 = "video/webm;codecs=h264,opus";
const FALLBACKS = ["video/webm;codecs=vp8,opus", "video/webm;codecs=vp8", "video/webm"];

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

// Hardware H.264 when the device says it is power-efficient, otherwise VP8.
const pickMime = async (fps: number, bitrate: number): Promise<string> => {
  if (MediaRecorder.isTypeSupported(H264)) {
    const info = await navigator.mediaCapabilities
      .encodingInfo({
        type: "record",
        video: {
          contentType: 'video/webm;codecs="avc1.42E01E"',
          width: WIDTH,
          height: HEIGHT,
          bitrate,
          framerate: fps,
        },
      })
      .catch(() => null);
    if (info?.powerEfficient) return H264;
  }
  return FALLBACKS.find((type) => MediaRecorder.isTypeSupported(type)) ?? "";
};

const playing = async (stream: MediaStream): Promise<HTMLVideoElement> => {
  const video = document.createElement("video");
  video.muted = true;
  video.srcObject = stream;
  await video.play();
  return video;
};

type Tile = { left: number; width: number };

// Fits a video into its tile of the canvas, letterboxed.
const drawInto = (
  context: CanvasRenderingContext2D,
  video: HTMLVideoElement | null,
  tile: Tile,
) => {
  if (!video?.videoWidth) return;
  const scale = Math.min(tile.width / video.videoWidth, HEIGHT / video.videoHeight);
  const width = video.videoWidth * scale;
  const height = video.videoHeight * scale;
  context.drawImage(
    video,
    tile.left + (tile.width - width) / 2,
    (HEIGHT - height) / 2,
    width,
    height,
  );
};

const release = (stream: MediaStream | null) =>
  stream?.getTracks().forEach((track) => track.stop());

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

const openMicrophone = (microphoneId: string | null) =>
  navigator.mediaDevices
    .getUserMedia({
      audio: {
        echoCancellation: false,
        noiseSuppression: false,
        ...(microphoneId ? { deviceId: { exact: microphoneId } } : {}),
      },
      video: false,
    })
    .catch(() => null);

// The screen and the interview window side by side on one canvas, with the microphone,
// recorded as standalone WebM chunks. A bitrate change starts a new MediaRecorder, since
// one cannot be retuned while running.
export const startCompositor = async ({
  fps,
  bitsPerSecond,
  microphoneId,
  cameraId,
  recapture,
  onMicrophone,
  onChunk,
  onError,
}: CompositorOptions) => {
  const sources: (MediaStream | null)[] = [];
  const canvas = Object.assign(document.createElement("canvas"), { width: WIDTH, height: HEIGHT });
  let screenStream: MediaStream;
  let windowStream: MediaStream;
  let micStream: MediaStream | null;
  let screen: HTMLVideoElement;
  let window: HTMLVideoElement;
  let camera: HTMLVideoElement | null;
  let context: CanvasRenderingContext2D;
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
    const cameraStream = await navigator.mediaDevices
      .getUserMedia({ video: cameraId ? { deviceId: { exact: cameraId } } : true, audio: false })
      .catch(() => null);
    sources.push(cameraStream);
    [screen, window, camera] = await Promise.all([
      playing(screenStream),
      playing(windowStream),
      cameraStream ? playing(cameraStream) : null,
    ]);
    const drawing = canvas.getContext("2d", { alpha: false });
    if (!drawing) throw new Error("no 2d context");
    context = drawing;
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
  const mimeType = await pickMime(fps, bitsPerSecond);
  // Segments flush one after another so chunks reach main in recording order.
  let flushes = Promise.resolve();

  const startSegment = (videoBitsPerSecond: number) => {
    const chunker = createWebmChunker({ targetMs: CHUNK_MS, onChunk });
    const recorder = new MediaRecorder(recorded, {
      ...(mimeType ? { mimeType } : {}),
      videoBitsPerSecond,
      audioBitsPerSecond: AUDIO_BITS_PER_SECOND,
      videoKeyFrameIntervalDuration: KEYFRAME_MS,
    });
    let pushes = Promise.resolve();
    recorder.addEventListener("dataavailable", ({ data }) => {
      if (data.size === 0) return;
      pushes = pushes
        .then(async () => chunker.push(new Uint8Array(await data.arrayBuffer())))
        .catch(() => onError("chunk push failed"));
    });
    recorder.addEventListener("error", () => onError("MediaRecorder error"));
    const stopped = new Promise<void>((resolve) =>
      recorder.addEventListener("stop", () => resolve(), { once: true }),
    );
    recorder.start(TIMESLICE_MS);

    return {
      finish: (): Promise<void> => {
        if (recorder.state !== "inactive") recorder.stop();
        flushes = flushes
          .then(() => stopped)
          .then(() => pushes)
          .then(() => chunker.flush());
        return flushes;
      },
    };
  };

  let currentBitrate = bitsPerSecond;
  let segment = startSegment(currentBitrate);
  let stopped = false;

  // The next segment starts before this one stops, so no frames fall between them.
  const nextSegment = () => {
    const previous = segment;
    segment = startSegment(currentBitrate);
    void previous.finish();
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
  // Queued, so a burst of device events opens the microphone once.
  let reopening = Promise.resolve();
  const onDeviceChange = () => {
    reopening = reopening.then(reopenMicrophone);
  };
  navigator.mediaDevices.addEventListener("devicechange", onDeviceChange);

  return {
    mimeType,
    setBitrate: (next: number) => {
      currentBitrate = next;
      nextSegment();
    },
    stop: async (): Promise<void> => {
      stopped = true;
      navigator.mediaDevices.removeEventListener("devicechange", onDeviceChange);
      clearInterval(timer);
      await segment.finish();
      sources.forEach(release);
    },
  };
};
