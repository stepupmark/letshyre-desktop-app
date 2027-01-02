import { Mic, Pause, Play, RotateCcw, Square } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Fill, Spinner } from "@/components/motion";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/cn";
import { formatClock } from "@/lib/format-clock";
import { MIN_RECORDING_MS, type VoiceRecorder } from "../hooks/use-voice-recorder";
import { usePlayback } from "../hooks/use-playback";
import { DeviceRecovery } from "./device-recovery";

type VoiceControlsProps = { recorder: VoiceRecorder; sending: boolean; onRecord: () => void };

export function VoiceControls({ recorder, sending, onRecord }: VoiceControlsProps) {
  const { t } = useTranslation();
  const { state, recording, error, canStop, heard } = recorder;
  const playback = usePlayback();
  const isRecording = state === "recording";
  const take = state === "recorded" ? recording : null;
  const working = state === "starting" || state === "processing";

  const [Icon, label, press] = isRecording
    ? ([Square, "identity.stopRecording", recorder.stop] as const)
    : !take
      ? ([Mic, error ? "perm.tryAgain" : "identity.startRecording", onRecord] as const)
      : playback.playing
        ? ([Pause, "identity.pause", playback.toggle] as const)
        : ([Play, "identity.playRecording", playback.toggle] as const);

  const hint = isRecording
    ? !canStop
      ? "identity.minRecording"
      : heard === false
        ? "identity.notHeard"
        : "identity.stopWhenDone"
    : "identity.voiceHint";

  return (
    <div className="flex flex-col items-center gap-5 short:gap-4">
      <div className="flex flex-wrap justify-center gap-3">
        {/* One button through every state, so keyboard focus stays on it. */}
        <Button
          focusableWhenDisabled
          disabled={working || sending || (isRecording && !canStop)}
          variant={take ? "outline" : "default"}
          className={cn(
            "h-12 min-w-48 press gap-2.5 px-6 text-base aria-disabled:pointer-events-none aria-disabled:opacity-60 [&_svg]:size-5",
            isRecording && "bg-destructive hover:bg-destructive-hover",
          )}
          onClick={press}
        >
          {working ? (
            <Spinner show />
          ) : (
            <Icon aria-hidden className={cn((isRecording || take) && "scale-85 fill-current")} />
          )}
          {t(label)}
        </Button>
        {(isRecording || take || state === "processing") && (
          <Button
            variant="outline"
            disabled={sending || state === "processing"}
            className="h-12 press gap-2.5 px-6 text-base"
            onClick={isRecording ? () => void recorder.restart() : onRecord}
          >
            <RotateCcw aria-hidden className="text-muted-foreground" />
            {t(take ? "identity.recordAgain" : "identity.startOver")}
          </Button>
        )}
      </div>
      <div className="flex min-h-6 flex-col items-center gap-3 text-center">
        {take ? (
          <div className="flex items-center gap-3">
            <audio src={take.url} preload="auto" {...playback.audioProps} />
            <Fill
              amount={playback.timeMs / take.durationMs}
              className="h-1.5 w-72 rounded-full bg-muted"
              fillClassName="rounded-full bg-brand"
            />
            <span className="font-figures text-xs text-muted-foreground">
              {formatClock(playback.timeMs, { round: Math.floor })}
              {" / "}
              {formatClock(take.durationMs, { round: Math.floor })}
            </span>
          </div>
        ) : error ? (
          <>
            <Alert variant="destructive" className="border-0 p-0 text-center">
              <AlertDescription>{t(error, { label: t("perm.micName") })}</AlertDescription>
            </Alert>
            <DeviceRecovery errorKey={error} />
          </>
        ) : (
          <p
            role="status"
            className={cn("text-muted-foreground", hint === "identity.notHeard" && "text-warning")}
          >
            {t(hint, { seconds: MIN_RECORDING_MS / 1000 })}
          </p>
        )}
      </div>
    </div>
  );
}
