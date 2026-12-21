import { useEffect, useRef, useState } from "react";
import { mediaErrorKey, type MediaErrorKey } from "../lib/media-errors";

const exact = (id: string | null) => (id ? { deviceId: { exact: id } } : true);

// A level speech reaches and room noise rarely does, so a muted mic never passes.
const HEARD = 0.15;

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
      if (cancelled) stopAll(stream);
      else if (videoRef.current) videoRef.current.srcObject = stream;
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

// The allowed microphone's live level, and whether it has heard speech yet.
export function useMicLevel(on: boolean, id: string | null) {
  const [level, setLevel] = useState(0);
  const [heard, setHeard] = useState(false);

  useEffect(() => {
    if (!on) return undefined;
    let stream: MediaStream | null = null;
    let context: AudioContext | null = null;
    let frame = 0;
    let cancelled = false;
    const open = async () => {
      stream = await navigator.mediaDevices.getUserMedia({ audio: exact(id) });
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
  }, [on, id]);

  return { level, heard };
}
