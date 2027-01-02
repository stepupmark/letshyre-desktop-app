import { CameraOff } from "lucide-react";
import type { ReactNode, Ref } from "react";
import { useTranslation } from "react-i18next";
import { Panel } from "@/components/panel";
import { cn } from "@/lib/cn";
import type { CapturedPhoto } from "../stores/identity-takes.store";

type CameraViewfinderProps = {
  videoRef: Ref<HTMLVideoElement>;
  hasFrame: boolean;
  failed: boolean;
  onPlaying: () => void;
  photo: CapturedPhoto | null;
  flash: boolean;
  countdown: number | null;
  header: ReactNode;
  controls: ReactNode;
};

export function CameraViewfinder({
  videoRef,
  hasFrame,
  failed,
  onPlaying,
  photo,
  flash,
  countdown,
  header,
  controls,
}: CameraViewfinderProps) {
  const { t } = useTranslation();
  return (
    <Panel className="flex h-[min(calc(100dvh-18rem),36rem)] min-h-80 flex-col short:h-[calc(100dvh-14.5rem)]">
      {header}
      {/* The picture is a mirror, so left stays left in every language. */}
      <div dir="ltr" className="relative min-h-0 flex-1 overflow-hidden bg-muted">
        {failed ? (
          <div className="grid size-full place-items-center text-muted-foreground">
            <CameraOff aria-hidden className="size-8" strokeWidth={1.5} />
          </div>
        ) : photo ? (
          <>
            <img
              src={photo.url}
              alt={t("identity.altCaptured")}
              className="size-full -scale-x-100 object-cover"
            />
            {flash && (
              <span
                key={photo.url}
                aria-hidden
                className="pointer-events-none absolute inset-0 animate-shutter bg-on-media"
              />
            )}
          </>
        ) : (
          <>
            <video
              ref={videoRef}
              muted
              playsInline
              onPlaying={onPlaying}
              className={cn(
                "size-full -scale-x-100 object-cover transition-opacity duration-(--duration-slow)",
                !hasFrame && "opacity-0",
              )}
            />
            {countdown !== null && (
              <span
                role="timer"
                className="absolute inset-x-0 bottom-3 mx-auto grid size-16 place-items-center rounded-full bg-scrim/70 font-figures text-display text-on-media"
              >
                {countdown}
              </span>
            )}
          </>
        )}
      </div>
      {controls}
    </Panel>
  );
}
