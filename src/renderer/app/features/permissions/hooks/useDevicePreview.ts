import { useEffect, useRef, useState } from "react";

const exact = (id: string | null) => (id ? { deviceId: { exact: id } } : true);

const stopAll = (stream: MediaStream) => stream.getTracks().forEach((track) => track.stop());

// A live look at the camera and the mic's level once access is allowed, so the candidate
// sees the devices work before anything is recorded. Streams close when the page goes.
export function useDevicePreview(
  camera: { on: boolean; id: string | null },
  microphone: { on: boolean; id: string | null },
) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [level, setLevel] = useState(0);

  useEffect(() => {
    if (!camera.on) return undefined;
    let stream: MediaStream | null = null;
    let cancelled = false;
    const open = async () => {
      stream = await navigator.mediaDevices.getUserMedia({ video: exact(camera.id) });
      if (cancelled) stopAll(stream);
      else if (videoRef.current) videoRef.current.srcObject = stream;
    };
    open().catch(() => undefined);
    return () => {
      cancelled = true;
      if (stream) stopAll(stream);
    };
  }, [camera.on, camera.id]);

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
        setLevel(Math.min(1, Math.sqrt(sum / samples.length) * 4));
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
    };
  }, [microphone.on, microphone.id]);

  return { videoRef, level };
}
