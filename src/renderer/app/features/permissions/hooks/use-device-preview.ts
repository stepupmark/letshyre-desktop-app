import { useEffect, useRef, useState } from "react";
import { mediaErrorKey, type MediaErrorKey } from "../lib/media-errors";

const exact = (id: string | null) => (id ? { deviceId: { exact: id } } : true);

const stopAll = (stream: MediaStream) => stream.getTracks().forEach((track) => track.stop());

// Shows the allowed camera, so the candidate sees it works. The stream stops on unmount, which
// frees the camera for the identity step.
export function useCameraPreview(on: boolean, id: string | null) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [error, setError] = useState<MediaErrorKey | null>(null);
  const failed = error !== null;

  useEffect(() => {
    if (!on || failed) return undefined;
    let stream: MediaStream | null = null;
    let cancelled = false;
    const open = async () => {
      stream = await navigator.mediaDevices.getUserMedia({ video: exact(id) });
      if (cancelled) {
        stopAll(stream);
        return;
      }
      // An unplugged camera ends its track and would otherwise leave a frozen picture.
      stream.getVideoTracks()[0]?.addEventListener("ended", () => {
        if (!cancelled) setError("perm.errorNoDevice");
      });
      if (videoRef.current) videoRef.current.srcObject = stream;
    };
    open().catch((caught: unknown) => {
      if (!cancelled) setError(mediaErrorKey(caught));
    });
    return () => {
      cancelled = true;
      if (stream) stopAll(stream);
    };
  }, [on, id, failed]);

  return { videoRef, error, retry: () => setError(null) };
}
