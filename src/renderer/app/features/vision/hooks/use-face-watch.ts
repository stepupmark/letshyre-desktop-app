import { useEffect, useState, type RefObject } from "react";
import { framingOf, type Framing } from "@shared/vision/framing";
import { createVisionClient } from "../lib/vision-client";

const SAMPLE_MS = 300;
const WIDTH = 320;

// The latest reading, plus what the run has seen so far: how long the framing has been
// good, and how far the head has turned each way. Yaw is positive when the nose points to the
// camera picture's right, which is the candidate's own left.
export type FaceSample = {
  framing: Framing;
  yaw: number | null;
  at: number;
  okSince: number | null;
  minYaw: number;
  maxYaw: number;
};

// Samples a playing <video> with the on-device face model. `unavailable` means the model
// could not load, which callers treat as "do not block".
export function useFaceWatch(videoRef: RefObject<HTMLVideoElement | null>, enabled: boolean) {
  const [sample, setSample] = useState<FaceSample | null>(null);
  const [unavailable, setUnavailable] = useState(false);

  useEffect(() => {
    if (!enabled) return undefined;
    let stopped = false;
    let timer: ReturnType<typeof setTimeout> | null = null;
    const vision = createVisionClient();
    const onUnavailable = () => {
      if (!stopped) setUnavailable(true);
    };

    const run = async () => {
      if ((await vision.load(false)) === null) throw new Error("model unavailable");
      let at = 0;
      let okSince: number | null = null;
      let minYaw = 0;
      let maxYaw = 0;
      const step = async () => {
        if (stopped) return;
        const video = videoRef.current;
        if (video?.videoWidth) {
          const frame = await createImageBitmap(video, {
            resizeWidth: WIDTH,
            resizeHeight: Math.round((WIDTH * video.videoHeight) / video.videoWidth),
          });
          const now = performance.now();
          at = Math.max(now, at + 1);
          const result = await vision.watch(frame, at, false);
          if (!result) throw new Error("Model did not return a frame");
          if (!stopped) {
            const framing = framingOf(result);
            okSince = framing === "ok" ? (okSince ?? now) : null;
            if (result.yaw !== null) {
              minYaw = Math.min(minYaw, result.yaw);
              maxYaw = Math.max(maxYaw, result.yaw);
            }
            setSample({ framing, yaw: result.yaw, at: now, okSince, minYaw, maxYaw });
          }
        }
        if (!stopped) timer = setTimeout(() => void step().catch(onUnavailable), SAMPLE_MS);
      };
      await step();
    };
    void run().catch(onUnavailable);

    return () => {
      stopped = true;
      if (timer) clearTimeout(timer);
      vision.close();
    };
  }, [enabled, videoRef]);

  return { sample, unavailable };
}
