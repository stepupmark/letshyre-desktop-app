import { RotateCcw } from "lucide-react";
import { useTranslation } from "react-i18next";
import { RecordButton } from "@/components/record-button";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { formatClock } from "@/lib/format-clock";
import { MicrophoneFallback } from "./microphone-fallback";
import { SkipQuestion } from "./skip-question";
import { useAnswerRecorder, type Recording } from "../hooks/use-answer-recorder";

type VoiceRecorderProps = Omit<Parameters<typeof useAnswerRecorder>[0], "maxTakeMs"> & {
  recording: Recording | null;
  maxTakeMs?: number | undefined;
  errorId?: string | undefined;
  isLast: boolean;
  sent: boolean;
  onSkip: () => void;
};

const MAX_TAKE_MS = 3 * 60 * 1000;

export function VoiceRecorder({
  errorId,
  maxTakeMs = MAX_TAKE_MS,
  isLast,
  sent,
  onSkip,
  ...options
}: VoiceRecorderProps) {
  const { t } = useTranslation("questions");
  const { recording } = options;
  const { status, error, failedIds, hitLimit, cutOff, nearLimit, start, stop, clearError } =
    useAnswerRecorder({ ...options, maxTakeMs });

  const isRecording = status === "recording";
  const isWorking = status === "starting" || status === "processing";
  const isRecorded = status === "idle" && recording !== null;
  const title = isRecording
    ? t("voice.recording")
    : status === "starting"
      ? t("voice.starting")
      : status === "processing"
        ? t("voice.processing")
        : t(isRecorded ? "voice.recorded" : "voice.startRecording");
  const note = isRecording
    ? t(nearLimit ? "voice.nearLimit" : "voice.recordingStatus")
    : isRecorded
      ? sent
        ? t("voice.length", { time: formatClock(recording.durationMs, { round: Math.floor }) })
        : hitLimit
          ? t("voice.limitReached", { time: formatClock(maxTakeMs) })
          : cutOff
            ? t("voice.cutOff")
            : t(recording.quiet ? "voice.quietStatus" : "voice.recordedStatus")
      : t("voice.readyStatus", { time: formatClock(maxTakeMs) });

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-3 rounded-xl border px-6 py-5 transition-colors duration-(--duration-base) in-data-sent:bg-subtle short:py-4.5">
        <RecordButton
          state={
            isWorking ? "working" : isRecording ? "recording" : isRecorded ? "recorded" : "ready"
          }
          url={recording?.url ?? null}
          describedBy={errorId}
          onStart={() => void start()}
          onStop={stop}
        />
        <div role="status" className="min-w-0 flex-1 basis-48">
          <p className="font-medium">{title}</p>
          <p className="text-sm text-muted-foreground">{note}</p>
        </div>
        {isRecorded && (
          <Button
            variant="outline"
            className="h-10 px-4 in-data-sent:invisible"
            onClick={() => void start()}
          >
            <RotateCcw aria-hidden className="text-muted-foreground" />
            {t("voice.reRecord")}
          </Button>
        )}
      </div>
      {error && (
        <Alert variant="destructive">
          <AlertDescription>
            {t(error)} {recording && t("voice.previousKept")}
          </AlertDescription>
        </Alert>
      )}
      {error && (
        <MicrophoneFallback onChosen={clearError} failedIds={failedIds}>
          {!recording && <SkipQuestion isLast={isLast} paused={options.paused} onSkip={onSkip} />}
        </MicrophoneFallback>
      )}
    </div>
  );
}
