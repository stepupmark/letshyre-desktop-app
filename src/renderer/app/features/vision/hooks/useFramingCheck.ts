import { useCallback, useEffect, useRef, useState } from "react";
import { FRAMING_STEADY_MS, framingOf, type Framing } from "@shared/vision/framing";
import { invoke } from "@/lib/ipc-client";
import { createVisionClient } from "../lib/vision-client";

const SAMPLE_MS = 300;
const WIDTH = 320;

// "unavailable": the camera or the on-device model could not start, which never blocks.
export type FramingStatus = "checking" | "unavailable" | "ready" | Framing;

// Watches the setup camera before the interview starts until the candidate has been well
// framed for a few seconds in a row.
export function useFramingCheck(enabled: boolean) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const [status, setStatus] = useState<FramingStatus>("checking");

  const attach = useCallback((video: HTMLVideoElement | null) => {
    videoRef.current = video;
    if (video && streamRef.current) {
      video.srcObject = streamRef.current;
      void video.play().catch(() => undefined);
    }
  }, []);

  useEffect(() => {
    if (!enabled) return undefined;
    let stopped = false;
    let timer: ReturnType<typeof setTimeout> | null = null;
    const vision = createVisionClient();

    const run = async () => {
      const { cameraId } = await invoke("media.devices");
      const stream = await navigator.mediaDevices.getUserMedia({
        video: cameraId ? { deviceId: { exact: cameraId } } : true,
      });
      if (stopped) {
        stream.getTracks().forEach((track) => track.stop());
        return;
      }
      streamRef.current = stream;
      attach(videoRef.current);
      if ((await vision.load(false)) === null) throw new Error("model unavailable");

      let okSince: number | null = null;
      let at = 0;
      const sample = async () => {
        const video = videoRef.current;
        if (stopped) return;
        if (video?.videoWidth) {
          const frame = await createImageBitmap(video, {
            resizeWidth: WIDTH,
            resizeHeight: Math.round((WIDTH * video.videoHeight) / video.videoWidth),
          });
          const now = performance.now();
          at = Math.max(now, at + 1);
          const result = await vision.watch(frame, at, false);
          if (result && !stopped) {
            const framing = framingOf(result);
            okSince = framing === "ok" ? (okSince ?? now) : null;
            setStatus(okSince !== null && now - okSince >= FRAMING_STEADY_MS ? "ready" : framing);
          }
        }
        timer = setTimeout(() => void sample(), SAMPLE_MS);
      };
      await sample();
    };
    run().catch(() => {
      if (!stopped) setStatus("unavailable");
    });

    return () => {
      stopped = true;
      if (timer) clearTimeout(timer);
      vision.close();
      streamRef.current?.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    };
  }, [enabled, attach]);

  return { videoRef: attach, status };
}
