import type { RefObject } from "react";
import { useTranslation } from "react-i18next";
import { LevelMeter } from "@/features/voice";
import { useMicLevel } from "../hooks/use-device-preview";

export function CameraProof({ videoRef }: { videoRef: RefObject<HTMLVideoElement | null> }) {
  return (
    <span className="relative block h-9.5 w-14 overflow-hidden rounded-[0.4375rem] border bg-interview-panel">
      <video
        ref={videoRef}
        autoPlay
        muted
        playsInline
        onPlaying={(event) => {
          event.currentTarget.dataset.playing = "";
        }}
        className="size-full -scale-x-100 object-cover opacity-0 transition-opacity duration-(--duration-slow) data-playing:opacity-100"
      />
      <span
        aria-hidden
        className="absolute end-1.5 top-1.5 size-1.5 animate-led rounded-full bg-on-media"
      />
    </span>
  );
}

// Its own component because the level redraws it every frame.
export function MicProof({ id }: { id: string | null }) {
  const { t } = useTranslation();
  const { level, heard } = useMicLevel(true, id);
  return (
    <span className="flex items-center gap-3">
      <span role="status" className="hidden text-sm md:inline">
        {heard ? (
          <span className="font-medium text-success">{t("perm.heard")}</span>
        ) : (
          <span className="text-muted-foreground">{t("perm.speakToTest")}</span>
        )}
      </span>
      <span className="flex h-9.5 w-14 items-center rounded-[0.4375rem] border bg-subtle px-2">
        <LevelMeter level={level} className="h-1.5 w-full" />
      </span>
    </span>
  );
}
