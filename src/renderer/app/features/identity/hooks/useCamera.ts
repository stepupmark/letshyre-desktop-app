import { useCallback, useEffect, useRef, useState } from "react";

const JPEG_QUALITY = 0.85;

const show = (video: HTMLVideoElement, stream: MediaStream): void => {
  video.srcObject = stream;
  void video.play().catch(() => undefined);
};

// Owns one camera stream. Whatever starts it here also stops it here.
export function useCamera(cameraId: string | null) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const [isLive, setIsLive] = useState(false);
  const [error, setError] = useState<"identity.cameraAccessDenied" | null>(null);

  // A callback ref, so a <video> that mounts after the stream started still gets it.
  const attachVideo = useCallback((video: HTMLVideoElement | null) => {
    videoRef.current = video;
    if (video && streamRef.current) show(video, streamRef.current);
  }, []);

  const stop = useCallback(() => {
    streamRef.current?.getTracks().forEach((track) => track.stop());
    streamRef.current = null;
    setIsLive(false);
  }, []);

  const start = useCallback(async () => {
    stop();
    setError(null);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: cameraId ? { deviceId: { exact: cameraId } } : true,
      });
      streamRef.current = stream;
      if (videoRef.current) show(videoRef.current, stream);
      setIsLive(true);
    } catch {
      setError("identity.cameraAccessDenied");
    }
  }, [cameraId, stop]);

  useEffect(() => stop, [stop]);

  // Mirrored, to match the mirrored preview the candidate lined up against.
  const capture = useCallback(async (): Promise<Blob | null> => {
    const video = videoRef.current;
    if (!video?.videoWidth) return null;
    const canvas = new OffscreenCanvas(video.videoWidth, video.videoHeight);
    const context = canvas.getContext("2d");
    if (!context) return null;
    context.scale(-1, 1);
    context.drawImage(video, -canvas.width, 0, canvas.width, canvas.height);
    const blob = await canvas.convertToBlob({ type: "image/jpeg", quality: JPEG_QUALITY });
    stop();
    return blob;
  }, [stop]);

  return { videoRef: attachVideo, isLive, error, start, stop, capture };
}
