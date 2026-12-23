import { Pause, Play, RotateCcw } from "lucide-react";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/button";
import { Voiceprint } from "@/components/voiceprint";
import { cn } from "@/lib/cn";
import { formatClock } from "@/lib/format-clock";
import type { VoiceRecorder } from "../hooks/use-voice-recorder";
import type { Recording } from "../stores/identity-takes.store";

type VoiceStageProps = { recorder: VoiceRecorder; disabled: boolean };

export function VoiceStage({ recorder, disabled }: VoiceStageProps) {
  const { t } = useTranslation();
  const { state, recording } = recorder;
  const live = state === "recording" || state === "processing";

  if (recording && !live) {
    return (
      <Take recording={recording}>
        <Button
          variant="outline"
          className="border-input"
          disabled={disabled}
          onClick={() => void recorder.start()}
        >
          <RotateCcw aria-hidden />
          {t("identity.reRecord")}
        </Button>
      </Take>
    );
  }

  return (
    <Panel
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
    </Panel>
  );
}

// One height through every state, so nothing on the stage jumps.
function Panel({ print, children }: { print: ReactNode; children: ReactNode }) {
  return (
    <div className="flex w-full max-w-md flex-col gap-4 md:not-cramped:gap-6">
      <div className="h-14 md:not-cramped:h-40 cramped:h-8">{print}</div>
      <div className="flex min-h-9 items-center gap-3 text-sm">{children}</div>
    </div>
  );
}

// The recorder's duration is used because a MediaRecorder webm file reports no length of its own.
function Take({ recording, children }: { recording: Recording; children: ReactNode }) {
  const { t } = useTranslation();
  const audioRef = useRef<HTMLAudioElement>(null);
  const [playing, setPlaying] = useState(false);
  const [playedMs, setPlayedMs] = useState(0);

  // Follows the audio clock while it plays, so the bars fill smoothly rather than in steps.
  useEffect(() => {
    if (!playing) return undefined;
    let frame = 0;
    const follow = () => {
      setPlayedMs((audioRef.current?.currentTime ?? 0) * 1000);
      frame = requestAnimationFrame(follow);
    };
    frame = requestAnimationFrame(follow);
    return () => cancelAnimationFrame(frame);
  }, [playing]);

  const toggle = () => {
    const audio = audioRef.current;
    if (!audio) return;
    if (audio.paused) void audio.play();
    else audio.pause();
  };

  const total = recording.durationMs;
  return (
    <Panel
      print={
        <Voiceprint
          samples={recording.waveform}
          mode="take"
          played={playedMs / total}
          className="h-full"
        />
      }
    >
      <audio
        ref={audioRef}
        src={recording.url}
        preload="auto"
        onPlay={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
        onEnded={() => {
          setPlaying(false);
          setPlayedMs(0);
        }}
      />
      <Button
        size="icon-lg"
        className="rounded-full"
        aria-label={playing ? t("identity.pause") : t("identity.listenBack")}
        onClick={toggle}
      >
        {playing ? (
          <Pause aria-hidden className="fill-current" />
        ) : (
          <Play aria-hidden className="translate-x-px fill-current" />
        )}
      </Button>
      <span className="me-auto font-figures font-medium">
        {formatClock(Math.min(playedMs, total), { round: Math.floor })} / {formatClock(total)}
      </span>
      {children}
    </Panel>
  );
}
