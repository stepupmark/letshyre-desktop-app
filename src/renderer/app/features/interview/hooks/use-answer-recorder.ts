import { useQuery } from "@tanstack/react-query";
import { useEffect, useEffectEvent, useRef, useState } from "react";
import { hasSpeech } from "@shared/voice/speech";
import { listenForSpeech } from "@/features/voice";
import { devicesQuery } from "../queries/interview.queries";

export type Recording = {
  url: string;
  audio: Uint8Array<ArrayBuffer>;
  mimeType: string;
  durationMs: number;
  // Taken with hardly any speech heard in it, after a first try like it was turned down.
  quiet: boolean;
};

type Status = "idle" | "starting" | "recording" | "processing";

type RecorderError =
  "voice.errors.micUnavailable" | "voice.errors.noSound" | "voice.errors.micLost";

const MIME_TYPE = "audio/webm;codecs=opus";
// A page that crashes mid-take loses at most this much of it.
const PARTIAL_MS = 5000;
// Clear speech, and small enough to send while the computer shuts down.
const BITS_PER_SECOND = 32_000;
// Leaves time to hand the take to main before the interview runs out.
const DEADLINE_MARGIN_MS = 2000;
// A microphone that has not opened by now is stuck; Next waits while one opens.
const OPEN_LIMIT_MS = 10_000;
// The candidate is told this long before a take reaches its limit.
const NEAR_LIMIT_MS = 15_000;

type RecorderOptions = {
  recording: Recording | null;
  onRecorded: (recording: Recording) => void;
  // The take so far while it is recorded, or null when it turned out empty.
  onPartial: (take: Pick<Recording, "audio" | "mimeType"> | null) => void;
  // The question closed: its finished take, else the one it cut off, else null.
  onClosed: (take: Pick<Recording, "audio" | "mimeType"> | null) => void;
  onTaking: (taking: boolean) => void;
  remainingMs: number;
  maxTakeMs: number;
  // Offline: a take in progress stops and is kept.
  paused: boolean;
};

