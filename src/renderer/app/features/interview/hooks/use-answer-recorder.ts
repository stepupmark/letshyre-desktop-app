import { useQuery } from "@tanstack/react-query";
import { useEffect, useRef, useState } from "react";
import { hasSpeech } from "@shared/voice/speech";
import type { VoiceTakeData } from "@/components/voice-take";
import { listenForSpeech } from "@/features/voice";
import { devicesQuery } from "../queries/interview.queries";

export type Recording = VoiceTakeData & { audio: Uint8Array<ArrayBuffer>; mimeType: string };

type RecorderError =
  "voice.errors.micUnavailable" | "voice.errors.noSound" | "voice.errors.micLost";

const MIME_TYPE = "audio/webm;codecs=opus";
// An interview that ends mid-take loses at most this much of it.
const PARTIAL_MS = 5000;
// Leaves time to hand the take to main before the interview runs out.
const DEADLINE_MARGIN_MS = 2000;
// One bar of the voiceprint per sample.
const SAMPLE_MS = 100;
export const LIVE_BARS = 96;
const SILENT = { samples: [], elapsedMs: 0 };

type RecorderOptions = {
  recording: Recording | null;
  onRecorded: (recording: Recording) => void;
  // The take so far while it is recorded, or null when it turned out empty.
  onPartial: (take: Pick<Recording, "audio" | "mimeType"> | null) => void;
  remainingMs: number;
  maxTakeMs: number;
};

export function useAnswerRecorder({
  recording,
  onRecorded,
  onPartial,
  remainingMs,
  maxTakeMs,
}: RecorderOptions) {
  const devices = useQuery(devicesQuery());
  const recorderRef = useRef<MediaRecorder | null>(null);
  const takeRef = useRef<AbortController | null>(null);
  const [status, setStatus] = useState<"idle" | "starting" | "recording" | "processing">("idle");
  const [live, setLive] = useState<{ samples: number[]; elapsedMs: number }>(SILENT);
  const levelRef = useRef(0);
  const [error, setError] = useState<RecorderError | null>(null);
  const [hitLimit, setHitLimit] = useState(false);

  useEffect(() => () => takeRef.current?.abort(), []);

  useEffect(() => {
    const timer = setTimeout(
      () => {
        if (recorderRef.current?.state === "recording") recorderRef.current.stop();
      },
      Math.max(0, remainingMs - DEADLINE_MARGIN_MS),
    );
    return () => clearTimeout(timer);
  }, [remainingMs]);

  useEffect(
    () => () => {
      if (recording) URL.revokeObjectURL(recording.url);
    },
    [recording],
  );

  const start = async () => {
    if (status !== "idle") return;
    const take = new AbortController();
    takeRef.current = take;
    const { signal } = take;
    setStatus("starting");
    setError(null);
    setHitLimit(false);
    const microphoneId = devices.data?.microphoneId;
    let stream: MediaStream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({
        audio: microphoneId ? { deviceId: { exact: microphoneId } } : true,
      });
    } catch {
      if (!signal.aborted) {
        setError("voice.errors.micUnavailable");
        setStatus("idle");
      }
      return;
    }
    const release = () => stream.getTracks().forEach((track) => track.stop());
    if (signal.aborted) {
      release();
      return;
    }
    signal.addEventListener("abort", release, { once: true });

    const listener = await listenForSpeech(stream, (level) => {
      levelRef.current = level;
    }).catch(() => null);
    const finishSpeech = async () => (await listener?.finish().catch(() => null)) ?? null;
    if (signal.aborted) {
      void finishSpeech();
      return;
    }

    const chunks: Blob[] = [];
    const samples: number[] = [];
    let sampler: ReturnType<typeof setInterval> | undefined;
    let startedAt = 0;
    let lost = false;
    try {
      const recorder = new MediaRecorder(stream, { mimeType: MIME_TYPE });
      const savePartial = async () => {
        const audio = new Uint8Array(await new Blob(chunks).arrayBuffer());
        if (recorder.state === "recording" && !signal.aborted)
          onPartial({ audio, mimeType: MIME_TYPE });
      };
      recorder.ondataavailable = (event) => {
        chunks.push(event.data);
        // A finished take is kept until this one replaces it.
        if (!recording) void savePartial();
      };
      const stop = () => {
        if (recorder.state === "recording") recorder.stop();
      };
      const onLost = () => {
        lost = true;
        stop();
      };
      signal.addEventListener("abort", stop, { once: true });
      recorder.addEventListener("error", onLost);
      for (const track of stream.getAudioTracks()) track.addEventListener("ended", onLost);
      recorder.onstop = async () => {
        clearInterval(sampler);
        const durationMs = performance.now() - startedAt;
        release();
        if (!signal.aborted) setStatus("processing");
        try {
          const speech = await finishSpeech();
          if (signal.aborted) return;
          if (lost) {
            setError("voice.errors.micLost");
            return;
          }
          const blob = new Blob(chunks, { type: MIME_TYPE });
          if (blob.size === 0 || (speech && !hasSpeech(speech))) {
            if (!recording) onPartial(null);
            setError("voice.errors.noSound");
            return;
          }
          const audio = new Uint8Array(await blob.arrayBuffer());
          if (!signal.aborted)
            onRecorded({
              audio,
              mimeType: MIME_TYPE,
              url: URL.createObjectURL(blob),
              waveform: samples,
              durationMs,
            });
        } catch {
          if (!signal.aborted) setError("voice.errors.micLost");
        } finally {
          if (!signal.aborted) setStatus("idle");
        }
      };
      recorder.start(PARTIAL_MS);
      recorderRef.current = recorder;
    } catch {
      release();
      void finishSpeech();
      setError("voice.errors.micUnavailable");
      setStatus("idle");
      return;
    }
    startedAt = performance.now();
    levelRef.current = 0;
    setLive(SILENT);
    setStatus("recording");
    sampler = setInterval(() => {
      const elapsedMs = performance.now() - startedAt;
      samples.push(levelRef.current);
      setLive({ samples: samples.slice(-LIVE_BARS), elapsedMs });
      if (elapsedMs < maxTakeMs) return;
      setHitLimit(true);
      recorderRef.current?.stop();
    }, SAMPLE_MS);
  };

  return {
    status,
    error,
    hitLimit,
    live,
    start,
    stop: () => recorderRef.current?.stop(),
  };
}
