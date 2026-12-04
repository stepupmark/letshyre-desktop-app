import { useCallback, useEffect, useRef, useState } from "react";
import { FRAMING_STEADY_MS, type Framing } from "@shared/vision/framing";
import { invoke } from "@/lib/ipc-client";
import { useFaceWatch } from "./use-face-watch";

// "unavailable": the camera or the on-device model could not start, which never blocks.
export type FramingStatus = "checking" | "unavailable" | "ready" | Framing;

// Watches the setup camera before the interview starts until the candidate has been well
// framed for a few seconds in a row.
export function useFramingCheck(enabled: boolean) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const [streaming, setStreaming] = useState(false);
  const [cameraFailed, setCameraFailed] = useState(false);
  const { sample, unavailable } = useFaceWatch(videoRef, enabled && streaming);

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
    const open = async () => {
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
      setStreaming(true);
    };
    open().catch(() => {
      if (!stopped) setCameraFailed(true);
    });
    return () => {
      stopped = true;
      streamRef.current?.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
      setStreaming(false);
    };
  }, [enabled, attach]);

  const status: FramingStatus =
    cameraFailed || unavailable
      ? "unavailable"
      : !sample
        ? "checking"
        : sample.okSince !== null && sample.at - sample.okSince >= FRAMING_STEADY_MS
          ? "ready"
          : sample.framing;

  return { videoRef: attach, status };
}
