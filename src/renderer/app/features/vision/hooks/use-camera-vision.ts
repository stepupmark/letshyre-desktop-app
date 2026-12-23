import { useCallback, useEffect, useRef } from "react";
import type { CameraState } from "@shared/vision/camera-incidents";
import { createFeedWatch } from "@shared/vision/feed-watch";
import { invoke, invokeQuietly, subscribe } from "@/lib/ipc-client";
import { createLocalWatch } from "../lib/local-watch";
import { createVisionClient } from "../lib/vision-client";

const CLOUD_MS = 5000;
// While the cloud checks are blocked, on-device samples go to main at most this often.
const LOCAL_SAMPLE_MS = 1000;
const WATCH_WIDTH = 320;
const JPEG_QUALITY = 0.8;
// Local triggers closer together than this would only repeat the same question.
const TRIGGER_GAP_MS = 1500;

// The checks were tuned on 640×480, which wide webcams crop from the sensor's centre, so a
// wide frame is cut the same way here while the candidate still sees all of it.
const CHECK_ASPECT = 4 / 3;
// Wide enough that a webcam answers in its native shape instead of cropping to 4:3.
const PREVIEW_WIDTH = 1280;

const grab = (video: HTMLVideoElement, width: number) => {
  const { videoWidth, videoHeight } = video;
  const cropWidth = Math.min(videoWidth, Math.round(videoHeight * CHECK_ASPECT));
  return createImageBitmap(video, (videoWidth - cropWidth) / 2, 0, cropWidth, videoHeight, {
    resizeWidth: width,
    resizeHeight: Math.round((width * videoHeight) / cropWidth),
    resizeQuality: "low",
  });
};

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
    let cloudWidth = 640;
    let fallback = false;
    const offFallback = subscribe("vision.fallback", ({ on }) => {
      fallback = on;
    });
    const sendFrame = async () => {
      const video = videoRef.current;
      if (!video || !ready() || sending) return;
      sending = true;
      try {
        const jpeg = await vision.encode(await grab(video, cloudWidth), JPEG_QUALITY);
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
      cloudWidth = settings.cloudWidth;
      const loaded = await vision.load(settings.phoneWatchMs !== null);
      if (loaded === null) {
        invokeQuietly("vision.degrade", { reason: "watchFailed" });
        return;
      }
      if (stopped) return;
      const watch = createLocalWatch();
      const feed = createFeedWatch();
      let lastPhone = -Infinity;
      let lastLocal = -Infinity;
      let at = 0;
      // Resolves to false once even the lowest tier is too slow: the cloud checks carry on alone.
      const watchOnce = async (video: HTMLVideoElement): Promise<boolean> => {
        const now = performance.now();
        const phone =
          loaded && settings.phoneWatchMs !== null && now - lastPhone >= settings.phoneWatchMs;
        if (phone) lastPhone = now;
        at = Math.max(now, at + 2);
        const result = await vision.watch(await grab(video, WATCH_WIDTH), at, phone);
        if (!result || stopped) return true;
        const state = feed(result, now);
        if (state) report(state === "ok" ? "live" : state);
        if (fallback && now - lastLocal >= LOCAL_SAMPLE_MS) {
          lastLocal = now;
          const sample = { faces: Math.min(result.faces, 20), phone: result.phone };
          invokeQuietly("vision.local", sample);
        }
        const { trigger, tooSlow } = watch.observe(result);
        if (trigger && now - lastTrigger >= TRIGGER_GAP_MS) {
          lastTrigger = now;
          void sendFrame();
        }
        if (!tooSlow) return true;
        const wasLowest = settings.tier === "C";
        settings = await invoke("vision.degrade", {
          reason: phone ? "phoneWatchSlow" : "faceWatchSlow",
        });
        return !wasLowest;
      };
      const step = async () => {
        const video = videoRef.current;
        if (stopped || settings.faceWatchMs === null) return;
        let watching = true;
        try {
          if (video && ready()) watching = await watchOnce(video);
        } catch {
          // A camera between two streams has no frame to give; the next step tries again.
        }
        if (watching && !stopped && settings.faceWatchMs !== null)
          later(settings.faceWatchMs, () => void step());
      };
      void step();
    };

    const report = (state: CameraState) => invokeQuietly("vision.cameraState", state);

    // The camera that passed the identity step, never a fallback: a missing one is reported
    // and main's frame watchdog counts it. A stream that ends is reopened once.
    let reopened = false;
    const open = async () => {
      const { cameraId } = await invoke("media.devices");
      let stream: MediaStream;
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          video: {
            ...(cameraId && { deviceId: { exact: cameraId } }),
            width: { ideal: PREVIEW_WIDTH },
          },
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
      invokeQuietly("media.opened", { kind: "camera", label });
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
      offFallback();
      vision.close();
      streamRef.current?.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    };
  }, [active, attach]);

  return attach;
}
