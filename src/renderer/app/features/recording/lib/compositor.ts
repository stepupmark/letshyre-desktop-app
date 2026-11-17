import { createWebmChunker } from "@shared/recording/webm-chunker";

const WIDTH = 1920;
const HEIGHT = 540;
const HALF = WIDTH / 2;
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

// Fits a video into its half of the canvas, letterboxed.
const drawInto = (context: CanvasRenderingContext2D, video: HTMLVideoElement, left: number) => {
  if (!video.videoWidth) return;
  const scale = Math.min(HALF / video.videoWidth, HEIGHT / video.videoHeight);
  const width = video.videoWidth * scale;
  const height = video.videoHeight * scale;
  context.drawImage(video, left + (HALF - width) / 2, (HEIGHT - height) / 2, width, height);
};

// The screen and the interview window side by side on one canvas, with the microphone,
// recorded as standalone WebM chunks. A bitrate change starts a new MediaRecorder, since
// one cannot be retuned while running.
export const startCompositor = async ({
  fps,
  bitsPerSecond,
  microphoneId,
  onChunk,
  onError,
}: CompositorOptions) => {
  const screenStream = await navigator.mediaDevices.getDisplayMedia({ video: true, audio: false });
  const windowStream = await navigator.mediaDevices.getDisplayMedia({ video: true, audio: false });
  // No microphone still records the screen.
  const micStream = await navigator.mediaDevices
    .getUserMedia({
      audio: {
        echoCancellation: false,
        noiseSuppression: false,
        ...(microphoneId ? { deviceId: { exact: microphoneId } } : {}),
      },
      video: false,
    })
    .catch(() => null);
  const sources = [screenStream, windowStream, micStream];

  const [screen, window] = await Promise.all([playing(screenStream), playing(windowStream)]);
  const canvas = document.createElement("canvas");
  canvas.width = WIDTH;
  canvas.height = HEIGHT;
  const context = canvas.getContext("2d", { alpha: false });
  if (!context) throw new Error("no 2d context");
  const draw = () => {
    context.fillStyle = "#000";
    context.fillRect(0, 0, WIDTH, HEIGHT);
    drawInto(context, screen, 0);
    drawInto(context, window, HALF);
  };
  draw();
  const timer = setInterval(draw, 1000 / fps);

  const recorded = new MediaStream([
    ...canvas.captureStream(fps).getVideoTracks(),
    ...(micStream?.getAudioTracks() ?? []),
  ]);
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

  let segment = startSegment(bitsPerSecond);

  return {
    mimeType,
    microphoneLabel: micStream?.getAudioTracks()[0]?.label ?? null,
    microphone: micStream,
    setBitrate: (next: number) => {
      // The next segment starts before this one stops, so no frames fall between them.
      const previous = segment;
      segment = startSegment(next);
      void previous.finish();
    },
    stop: async (): Promise<void> => {
      clearInterval(timer);
      await segment.finish();
      for (const stream of sources) stream?.getTracks().forEach((track) => track.stop());
    },
  };
};
