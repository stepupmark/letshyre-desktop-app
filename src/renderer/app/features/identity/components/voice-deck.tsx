import { LoaderCircle, Mic, RotateCcw, Square } from "lucide-react";
import { m } from "motion/react";
import { useId } from "react";
import { useTranslation } from "react-i18next";
import { DoneMark, Swap } from "@/components/motion";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/cn";
import { formatClock } from "@/lib/format-clock";
import { duration } from "@/lib/motion";
import {
  MAX_RECORDING_MS,
  MIN_RECORDING_MS,
  type VoiceRecorder,
} from "../hooks/use-voice-recorder";
import { VoicePlayback } from "./voice-playback";
import { VoiceWaveform } from "./voice-waveform";

// The controls for one take. It keeps one height through every state, so nothing below moves.
export function VoiceDeck({ recorder, locked }: { recorder: VoiceRecorder; locked: boolean }) {
  const { t } = useTranslation();
  const captionId = useId();
  const { state, recording } = recorder;
  const live = state === "recording" || state === "processing";
  const busy = locked || state === "starting" || state === "processing";

  return (
    <div className="flex flex-col gap-2">
      <div className="flex min-h-18 items-center rounded-lg border px-4 py-3">
        <Swap id={recording && !live ? "take" : "capture"} className="flex min-w-0 flex-1">
          {recording && !live ? (
            <div className="flex min-w-0 flex-1 items-center gap-4">
              <VoicePlayback recording={recording} />
              <Button variant="outline" disabled={busy} onClick={() => void recorder.start()}>
                <RotateCcw aria-hidden />
                {t("identity.retake")}
              </Button>
            </div>
          ) : (
            <div className="flex min-w-0 flex-1 items-center gap-4">
              {state === "recording" ? (
                <Button
                  variant="outline"
                  className="relative overflow-hidden"
                  disabled={!recorder.canStop}
                  aria-describedby={captionId}
                  onClick={recorder.stop}
                >
                  {/* Fills over the first seconds, showing how long until Stop works. */}
                  <m.span
                    aria-hidden
                    className="absolute inset-0 origin-left bg-destructive/10 rtl:origin-right"
                    initial={{ scaleX: 0 }}
                    animate={{ scaleX: Math.min(1, recorder.elapsedMs / MIN_RECORDING_MS) }}
                    transition={{ duration: duration.fast, ease: "linear" }}
                  />
                  <Square aria-hidden className="fill-destructive text-destructive" />
                  {t("identity.stopRecording")}
                </Button>
              ) : (
                <Button disabled={busy} onClick={() => void recorder.start()}>
                  {state === "starting" || state === "processing" ? (
                    <LoaderCircle aria-hidden className="animate-spin" />
                  ) : (
                    <Mic aria-hidden />
                  )}
                  {state === "starting"
                    ? t("identity.starting")
                    : recorder.error
                      ? t("identity.recordAgain")
                      : t("identity.startRecording")}
                </Button>
              )}
              <VoiceWaveform samples={recorder.waveform} mode={live ? "live" : "idle"} />
              <span
                role="timer"
                className="flex shrink-0 items-center gap-2 text-sm font-medium tabular-nums"
              >
                <span
                  aria-hidden
                  className={cn(
                    "size-2 rounded-full bg-border",
                    state === "recording" &&
                      "animate-pulse bg-destructive motion-reduce:animate-none",
                  )}
                />
                {formatClock(recorder.elapsedMs, { round: Math.floor })} /{" "}
                {formatClock(MAX_RECORDING_MS)}
              </span>
            </div>
          )}
        </Swap>
      </div>

      <Swap id={captionKey(recorder)}>
        <p
          id={captionId}
          role={state === "processing" ? "status" : undefined}
          className="flex min-h-5 items-center gap-2 text-sm text-pretty text-muted-foreground"
        >
          {state === "processing" && <LoaderCircle aria-hidden className="size-4 animate-spin" />}
          {recording && !live && <DoneMark className="size-4" />}
          {t(captionKey(recorder), { seconds: MIN_RECORDING_MS / 1000 })}
        </p>
      </Swap>
    </div>
  );
}

const captionKey = ({ state, recording, canStop }: VoiceRecorder) => {
  if (state === "processing") return "identity.processing";
  if (state === "recording") return canStop ? "identity.stopWhenDone" : "identity.minRecording";
  return recording ? "identity.playbackHint" : "identity.voiceHint";
};
