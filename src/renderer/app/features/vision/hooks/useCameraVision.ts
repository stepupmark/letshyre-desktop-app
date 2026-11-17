import { useCallback, useEffect, useRef } from "react";
import type { CameraState } from "@shared/vision/camera-incidents";
import { invoke, subscribe } from "@/lib/ipc-client";
import { createLocalWatch } from "../lib/local-watch";
import { createVisionClient } from "../lib/vision-client";

const CLOUD_MS = 5000;
const CLOUD_WIDTH = 640;
const WATCH_WIDTH = 320;
const JPEG_QUALITY = 0.8;
// Local triggers closer together than this would only repeat the same question.
const TRIGGER_GAP_MS = 1500;

const grab = (video: HTMLVideoElement, width: number) =>
  createImageBitmap(video, {
    resizeWidth: width,
    resizeHeight: Math.round((width * video.videoHeight) / video.videoWidth),
    resizeQuality: "low",
  });

// Owns the interview's camera. Every five seconds, or sooner when main or an on-device watch
// asks, a frame goes to main for the cloud checks. The watches run at the device tier's pace
// and step it down when they cannot keep up. The page thread only grabs frames.
export function useCameraVision(active: boolean) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);

  const attach = useCallback((video: HTMLVideoElement | null) => {
    videoRef.current = video;
    if (video && streamRef.current) {
      video.srcObject = streamRef.current;
      void video.play().catch(() => undefined);
    }
  }, []);

  useEffect(() => {
    if (!active) return undefined;
    let stopped = false;
    const timers = new Set<ReturnType<typeof setTimeout>>();
    const later = (ms: number, run: () => void) => {
      const timer = setTimeout(() => {
        timers.delete(timer);
        run();
      }, ms);
      timers.add(timer);
      return timer;
    };
    const vision = createVisionClient();
    const ready = () => !stopped && Boolean(videoRef.current?.videoWidth);

    let sending = false;
    let lastTrigger = -Infinity;
    const sendFrame = async () => {
      const video = videoRef.current;
      if (!video || !ready() || sending) return;
      sending = true;
      try {
        const jpeg = await vision.encode(await grab(video, CLOUD_WIDTH), JPEG_QUALITY);
        if (jpeg && !stopped) await invoke("vision.frame", { jpeg: new Uint8Array(jpeg) });
      } catch {
        // The next tick tries again; a missed frame never counts against anyone.
      } finally {
        sending = false;
      }
    };
    const cloud = setInterval(() => void sendFrame(), CLOUD_MS);
    const offRequest = subscribe("vision.frameRequested", ({ delayMs }) =>
      later(delayMs, () => void sendFrame()),
    );

    const runWatches = async () => {
      let settings = await invoke("vision.config");
      const loaded = await vision.load(settings.phoneWatchMs !== null);
      if (loaded === null || stopped) return;
      const watch = createLocalWatch();
      let lastPhone = -Infinity;
      let at = 0;
      const step = async () => {
        const video = videoRef.current;
        if (stopped || settings.faceWatchMs === null) return;
        if (video && ready()) {
          const now = performance.now();
          const phone =
            loaded && settings.phoneWatchMs !== null && now - lastPhone >= settings.phoneWatchMs;
          if (phone) lastPhone = now;
          at = Math.max(now, at + 2);
          const result = await vision.watch(await grab(video, WATCH_WIDTH), at, phone);
          if (result && !stopped) {
            const { trigger, tooSlow } = watch.observe(result);
            if (trigger && now - lastTrigger >= TRIGGER_GAP_MS) {
              lastTrigger = now;
              void sendFrame();
            }
            if (tooSlow) {
              const wasLowest = settings.tier === "C";
              settings = await invoke("vision.degrade", {
                reason: phone ? "phoneWatchSlow" : "faceWatchSlow",
              });
              // Even the lowest tier is too slow: the cloud checks carry on alone.
              if (wasLowest) return;
            }
          }
        }
        if (settings.faceWatchMs !== null) later(settings.faceWatchMs, () => void step());
      };
      void step();
    };

    const report = (state: CameraState) =>
      void invoke("vision.cameraState", state).catch(() => undefined);

    // The camera that passed the identity step, never a fallback: a missing one is reported
    // and main's frame watchdog counts it. A stream that ends is reopened once.
    let reopened = false;
    const open = async () => {
      const { cameraId } = await invoke("media.devices");
      let stream: MediaStream;
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          video: cameraId ? { deviceId: { exact: cameraId } } : true,
        });
      } catch (error) {
        report(
          error instanceof DOMException && error.name === "NotAllowedError" ? "denied" : "ended",
        );
        return;
      }
      if (stopped) {
        stream.getTracks().forEach((track) => track.stop());
        return;
      }
      for (const track of stream.getVideoTracks()) {
        track.addEventListener("mute", () => report("muted"));
        track.addEventListener("unmute", () => report("live"));
        track.addEventListener("ended", () => {
          report("ended");
          if (stopped || reopened) return;
          reopened = true;
          void open().catch(() => undefined);
        });
      }
      streamRef.current?.getTracks().forEach((track) => track.stop());
      streamRef.current = stream;
      attach(videoRef.current);
      report("live");
      const label = stream.getVideoTracks()[0]?.label ?? "";
      void invoke("media.opened", { kind: "camera", label }).catch(() => undefined);
      if (!watching) {
        watching = true;
        await runWatches();
      }
    };
    let watching = false;
    void open().catch(() => undefined);

    return () => {
      stopped = true;
      clearInterval(cloud);
      for (const timer of timers) clearTimeout(timer);
      offRequest();
      vision.close();
      streamRef.current?.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    };
  }, [active, attach]);

  return attach;
}
