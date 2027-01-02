import { useRef, useState } from "react";

export function usePlayback() {
  const ref = useRef<HTMLAudioElement>(null);
  const [playing, setPlaying] = useState(false);
  const [timeMs, setTimeMs] = useState(0);

  const toggle = () => {
    if (playing) ref.current?.pause();
    else void ref.current?.play();
  };

  return {
    playing,
    timeMs,
    toggle,
    audioProps: {
      ref,
      onPlay: () => setPlaying(true),
      onPause: () => setPlaying(false),
      onTimeUpdate: () => setTimeMs((ref.current?.currentTime ?? 0) * 1000),
    },
  };
}
