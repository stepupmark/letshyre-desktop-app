import { Mic, RotateCcw, Square } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { VoicePanel, VoiceTake } from "@/components/voice-take";
import { Voiceprint } from "@/components/voiceprint";
import { formatClock } from "@/lib/format-clock";
import { LIVE_BARS, useAnswerRecorder, type Recording } from "../hooks/use-answer-recorder";

type VoiceRecorderProps = Omit<Parameters<typeof useAnswerRecorder>[0], "maxTakeMs"> & {
  recording: Recording | null;
  maxTakeMs?: number | undefined;
  errorId?: string | undefined;
};

const MAX_TAKE_MS = 3 * 60 * 1000;
const NEAR_LIMIT_MS = 15_000;

export function VoiceRecorder({
  errorId,
  maxTakeMs = MAX_TAKE_MS,
  ...options
}: VoiceRecorderProps) {
  const { t } = useTranslation("questions");
  const { recording } = options;
  const { status, error, hitLimit, live, start, stop } = useAnswerRecorder({
    ...options,
    maxTakeMs,
  });

  const isRecording = status === "recording";
  const isWorking = status === "starting" || status === "processing";
  const action = isRecording
    ? "voice.stopRecording"
    : status === "starting"
      ? "voice.starting"
      : status === "processing"
        ? "voice.processing"
        : "voice.startRecording";
  const statusText = isRecording
    ? maxTakeMs - live.elapsedMs <= NEAR_LIMIT_MS
      ? t("voice.nearLimit", { seconds: Math.ceil(NEAR_LIMIT_MS / 1000) })
      : t("voice.recordingStatus")
    : recording && !isWorking
      ? hitLimit
        ? t("voice.limitReached", { time: formatClock(maxTakeMs) })
        : t("voice.recordedStatus")
      : t("voice.readyStatus");

  return (
    <div className="flex flex-col gap-4 rounded-xl bg-surface-tint p-5 sm:p-7 cramped:p-4">
      {recording && status === "idle" ? (
        <VoiceTake take={recording} bars={LIVE_BARS} size="sheet">
          <Button variant="outline" className="border-input" onClick={() => void start()}>
            <RotateCcw aria-hidden />
            {t("voice.reRecord")}
          </Button>
        </VoiceTake>
      ) : (
        <VoicePanel
          size="sheet"
          print={
            <Voiceprint
              samples={live.samples}
              bars={LIVE_BARS}
              mode={isRecording ? "live" : "idle"}
              className="h-full"
            />
          }
        >
          <Button
            size="icon-lg"
            variant={isRecording ? "destructive" : "default"}
            className="size-14 shrink-0 rounded-full"
            aria-label={t(action)}
            aria-describedby={errorId}
            aria-disabled={isWorking}
            onClick={() => {
              if (isRecording) stop();
              else if (!isWorking) void start();
            }}
          >
            {isRecording ? (
              <Square aria-hidden className="size-5 fill-current" />
            ) : (
              <Mic aria-hidden className="size-6" />
            )}
          </Button>
          <span aria-hidden className="font-medium">
            {t(action)}
          </span>
          <span role="timer" className="ms-auto font-figures font-medium">
            {formatClock(live.elapsedMs, { round: Math.floor })}
            <span className="text-muted-foreground"> / {formatClock(maxTakeMs)}</span>
          </span>
        </VoicePanel>
      )}
      <p className="text-sm text-muted-foreground" role="status">
        {statusText}
      </p>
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
