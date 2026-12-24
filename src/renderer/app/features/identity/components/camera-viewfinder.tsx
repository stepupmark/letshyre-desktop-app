import { CameraOff } from "lucide-react";
import type { Ref } from "react";
import { useTranslation } from "react-i18next";
import { cn } from "@/lib/cn";
import type { CapturedPhoto } from "../stores/identity-takes.store";

type CameraViewfinderProps = {
  videoRef: Ref<HTMLVideoElement>;
  hasFrame: boolean;
  failed: boolean;
  onPlaying: () => void;
  photo: CapturedPhoto | null;
  // A photo taken just now flashes in; one kept from earlier does not.
  flash: boolean;
  // Said on the picture, where the candidate is already looking.
  guidance: string | null;
  countdown: number | null;
};

export function CameraViewfinder({
  videoRef,
  hasFrame,
  failed,
  onPlaying,
  photo,
  flash,
  guidance,
  countdown,
}: CameraViewfinderProps) {
  const { t } = useTranslation();
  return (
    // The picture is a mirror, so left stays left in every language.
    <div
      dir="ltr"
      className="relative h-[min(calc(100dvh-17.5rem),29.25rem)] min-h-56 overflow-hidden rounded-xl bg-muted short:h-[calc(100dvh-14.5rem)]"
    >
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
      )}
      <p
        role="status"
        className="absolute inset-x-4 bottom-4 mx-auto flex w-fit items-center gap-2.5 rounded-lg bg-scrim/80 px-4 py-2.5 text-center text-sm font-medium text-on-media empty:hidden"
      >
        {countdown === null ? (
          guidance
        ) : (
          <>
            <span className="font-figures text-heading leading-none">{countdown}</span>
            {t("identity.lookAtCamera")}
          </>
        )}
      </p>
    </div>
  );
}
