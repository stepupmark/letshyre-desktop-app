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
  // How far the head has turned each way, 0 to 1. Null when it can't be measured.
  turned: { left: number; right: number } | null;
  ready: boolean;
  // Said under the picture, where the candidate is already looking.
  guidance: string | null;
  countdown: number | null;
  // The photo is being matched; a line sweeps it until the answer comes.
  scanning: boolean;
};

export function CameraViewfinder({
  videoRef,
  hasFrame,
  failed,
  onPlaying,
  photo,
  flash,
  turned,
  ready,
  guidance,
  countdown,
  scanning,
}: CameraViewfinderProps) {
  const { t } = useTranslation();
  return (
    <div className="flex w-full max-w-64 flex-col gap-3 md:not-cramped:max-w-lg cramped:max-w-full cramped:flex-row cramped:items-center">
      {/* The picture is a mirror, so left stays left in every language. */}
      <div
        dir="ltr"
        className={cn(
          "grid items-center cramped:w-24 cramped:shrink-0",
          turned && "grid-cols-[1rem_minmax(0,1fr)_1rem] gap-1.5",
        )}
      >
        {turned && <TurnArc amount={turned.left} />}
        <div
          className={cn(
            "relative aspect-4/3 w-full overflow-hidden rounded-xl border-2 border-card bg-card transition-colors duration-(--duration-base)",
            ready && "border-success",
          )}
        >
          {failed ? (
            <div className="grid size-full place-items-center text-muted-foreground">
              <CameraOff aria-hidden className="size-6" />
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
                  className="pointer-events-none absolute inset-0 animate-scan border-b-2 border-on-media motion-reduce:hidden"
                />
              )}
            </>
          ) : (
            <video
              ref={videoRef}
              muted
              playsInline
              data-playing={hasFrame || undefined}
              onPlaying={onPlaying}
              className="size-full -scale-x-100 object-cover transition-[clip-path] duration-(--duration-slow) ease-(--ease-out) [clip-path:inset(0_50%)] data-playing:[clip-path:inset(0)]"
            />
          )}
        </div>
        {turned && <TurnArc amount={turned.right} flip />}
      </div>
      <p
        role="status"
        className="flex min-h-6 items-center justify-center gap-3 text-center font-medium md:not-cramped:min-h-12 cramped:text-sm"
      >
        {countdown === null ? (
          guidance
        ) : (
          <>
            <span className="font-figures text-page text-brand-text">{countdown}</span>
            {t("identity.lookAtCamera")}
          </>
        )}
      </p>
    </div>
  );
}

function TurnArc({ amount, flip = false }: { amount: number; flip?: boolean }) {
  const reach = Math.min(1, Math.max(0, amount));
  return (
    <svg
      aria-hidden
      viewBox="0 0 16 120"
      strokeWidth={4}
      strokeLinecap="round"
      className={cn("w-full fill-none", flip && "-scale-x-100")}
    >
      <path d="M13 3Q-7 60 13 117" className="stroke-brand/20" />
      <path
        d="M13 3Q-7 60 13 117"
        pathLength={1}
        strokeDasharray="1 2"
        strokeDashoffset={1 - reach}
        className={cn(
          "transition-[stroke-dashoffset,stroke,opacity] duration-(--duration-base)",
          reach === 0 && "opacity-0",
          reach === 1 ? "stroke-success" : "stroke-brand",
        )}
      />
    </svg>
  );
}
