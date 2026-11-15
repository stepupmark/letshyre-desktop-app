import { useCallback, useEffect, useRef } from "react";
import { invoke, subscribe } from "@/lib/ipc-client";

const SAMPLE_MS = 5000;
const FRAME_WIDTH = 640;
const JPEG_QUALITY = 0.8;

// Owns the interview's camera stream and sends main a frame every few seconds, or sooner
// when main asks for a second look. Returns a callback ref for the self-view.
export function useCameraSampler(active: boolean) {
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
    let soon: ReturnType<typeof setTimeout> | undefined;

    const sample = async () => {
      const video = videoRef.current;
      if (stopped || !video?.videoWidth) return;
      const height = Math.round((video.videoHeight / video.videoWidth) * FRAME_WIDTH);
      const canvas = new OffscreenCanvas(FRAME_WIDTH, height);
      canvas.getContext("2d")?.drawImage(video, 0, 0, FRAME_WIDTH, height);
      const blob = await canvas.convertToBlob({ type: "image/jpeg", quality: JPEG_QUALITY });
      const jpeg = new Uint8Array(await blob.arrayBuffer());
      await invoke("vision.frame", { jpeg }).catch(() => undefined);
    };

    const open = async () => {
      const stream = await navigator.mediaDevices.getUserMedia({ video: true });
      if (stopped) {
        stream.getTracks().forEach((track) => track.stop());
        return;
      }
      streamRef.current = stream;
      attach(videoRef.current);
    };
    void open().catch(() => undefined);

    const timer = setInterval(() => void sample(), SAMPLE_MS);
    const offRequest = subscribe("vision.frameRequested", ({ delayMs }) => {
      clearTimeout(soon);
      soon = setTimeout(() => void sample(), delayMs);
    });

    return () => {
      stopped = true;
      clearInterval(timer);
      clearTimeout(soon);
      offRequest();
      streamRef.current?.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    };
  }, [active, attach]);

  return attach;
}
