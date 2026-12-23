import { useCallback, useEffect, useRef, useState } from "react";
import { hasSpeech } from "@shared/voice/speech";
import { mediaErrorKey, type MediaErrorKey } from "@/features/permissions";
import { listenForSpeech } from "@/features/voice";
import { useIdentityTakesStore, type Recording } from "../stores/identity-takes.store";

export const MIN_RECORDING_MS = 3000;
export const MAX_RECORDING_MS = 30_000;

const PREFERRED_TYPES = ["audio/webm;codecs=opus", "audio/webm", "audio/ogg;codecs=opus"];
// Also the waveform's sample rate: one bar per tick.
const TICK_MS = 100;

// "processing": stopped, and the speech check is still deciding.
type RecorderState = "idle" | "starting" | "recording" | "processing" | "recorded";
type RecorderError = MediaErrorKey | "identity.noAudioCaptured" | "identity.micLost";

export type VoiceRecorder = ReturnType<typeof useVoiceRecorder>;

// `kept` is a take main already accepted; the recorder opens on it, ready to play.
export function useVoiceRecorder(microphoneId: string | null, kept: Recording | null) {
  const [state, setState] = useState<RecorderState>(kept ? "recorded" : "idle");
  const [elapsedMs, setElapsedMs] = useState(kept?.durationMs ?? 0);
  const [recording, setRecording] = useState<Recording | null>(kept);
  const [error, setError] = useState<RecorderError | null>(null);
  const [level, setLevel] = useState(0);
  const [waveform, setWaveform] = useState<number[]>(kept?.waveform ?? []);
  const levelRef = useRef(0);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const timerRef = useRef<number | null>(null);
  // Bumped on release, so a mic that opens after the stage left is shut straight away.
  const generation = useRef(0);

  const stopTimer = useCallback(() => {
    if (timerRef.current !== null) window.clearInterval(timerRef.current);
    timerRef.current = null;
  }, []);

  const stop = useCallback(() => {
    stopTimer();
    if (recorderRef.current?.state === "recording") recorderRef.current.stop();
  }, [stopTimer]);

  const release = useCallback(() => {
    generation.current += 1;
    stop();
    recorderRef.current?.stream.getTracks().forEach((track) => track.stop());
  }, [stop]);

  useEffect(() => release, [release]);

  useEffect(
    () => () => {
      // The store owns a kept take's URL and lets it go once a newer one replaces it.
      if (recording && recording !== useIdentityTakesStore.getState().voice) {
        URL.revokeObjectURL(recording.url);
      }
    },
    [recording],
  );

  const start = useCallback(async () => {
    if (recorderRef.current?.state === "recording") return;
    const run = generation.current;
    const stale = () => run !== generation.current;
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
      if (stale()) return;
      setError(mediaErrorKey(failure));
      setState("idle");
      return;
    }
    if (stale()) {
      stream.getTracks().forEach((track) => track.stop());
      return;
    }
    let lost = false;

    const onLevel = (next: number) => {
      levelRef.current = next;
      setLevel(next);
    };
    const listener = await listenForSpeech(stream, onLevel).catch(() => null);
    if (stale()) {
      stream.getTracks().forEach((track) => track.stop());
      void listener?.finish();
      return;
    }
    const samples: number[] = [];
    let elapsed = 0;
    const mimeType = PREFERRED_TYPES.find((type) => MediaRecorder.isTypeSupported(type));
    let recorder: MediaRecorder;
    try {
      recorder = new MediaRecorder(stream, mimeType ? { mimeType } : undefined);
      recorder.start();
    } catch {
      stream.getTracks().forEach((track) => track.stop());
      void listener?.finish().catch(() => null);
      setError("identity.micLost");
      setState("idle");
      return;
    }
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
      const speech = (await listener?.finish().catch(() => null)) ?? null;
      if (stale()) return;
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
