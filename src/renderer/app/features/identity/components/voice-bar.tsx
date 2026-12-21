import { useTranslation } from "react-i18next";
import { Swap } from "@/components/motion";
import { cn } from "@/lib/cn";
import { formatClock } from "@/lib/format-clock";
import { MAX_RECORDING_MS, type VoiceRecorder } from "../hooks/use-voice-recorder";
import { VoicePlayback } from "./voice-playback";
import { VoiceWaveform } from "./voice-waveform";

// One take's state, waveform and clock. It keeps one height through every state, so the
// footer never moves.
export function VoiceBar({ recorder }: { recorder: VoiceRecorder }) {
  const { t } = useTranslation();
  const { state, recording } = recorder;
  const live = state === "recording" || state === "processing";
  const label =
    state === "recording"
      ? t("identity.voiceState.recording")
      : state === "processing"
        ? t("identity.voiceState.processing")
        : t("identity.voiceState.ready");

  return (
    <div className="flex min-h-18 items-center rounded-xl border bg-card px-5 py-3">
      <Swap id={recording && !live ? "take" : "capture"} className="flex min-w-0 flex-1">
        {recording && !live ? (
          <VoicePlayback recording={recording} />
        ) : (
          <div className="flex min-w-0 flex-1 items-center gap-4">
            <span className="flex w-28 shrink-0 items-center gap-2 text-sm font-medium">
              <span
                aria-hidden
                className={cn(
                  "size-2 rounded-full bg-input",
                  state === "recording" &&
                    "animate-pulse bg-destructive motion-reduce:animate-none",
                  state === "processing" && "bg-brand",
                )}
              />
              {label}
            </span>
            <VoiceWaveform samples={recorder.waveform} mode={live ? "live" : "idle"} />
            <span role="timer" className="shrink-0 text-sm font-medium tabular-nums">
              {formatClock(recorder.elapsedMs, { round: Math.floor })} /{" "}
              {formatClock(MAX_RECORDING_MS)}
            </span>
          </div>
        )}
      </Swap>
    </div>
  );
}