export function useAnswerRecorder({
  recording,
  onRecorded,
  onPartial,
  onClosed,
  onTaking,
  remainingMs,
  maxTakeMs,
  paused,
}: RecorderOptions) {
  const devices = useQuery(devicesQuery());
  const recorderRef = useRef<MediaRecorder | null>(null);
  const heardLittle = useRef(false);
  const cutShort = useRef(false);
  // From the start of a take until it is kept or turned down.
  const unfinished = useRef(false);
  const takeRef = useRef<AbortController | null>(null);
  const [status, showStatus] = useState<Status>("idle");
  const setStatus = (next: Status) => {
    showStatus(next);
    onTaking(next !== "idle");
  };
  const [nearLimit, setNearLimit] = useState(false);
  const [error, setError] = useState<RecorderError | null>(null);
  // The microphone of each failed try on this question, "" for the system default.
  const [failedIds, setFailedIds] = useState<readonly string[]>([]);
  const [hitLimit, setHitLimit] = useState(false);
  const [cutOff, setCutOff] = useState(false);

  const close = useEffectEvent(() => {
    const cutOffTake = unfinished.current;
    takeRef.current?.abort();
    if (!cutOffTake) onClosed(recording);
  });
  useEffect(() => () => close(), []);

  useEffect(() => {
    const timer = setTimeout(
      () => {
        if (recorderRef.current?.state === "recording") recorderRef.current.stop();
      },
      Math.max(0, remainingMs - DEADLINE_MARGIN_MS),
    );
    return () => clearTimeout(timer);
  }, [remainingMs]);

  useEffect(() => {
    if (!paused || status !== "recording" || recorderRef.current?.state !== "recording") return;
    cutShort.current = true;
    recorderRef.current.stop();
    setCutOff(true);
  }, [paused, status]);

  useEffect(
    () => () => {
      if (recording) URL.revokeObjectURL(recording.url);
    },
    [recording],
  );

  const fail = (reason: RecorderError) => {
    setError(reason);
    setFailedIds((ids) => [...ids, devices.data?.microphoneId ?? ""]);
  };

  const start = async () => {
    if (status !== "idle") return;
    const take = new AbortController();
    takeRef.current = take;
    const { signal } = take;
    setStatus("starting");
    setError(null);
    setHitLimit(false);
    setCutOff(false);
    cutShort.current = false;
    const microphoneId = devices.data?.microphoneId;
    const opening = setTimeout(() => {
      take.abort();
      fail("voice.errors.micUnavailable");
      setStatus("idle");
    }, OPEN_LIMIT_MS);
    signal.addEventListener("abort", () => clearTimeout(opening), { once: true });
    let stream: MediaStream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({
        audio: microphoneId ? { deviceId: { exact: microphoneId } } : true,
      });
    } catch {
      clearTimeout(opening);
      if (!signal.aborted) {
        fail("voice.errors.micUnavailable");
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

    const listener = await listenForSpeech(stream).catch(() => null);
    const finishSpeech = async () => (await listener?.finish().catch(() => null)) ?? null;
    if (signal.aborted) {
      void finishSpeech();
      return;
    }
    clearTimeout(opening);

    const chunks: Blob[] = [];
    let warn: ReturnType<typeof setTimeout> | undefined;
    let limit: ReturnType<typeof setTimeout> | undefined;
    let lost = false;
    try {
      const recorder = new MediaRecorder(stream, {
        mimeType: MIME_TYPE,
        audioBitsPerSecond: BITS_PER_SECOND,
      });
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
      // A finished take outranks the start of the one that would have replaced it.
      const readCutOff = async () => {
        const audio = new Uint8Array(await new Blob(chunks).arrayBuffer());
        onClosed(recording ?? (audio.byteLength > 0 ? { audio, mimeType: MIME_TYPE } : null));
      };
      const handOver = () => void readCutOff();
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
        const durationMs = performance.now() - startedAt;
        clearTimeout(warn);
        clearTimeout(limit);
        release();
        if (signal.aborted) {
          void finishSpeech();
          handOver();
          return;
        }
        signal.addEventListener("abort", handOver, { once: true });
        setStatus("processing");
        try {
          const speech = await finishSpeech();
          if (signal.aborted) return;
          if (lost) {
            fail("voice.errors.micLost");
            return;
          }
          const blob = new Blob(chunks, { type: MIME_TYPE });
          const quiet = speech !== null && !hasSpeech(speech);
          if (blob.size === 0 || (quiet && !heardLittle.current && !cutShort.current)) {
            heardLittle.current = quiet;
            if (!recording) onPartial(null);
            fail("voice.errors.noSound");
            return;
          }
          const audio = new Uint8Array(await blob.arrayBuffer());
          if (!signal.aborted)
            onRecorded({
              audio,
              mimeType: MIME_TYPE,
              durationMs,
              url: URL.createObjectURL(blob),
              quiet,
            });
        } catch {
          if (!signal.aborted) fail("voice.errors.micLost");
        } finally {
          unfinished.current = false;
          signal.removeEventListener("abort", handOver);
          if (!signal.aborted) setStatus("idle");
        }
      };
      const startedAt = performance.now();
      recorder.start(PARTIAL_MS);
      recorderRef.current = recorder;
      unfinished.current = true;
    } catch {
      release();
      void finishSpeech();
      fail("voice.errors.micUnavailable");
      setStatus("idle");
      return;
    }
    setNearLimit(false);
    setStatus("recording");
    warn = setTimeout(() => setNearLimit(true), maxTakeMs - NEAR_LIMIT_MS);
    limit = setTimeout(() => {
      setHitLimit(true);
      recorderRef.current?.stop();
    }, maxTakeMs);
  };

  return {
    status,
    error,
    failedIds,
    hitLimit,
    cutOff,
    nearLimit,
    start,
    clearError: () => setError(null),
    stop: () => recorderRef.current?.stop(),
  };
}
