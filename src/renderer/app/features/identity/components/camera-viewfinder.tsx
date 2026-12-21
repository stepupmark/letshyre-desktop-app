import type { ReactNode, Ref } from "react";
import { useTranslation } from "react-i18next";
import { cn } from "@/lib/cn";
import type { CapturedPhoto } from "../stores/identity-takes.store";

type CameraViewfinderProps = {
  videoRef: Ref<HTMLVideoElement>;
  hasFrame: boolean;
  onPlaying: () => void;
  photo: CapturedPhoto | null;
  // A photo taken just now flashes in; one kept from earlier does not.
  flash: boolean;
  ready: boolean;
  // What to do next, said on the picture where the candidate is already looking.
  guidance: string | null;
  // Shown in place of the picture when the camera can't start.
  error: ReactNode;
  countdown: number | null;
  // The photo is being matched; a beam sweeps it until the answer comes.
  scanning: boolean;
};

export function CameraViewfinder({
  videoRef,
  hasFrame,
  onPlaying,
  photo,
  flash,
  ready,
  guidance,
  error,
  countdown,
  scanning,
}: CameraViewfinderProps) {
  const { t } = useTranslation();
  return (
    <div className="relative aspect-4/3 w-full overflow-hidden rounded-xl border bg-interview-panel">
      {error ? (
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 px-6 text-center text-sm text-on-media">
          {error}
        </div>
      ) : photo ? (
        <>
          <img
            src={photo.url}
            alt={t("identity.altCaptured")}
            className={cn("size-full -scale-x-100 object-cover", flash && "animate-settle")}
          />
          {flash && (
            <span
              key={photo.url}
              aria-hidden
              className="pointer-events-none absolute inset-0 animate-shutter bg-on-media"
            />
          )}
          {scanning && (
            <span
              aria-hidden
              className="pointer-events-none absolute inset-0 animate-scan bg-linear-to-b from-transparent via-on-media/30 to-transparent motion-reduce:hidden"
            />
          )}
        </>
      ) : (
        <>
          <video
            ref={videoRef}
            muted
            playsInline
            data-playing={hasFrame || undefined}
            onPlaying={onPlaying}
            className="size-full -scale-x-100 object-cover opacity-0 transition-opacity duration-(--duration-slow) data-playing:opacity-100"
          />
          <div aria-hidden className="pointer-events-none absolute inset-5">
            <span className="absolute start-0 top-0 size-4 rounded-ss-sm border-s-2 border-t-2 border-on-media/45" />
            <span className="absolute end-0 top-0 size-4 rounded-se-sm border-e-2 border-t-2 border-on-media/45" />
            <span className="absolute start-0 bottom-0 size-4 rounded-es-sm border-s-2 border-b-2 border-on-media/45" />
            <span className="absolute end-0 bottom-0 size-4 rounded-ee-sm border-e-2 border-b-2 border-on-media/45" />
          </div>
          {countdown !== null && (
            <p
              role="status"
              className="absolute start-1/2 top-3.5 flex -translate-x-1/2 items-center gap-2.5 rounded-full bg-scrim/85 px-3.5 py-1.5 text-[0.8125rem] font-medium whitespace-nowrap text-on-media tabular-nums rtl:translate-x-1/2"
            >
              <span aria-hidden className="size-2 rounded-full bg-success-muted" />
              {t("identity.lookAtCamera", { count: countdown })}
            </p>
          )}
          <div className="pointer-events-none absolute inset-x-3 bottom-3 flex justify-center">
            <p
              role="status"
              className="rounded-md bg-scrim/60 px-3 py-1.5 text-center text-sm font-medium text-on-media empty:hidden"
            >
              {hasFrame ? guidance : null}
            </p>
          </div>
        </>
      )}
      <span
        aria-hidden
        data-ready={ready || undefined}
        className="pointer-events-none absolute inset-0 rounded-xl opacity-0 ring-3 ring-success transition-opacity duration-(--duration-base) ring-inset data-ready:opacity-100"
      />
    </div>
  );
}
