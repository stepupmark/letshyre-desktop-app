import { useEffect, useRef, useState } from "react";
import { mediaErrorKey, type MediaErrorKey } from "../lib/media-errors";

const exact = (id: string | null) => (id ? { deviceId: { exact: id } } : true);

// A level speech reaches and room noise rarely does, so a muted mic never passes.
const HEARD = 0.15;

const stopAll = (stream: MediaStream) => stream.getTracks().forEach((track) => track.stop());

// Shows the camera and the mic level once allowed, so the candidate sees both work.
export function useDevicePreview(
  camera: { on: boolean; id: string | null },
  microphone: { on: boolean; id: string | null },
) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [level, setLevel] = useState(0);
  const [heard, setHeard] = useState(false);
  const [cameraError, setCameraError] = useState<MediaErrorKey | null>(null);
  const cameraFailed = cameraError !== null;

  useEffect(() => {
    if (!camera.on || cameraFailed) return undefined;
    let stream: MediaStream | null = null;
    let cancelled = false;
    const open = async () => {
      stream = await navigator.mediaDevices.getUserMedia({ video: exact(camera.id) });
      if (cancelled) stopAll(stream);
      else if (videoRef.current) videoRef.current.srcObject = stream;
    };
    open().catch((error: unknown) => {
      if (!cancelled) setCameraError(mediaErrorKey(error));
    });
    return () => {
      cancelled = true;
      if (stream) stopAll(stream);
    };
  }, [camera.on, camera.id, cameraFailed]);

  useEffect(() => {
    if (!microphone.on) return undefined;
    let stream: MediaStream | null = null;
    let context: AudioContext | null = null;
    let frame = 0;
    let cancelled = false;
    const open = async () => {
      stream = await navigator.mediaDevices.getUserMedia({ audio: exact(microphone.id) });
      if (cancelled) return stopAll(stream);
      context = new AudioContext();
      const analyser = context.createAnalyser();
      analyser.fftSize = 512;
      context.createMediaStreamSource(stream).connect(analyser);
      const samples = new Float32Array(analyser.fftSize);
      const tick = () => {
        analyser.getFloatTimeDomainData(samples);
        let sum = 0;
        for (const sample of samples) sum += sample * sample;
        const value = Math.min(1, Math.sqrt(sum / samples.length) * 4);
        setLevel(value);
        if (value > HEARD) setHeard(true);
        frame = requestAnimationFrame(tick);
      };
      tick();
    };
    open().catch(() => undefined);
    return () => {
      cancelled = true;
      cancelAnimationFrame(frame);
      void context?.close();
      if (stream) stopAll(stream);
      setLevel(0);
      setHeard(false);
    };
  }, [microphone.on, microphone.id]);

  return { videoRef, level, heard, cameraError, retryCamera: () => setCameraError(null) };
}
