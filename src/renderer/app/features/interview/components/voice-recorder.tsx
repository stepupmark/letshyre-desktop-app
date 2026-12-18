import { useQuery } from "@tanstack/react-query";
import { Check, Mic, RotateCcw, Square } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { hasSpeech } from "@shared/voice/speech";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { LevelMeter, listenForSpeech } from "@/features/voice";
import { cn } from "@/lib/cn";
import { formatClock } from "@/lib/format-clock";
import { devicesQuery } from "../queries/interview.queries";

export type Recording = { audio: Uint8Array<ArrayBuffer>; mimeType: string; url: string };

type VoiceRecorderProps = {
  recording: Recording | null;
  onRecorded: (recording: Recording) => void;
  maxTakeMs?: number | undefined;
  errorId?: string | undefined;
};

type RecorderError =
  "voice.errors.micUnavailable" | "voice.errors.noSound" | "voice.errors.micLost";

const MIME_TYPE = "audio/webm;codecs=opus";
const MAX_TAKE_MS = 3 * 60 * 1000;
const NEAR_LIMIT_MS = 15_000;

export function VoiceRecorder({
  recording,
  onRecorded,
  maxTakeMs = MAX_TAKE_MS,
  errorId,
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
  const isWorking = status === "starting" || status === "processing";
  const action = isRecording
    ? "voice.stopRecording"
    : isWorking
      ? status === "starting"
        ? "voice.starting"
        : "voice.processing"
      : recording
        ? "voice.reRecord"
        : "voice.startRecording";
  const ActionIcon = isRecording ? Square : recording ? RotateCcw : Mic;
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
    <div className="flex flex-col items-center gap-5 rounded-xl border bg-muted/40 px-4 py-6 text-center sm:px-6 sm:py-8">
      <div className="flex min-h-16 flex-col items-center justify-center gap-3">
        {isRecording ? (
          <>
            <span
              className="flex items-center gap-2 text-section font-semibold tabular-nums"
              role="timer"
            >
              <span aria-hidden className="size-2.5 rounded-full bg-destructive" />
              {t("voice.timeLeft", { time: formatClock(left) })}
            </span>
            <LevelMeter level={level} />
          </>
        ) : (
          <span
            aria-hidden
            className={cn(
              "grid size-14 place-items-center rounded-full",
              recording ? "bg-success-muted text-success" : "bg-brand-muted text-brand-text",
            )}
          >
            {recording ? <Check className="size-6" /> : <Mic className="size-6" />}
          </span>
        )}
      </div>
      <p className="max-w-md text-sm text-pretty text-muted-foreground" role="status">
        {statusText}
      </p>
      <Button
        size="lg"
        className="min-h-11"
        variant={isRecording ? "destructive" : recording ? "outline" : "default"}
        aria-describedby={errorId}
        aria-disabled={isWorking}
        onClick={() => {
          if (isRecording) recorderRef.current?.stop();
          else if (!isWorking) void start();
        }}
      >
        <ActionIcon aria-hidden />
        {t(action)}
      </Button>
      {recording && status === "idle" && (
        <audio
          controls
          aria-label={t("voice.playback")}
          controlsList="nodownload noplaybackrate"
          src={recording.url}
          className="w-full max-w-md"
        />
      )}
      {error && (
        <Alert variant="destructive" className="text-start">
          <AlertDescription>
            {t(error)} {recording && t("voice.previousKept")}
          </AlertDescription>
        </Alert>
      )}
    </div>
  );
}
