import { RotateCcw } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/button";
import { VoicePanel, VoiceTake } from "@/components/voice-take";
import { Voiceprint } from "@/components/voiceprint";
import { cn } from "@/lib/cn";
import { formatClock } from "@/lib/format-clock";
import type { VoiceRecorder } from "../hooks/use-voice-recorder";

type VoiceStageProps = { recorder: VoiceRecorder; disabled: boolean };

export function VoiceStage({ recorder, disabled }: VoiceStageProps) {
  const { t } = useTranslation();
  const { state, recording } = recorder;
  const live = state === "recording" || state === "processing";

  if (recording && !live) {
    return (
      <VoiceTake take={recording}>
        <Button
          variant="outline"
          className="border-input"
          disabled={disabled}
          onClick={() => void recorder.start()}
        >
          <RotateCcw aria-hidden />
          {t("identity.reRecord")}
        </Button>
      </VoiceTake>
    );
  }

  return (
    <VoicePanel
      print={
        <Voiceprint samples={recorder.waveform} mode={live ? "live" : "idle"} className="h-full" />
      }
    >
      <span className="flex items-center gap-2 font-medium">
        <span
          aria-hidden
          className={cn(
            "size-2 rounded-full bg-brand/35 transition-colors",
            state === "recording" && "animate-pulse bg-destructive motion-reduce:animate-none",
            state === "processing" && "bg-brand",
          )}
        />
        {t(
          state === "recording"
            ? "identity.voiceState.recording"
            : state === "processing"
              ? "identity.voiceState.processing"
              : "identity.voiceState.ready",
        )}
      </span>
      <span role="timer" className="ms-auto font-figures font-medium">
        {formatClock(recorder.elapsedMs, { round: Math.floor })}
      </span>
    </VoicePanel>
  );
}
