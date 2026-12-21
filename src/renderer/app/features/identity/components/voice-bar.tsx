import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { Swap } from "@/components/motion";
import { cn } from "@/lib/cn";
import { formatClock } from "@/lib/format-clock";
import type { VoiceRecorder } from "../hooks/use-voice-recorder";
import { VoicePlayback } from "./voice-playback";
import { VoiceWaveform } from "./voice-waveform";

// One take's state, waveform and clock. It keeps one height through every state, so the
// footer never moves.
export function VoiceBar({ recorder, action }: { recorder: VoiceRecorder; action?: ReactNode }) {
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
    <div className="flex min-h-19 items-center rounded-xl border bg-subtle px-4 py-4 sm:px-5">
      <Swap id={recording && !live ? "take" : "capture"} className="flex min-w-0 flex-1">
        {recording && !live ? (
          <VoicePlayback recording={recording} />
        ) : (
          <div className="flex min-w-0 flex-1 items-center gap-4">
            <span className="flex min-w-20.5 shrink-0 items-center gap-2 text-xs font-medium text-muted-foreground">
              <span
                aria-hidden
                className={cn(
                  "size-2 rounded-full bg-border transition-colors",
                  state === "recording" &&
                    "animate-pulse bg-destructive motion-reduce:animate-none",
                  state === "processing" && "bg-brand",
                )}
              />
              {label}
            </span>
            <VoiceWaveform samples={recorder.waveform} mode={live ? "live" : "idle"} />
            <span
              role="timer"
              className="min-w-23 shrink-0 text-end text-xs font-medium tabular-nums"
            >
              {formatClock(recorder.elapsedMs, { round: Math.floor })}
            </span>
          </div>
        )}
      </Swap>
      {action && <div className="ms-4 shrink-0 border-s ps-4">{action}</div>}
    </div>
  );
}
