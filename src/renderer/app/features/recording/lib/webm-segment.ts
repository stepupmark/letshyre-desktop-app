import { countVideoFrames, createWebmChunker } from "@shared/recording/webm-chunker";

const CHUNK_MS = 15_000;
const TIMESLICE_MS = 1000;
const AUDIO_BITS_PER_SECOND = 64_000;
// Chromium starts a Cluster at each keyframe, so every chunk cut starts on one and decodes
// on its own. Without it only the first chunk does.
const KEYFRAME_MS = 5000;
// A shorter piece says little about whether the computer keeps up.
const MIN_JUDGED_MS = 10_000;

type SegmentOptions = {
  mimeType: string;
  fps: number;
  videoBitsPerSecond: number;
  // The first data has been written.
  onStarted: () => void;
  onChunk: (chunk: Uint8Array) => void;
  onError: (message: string) => void;
  // The recorder stopped by itself; this segment records nothing more.
  onFailed: () => void;
};

export const startSegment = (
  stream: MediaStream,
  { mimeType, fps, videoBitsPerSecond, onStarted, onChunk, onError, onFailed }: SegmentOptions,
) => {
  let since = performance.now();
  let started = false;
  const chunker = createWebmChunker({
    targetMs: CHUNK_MS,
    onChunk: (chunk) => {
      const now = performance.now();
      const expected = Math.round(((now - since) / 1000) * fps);
      const frames = countVideoFrames(chunk);
      if (now - since >= MIN_JUDGED_MS && frames < expected / 2)
        onError(`video is missing frames: ${frames} of ${expected}`);
      since = now;
      onChunk(chunk);
    },
  });
  const recorder = new MediaRecorder(stream, {
    ...(mimeType ? { mimeType } : {}),
    videoBitsPerSecond,
    audioBitsPerSecond: AUDIO_BITS_PER_SECOND,
    videoKeyFrameIntervalDuration: KEYFRAME_MS,
  });
  let pushes = Promise.resolve();
  recorder.addEventListener("dataavailable", ({ data }) => {
    if (data.size === 0) return;
    if (!started) onStarted();
    started = true;
    pushes = pushes
      .then(async () => chunker.push(new Uint8Array(await data.arrayBuffer())))
      .catch(() => onError("chunk push failed"));
  });
  recorder.addEventListener("error", () => {
    onError("MediaRecorder error");
    onFailed();
  });
  const stopped = new Promise<void>((resolve) =>
    recorder.addEventListener("stop", () => resolve(), { once: true }),
  );
  recorder.start(TIMESLICE_MS);

  return {
    stop: () => {
      if (recorder.state !== "inactive") recorder.stop();
    },
    drain: async () => {
      await stopped;
      await pushes;
      chunker.flush();
    },
  };
};

export type Segment = ReturnType<typeof startSegment>;
