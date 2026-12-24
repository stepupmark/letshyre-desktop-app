import { LoaderCircle, Mic, Pause, Play, Square } from "lucide-react";
import { useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/cn";

type RecordButtonProps = {
  state: "ready" | "working" | "recording" | "recorded";
  // The finished take, played by the same button.
  url: string | null;
  disabled?: boolean;
  describedBy?: string | undefined;
  onStart: () => void;
  onStop: () => void;
};

// One round button for the whole take: record, stop, then listen back.
export function RecordButton({
  state,
  url,
  disabled = false,
  describedBy,
  onStart,
  onStop,
}: RecordButtonProps) {
  const { t } = useTranslation();
  const audio = useRef<HTMLAudioElement>(null);
  const [playing, setPlaying] = useState(false);
  const recorded = state === "recorded" && url !== null;

  const press = () => {
    if (state === "working") return;
    if (state === "recording") onStop();
    else if (!recorded) onStart();
    else if (playing) audio.current?.pause();
    else void audio.current?.play();
  };

  const [Icon, label] =
    state === "working"
      ? ([LoaderCircle, "identity.starting"] as const)
      : state === "recording"
        ? ([Square, "identity.stopRecording"] as const)
        : !recorded
          ? ([Mic, "identity.startRecording"] as const)
          : playing
            ? ([Pause, "identity.pause"] as const)
            : ([Play, "identity.listenBack"] as const);

  return (
    <span className="relative inline-flex shrink-0">
      {state === "recording" && (
        <span
          aria-hidden
          className="pointer-events-none absolute inset-0 animate-breath rounded-full bg-destructive/25 motion-reduce:hidden"
        />
      )}
      {recorded && (
        <audio
          ref={audio}
          src={url}
          preload="auto"
          onPlay={() => setPlaying(true)}
          onPause={() => setPlaying(false)}
        />
      )}
      <Button
        aria-label={t(label)}
        aria-describedby={describedBy}
        aria-disabled={state === "working" || disabled || undefined}
        className={cn(
          "relative size-13 press rounded-full aria-disabled:opacity-60",
          state === "recording" && "bg-destructive hover:bg-destructive-hover",
        )}
        onClick={() => !disabled && press()}
      >
        <Icon
          aria-hidden
          className={cn(
            "size-5.5",
            state === "working" && "animate-spin",
            state === "recording" && "size-4.5 fill-current",
            recorded && "fill-current",
            recorded && !playing && "translate-x-px",
          )}
        />
      </Button>
    </span>
  );
}
