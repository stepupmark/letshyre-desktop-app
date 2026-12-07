import { useQuery } from "@tanstack/react-query";
import { Mic, RotateCcw, Square } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { hasSpeech } from "@shared/voice/speech";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { LevelMeter, listenForSpeech } from "@/features/voice";
import { formatClock } from "@/lib/format-clock";
import { devicesQuery } from "../queries/interview.queries";

export type Recording = { audio: Uint8Array<ArrayBuffer>; mimeType: string; url: string };

type VoiceRecorderProps = {
  recording: Recording | null;
  onRecorded: (recording: Recording) => void;
  maxTakeMs?: number | undefined;
};

type RecorderError =
  "voice.errors.micUnavailable" | "voice.errors.noSound" | "voice.errors.micLost";

const MIME_TYPE = "audio/webm;codecs=opus";
// Long enough for any answer, and well under the upload limit.
const MAX_TAKE_MS = 3 * 60 * 1000;
const NEAR_LIMIT_MS = 15_000;

// Records one answer at a time. The stream is opened per recording and always closed again.
// A take with no speech in it is refused here, before it costs an upload, and the last good
// take stays until a new one replaces it.
export function VoiceRecorder({
  recording,
  onRecorded,
  maxTakeMs = MAX_TAKE_MS,
}: VoiceRecorderProps) {
  const { t } = useTranslation("questions");
  const devices = useQuery(devicesQuery());
  const recorderRef = useRef<MediaRecorder | null>(null);
  const takeRef = useRef<AbortController | null>(null);
  const [status, setStatus] = useState<"idle" | "starting" | "recording" | "processing">("idle");
  const [startedAt, setStartedAt] = useState(0);
  const [now, setNow] = useState(0);
  const [level, setLevel] = useState(0);
  const [error, setError] = useState<RecorderError | null>(null);
  const [hitLimit, setHitLimit] = useState(false);

  useEffect(() => () => takeRef.current?.abort(), []);

  useEffect(
    () => () => {
      if (recording) URL.revokeObjectURL(recording.url);
    },
    [recording],
  );

  useEffect(() => {
    if (status !== "recording") return undefined;
    const timer = setInterval(() => {
      const at = performance.now();
      setNow(at);
      if (at - startedAt < maxTakeMs) return;
      setHitLimit(true);
      recorderRef.current?.stop();
    }, 250);
    return () => clearInterval(timer);
  }, [status, startedAt, maxTakeMs]);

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

    const listener = await listenForSpeech(stream, (nextLevel) => {
      if (!signal.aborted) setLevel(nextLevel);
    }).catch(() => null);
    const finishSpeech = async () => (await listener?.finish().catch(() => null)) ?? null;
    if (signal.aborted) {
      void finishSpeech();
      return;
    }

    const chunks: Blob[] = [];
    let lost = false;
    try {
      const recorder = new MediaRecorder(stream, { mimeType: MIME_TYPE });
      recorder.ondataavailable = (event) => chunks.push(event.data);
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
        release();
        if (!signal.aborted) {
          setStatus("processing");
          setLevel(0);
        }
        try {
          const speech = await finishSpeech();
          if (signal.aborted) return;
          if (lost) {
            setError("voice.errors.micLost");
            return;
          }
          const blob = new Blob(chunks, { type: MIME_TYPE });
          if (blob.size === 0 || (speech && !hasSpeech(speech))) {
            setError("voice.errors.noSound");
            return;
          }
          const audio = new Uint8Array(await blob.arrayBuffer());
          if (!signal.aborted)
            onRecorded({ audio, mimeType: MIME_TYPE, url: URL.createObjectURL(blob) });
        } catch {
          if (!signal.aborted) setError("voice.errors.micLost");
        } finally {
          if (!signal.aborted) setStatus("idle");
        }
      };
      recorder.start();
      recorderRef.current = recorder;
    } catch {
      release();
      void finishSpeech();
      setError("voice.errors.micUnavailable");
      setStatus("idle");
      return;
    }
    const at = performance.now();
    setStartedAt(at);
    setNow(at);
    setStatus("recording");
  };

  const isRecording = status === "recording";
  const left = maxTakeMs - (now - startedAt);
  const statusText = isRecording
    ? left <= NEAR_LIMIT_MS
      ? t("voice.nearLimit", { seconds: Math.ceil(NEAR_LIMIT_MS / 1000) })
      : t("voice.recordingStatus")
    : status === "processing"
      ? t("voice.processing")
      : recording
        ? hitLimit
          ? t("voice.limitReached", { time: formatClock(maxTakeMs) })
          : t("voice.recordedStatus")
        : t("voice.readyStatus");

  return (
    <div className="flex flex-col gap-4 rounded-xl border bg-card p-5">
      <div className="flex min-h-11 flex-wrap items-center gap-4">
        {isRecording ? (
          <Button size="lg" variant="destructive" onClick={() => recorderRef.current?.stop()}>
            <Square aria-hidden />
            {t("voice.stopRecording")}
          </Button>
        ) : recording ? (
          <Button
            size="lg"
            variant="outline"
            disabled={status !== "idle"}
            onClick={() => void start()}
          >
            <RotateCcw aria-hidden />
            {t("voice.reRecord")}
          </Button>
        ) : (
          <Button size="lg" disabled={status !== "idle"} onClick={() => void start()}>
            <Mic aria-hidden />
            {status === "starting" ? t("voice.starting") : t("voice.startRecording")}
          </Button>
        )}
        {isRecording && (
          <>
            <span className="flex items-center gap-2 text-sm font-medium tabular-nums" role="timer">
              <span aria-hidden className="size-2 animate-pulse rounded-full bg-destructive" />
              {t("voice.timeLeft", { time: formatClock(left) })}
            </span>
            <LevelMeter level={level} />
          </>
        )}
      </div>
      <p className="text-sm text-muted-foreground" role="status">
        {statusText}
      </p>
      {recording && status === "idle" && (
        <audio
          controls
          aria-label={t("voice.playback")}
          controlsList="nodownload noplaybackrate"
          src={recording.url}
          className="w-full"
        />
      )}
      {error && (
        <Alert variant="destructive">
          <AlertDescription>
            {t(error)} {recording && t("voice.previousKept")}
          </AlertDescription>
        </Alert>
      )}
    </div>
  );
}
