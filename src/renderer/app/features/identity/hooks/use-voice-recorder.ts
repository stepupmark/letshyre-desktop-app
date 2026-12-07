import { useCallback, useEffect, useRef, useState } from "react";
import { hasSpeech } from "@shared/voice/speech";
import { mediaErrorKey, type MediaErrorKey } from "@/features/permissions";
import { listenForSpeech } from "@/features/voice";

export const MIN_RECORDING_MS = 3000;
export const MAX_RECORDING_MS = 30_000;

const PREFERRED_TYPES = ["audio/webm;codecs=opus", "audio/webm", "audio/ogg;codecs=opus"];
// Also the waveform's sample rate: one bar per tick.
const TICK_MS = 100;

// The waveform is the speech level sampled every tick, 0 to 1.
export type Recording = { blob: Blob; url: string; waveform: number[]; durationMs: number };

// "processing": stopped, and the speech check is still deciding.
type RecorderState = "idle" | "starting" | "recording" | "processing" | "recorded";
type RecorderError = MediaErrorKey | "identity.noAudioCaptured" | "identity.micLost";

export type VoiceRecorder = ReturnType<typeof useVoiceRecorder>;

export function useVoiceRecorder(microphoneId: string | null) {
  const [state, setState] = useState<RecorderState>("idle");
  const [elapsedMs, setElapsedMs] = useState(0);
  const [recording, setRecording] = useState<Recording | null>(null);
  const [error, setError] = useState<RecorderError | null>(null);
  const [level, setLevel] = useState(0);
  const [waveform, setWaveform] = useState<number[]>([]);
  const levelRef = useRef(0);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const timerRef = useRef<number | null>(null);

  const stopTimer = useCallback(() => {
    if (timerRef.current !== null) window.clearInterval(timerRef.current);
    timerRef.current = null;
  }, []);

  const stop = useCallback(() => {
    stopTimer();
    if (recorderRef.current?.state === "recording") recorderRef.current.stop();
  }, [stopTimer]);

  const release = useCallback(() => {
    stop();
    recorderRef.current?.stream.getTracks().forEach((track) => track.stop());
  }, [stop]);

  useEffect(() => release, [release]);

  useEffect(
    () => () => {
      if (recording) URL.revokeObjectURL(recording.url);
    },
    [recording],
  );

  const start = useCallback(async () => {
    if (recorderRef.current?.state === "recording") return;
    setState("starting");
    setError(null);
    setRecording(null);
    setWaveform([]);
    let stream: MediaStream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({
        audio: microphoneId ? { deviceId: { exact: microphoneId } } : true,
      });
    } catch (failure) {
      setError(mediaErrorKey(failure));
      setState("idle");
      return;
    }
    let lost = false;

    const onLevel = (next: number) => {
      levelRef.current = next;
      setLevel(next);
    };
    const listener = await listenForSpeech(stream, onLevel).catch(() => null);
    const samples: number[] = [];
    let elapsed = 0;
    const mimeType = PREFERRED_TYPES.find((type) => MediaRecorder.isTypeSupported(type));
    const recorder = new MediaRecorder(stream, mimeType ? { mimeType } : undefined);
    const chunks: Blob[] = [];
    recorder.ondataavailable = (event) => {
      if (event.data.size > 0) chunks.push(event.data);
    };
    stream.getAudioTracks()[0]?.addEventListener("ended", () => {
      lost = true;
      stop();
    });
    recorder.onstop = async () => {
      stream.getTracks().forEach((track) => track.stop());
      levelRef.current = 0;
      setLevel(0);
      setState("processing");
      const speech = (await listener?.finish()) ?? null;
      if (lost) {
        setError("identity.micLost");
        setState("idle");
        return;
      }
      // The recorder's real type, so the blob describes its own bytes.
      const blob = new Blob(chunks, { type: recorder.mimeType });
      // A silent sample would only fail enrolment on the server.
      if (blob.size === 0 || (speech && !hasSpeech(speech))) {
        setError("identity.noAudioCaptured");
        setState("idle");
        return;
      }
      setRecording({
        blob,
        url: URL.createObjectURL(blob),
        waveform: samples,
        durationMs: elapsed,
      });
      setState("recorded");
    };

    recorderRef.current = recorder;
    recorder.start();
    setState("recording");
    setElapsedMs(0);
    timerRef.current = window.setInterval(() => {
      elapsed = Math.min(elapsed + TICK_MS, MAX_RECORDING_MS);
      samples.push(levelRef.current);
      setWaveform([...samples]);
      setElapsedMs(elapsed);
      if (elapsed >= MAX_RECORDING_MS) stop();
    }, TICK_MS);
  }, [microphoneId, stop]);

  const reset = useCallback(() => {
    release();
    setRecording(null);
    setWaveform([]);
    setElapsedMs(0);
    setState("idle");
  }, [release]);

  return {
    state,
    elapsedMs,
    level,
    waveform,
    recording,
    error,
    start,
    stop,
    reset,
    canStop: elapsedMs >= MIN_RECORDING_MS,
  };
}
