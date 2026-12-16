import { useCallback, useEffect, useRef, useState } from "react";
import { mediaErrorKey, type MediaErrorKey } from "@/features/permissions";

const JPEG_QUALITY = 0.85;
// Wide enough for face matching and well under the upload limit, whatever the camera.
const MAX_WIDTH = 1280;

const show = (video: HTMLVideoElement, stream: MediaStream): void => {
  video.srcObject = stream;
  void video.play().catch(() => undefined);
};

// Owns one camera stream. Whatever starts it here also stops it here.
export function useCamera(cameraId: string | null) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  // Bumped by every stop, so a camera that opens after the stage left is shut straight away.
  const generation = useRef(0);
  const [isLive, setIsLive] = useState(false);
  const [error, setError] = useState<MediaErrorKey | "identity.cameraLost" | null>(null);

  // A callback ref, so a <video> that mounts after the stream started still gets it.
  const attachVideo = useCallback((video: HTMLVideoElement | null) => {
    videoRef.current = video;
    if (video && streamRef.current) show(video, streamRef.current);
  }, []);

  const stop = useCallback(() => {
    generation.current += 1;
    streamRef.current?.getTracks().forEach((track) => track.stop());
    streamRef.current = null;
    setIsLive(false);
  }, []);

  const start = useCallback(async () => {
    stop();
    const run = generation.current;
    setError(null);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: cameraId ? { deviceId: { exact: cameraId } } : true,
      });
      if (run !== generation.current) {
        stream.getTracks().forEach((track) => track.stop());
        return;
      }
      streamRef.current = stream;
      if (videoRef.current) show(videoRef.current, stream);
      // An unplugged camera leaves a frozen picture that must not be captured.
      stream.getVideoTracks()[0]?.addEventListener("ended", () => {
        if (streamRef.current !== stream) return;
        setIsLive(false);
        setError("identity.cameraLost");
      });
      setIsLive(true);
    } catch (failure) {
      if (run === generation.current) setError(mediaErrorKey(failure));
    }
  }, [cameraId, stop]);

  useEffect(() => stop, [stop]);

  // Not mirrored: it becomes the reference for the interview's frames, which are not either.
  // Only the preview is mirrored.
  const capture = useCallback(async (): Promise<Blob | null> => {
    const video = videoRef.current;
    if (!video?.videoWidth) return null;
    const scale = Math.min(1, MAX_WIDTH / video.videoWidth);
    const canvas = new OffscreenCanvas(
      Math.round(video.videoWidth * scale),
      Math.round(video.videoHeight * scale),
    );
    const context = canvas.getContext("2d");
    if (!context) return null;
    context.drawImage(video, 0, 0, canvas.width, canvas.height);
    const blob = await canvas.convertToBlob({ type: "image/jpeg", quality: JPEG_QUALITY });
    stop();
    return blob;
  }, [stop]);

  return { videoRef: attachVideo, video: videoRef, isLive, error, start, stop, capture };
}
