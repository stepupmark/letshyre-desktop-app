import { ChevronLeft, ChevronRight } from "lucide-react";
import { AnimatePresence, m } from "motion/react";
import type { ReactNode, Ref } from "react";
import { useTranslation } from "react-i18next";
import { CheckDraw } from "@/components/motion";
import { cn } from "@/lib/cn";
import { duration, easeOut, spring } from "@/lib/motion";
import type { CapturedPhoto } from "../stores/identity-takes.store";

type Reach = { left: number; right: number };

type CameraViewfinderProps = {
  videoRef: Ref<HTMLVideoElement>;
  hasFrame: boolean;
  onPlaying: () => void;
  photo: CapturedPhoto | null;
  // A photo taken just now flashes in; one kept from earlier does not.
  flash: boolean;
  ready: boolean;
  // Null while the turn check is not running.
  turn: Reach | null;
  // What to do next, said on the picture where the candidate is already looking.
  guidance: string | null;
  // Shown in place of the picture when the camera can't start.
  error: ReactNode;
};

// Brackets that close in on the picture once it is good to take.
function FrameCorners({ ready }: { ready: boolean }) {
  return (
    <m.div
      aria-hidden
      className={cn(
        "pointer-events-none absolute inset-4 transition-colors duration-(--duration-slow)",
        ready ? "text-success" : "text-on-media/70",
      )}
      animate={{ scale: ready ? 0.97 : 1 }}
      transition={spring}
    >
      <span className="absolute start-0 top-0 size-7 rounded-ss-lg border-s-[3px] border-t-[3px] border-current" />
      <span className="absolute end-0 top-0 size-7 rounded-se-lg border-e-[3px] border-t-[3px] border-current" />
      <span className="absolute start-0 bottom-0 size-7 rounded-es-lg border-s-[3px] border-b-[3px] border-current" />
      <span className="absolute end-0 bottom-0 size-7 rounded-ee-lg border-e-[3px] border-b-[3px] border-current" />
    </m.div>
  );
}

// Sits on the edge the candidate should turn towards and fills as the head turns. The picture
// is mirrored, so the sides follow the face, not the reading order.
function TurnCue({
  edge,
  reach,
  active,
}: {
  edge: "start" | "end";
  reach: number;
  active: boolean;
}) {
  const done = reach >= 1;
  const Chevron = edge === "start" ? ChevronLeft : ChevronRight;
  return (
    <div
      className={cn(
        "absolute top-1/2 flex -translate-y-1/2 flex-col items-center gap-2 rounded-full bg-scrim/60 px-1.5 py-2 transition-opacity duration-(--duration-base)",
        edge === "start" ? "start-3" : "end-3",
        active || done ? "opacity-100" : "opacity-40",
      )}
    >
      <span
        className={cn(
          "grid size-6 place-items-center rounded-full text-on-media transition-colors duration-(--duration-base)",
          done && "bg-success",
        )}
      >
        {done ? <CheckDraw className="size-4" /> : <Chevron className="size-5" />}
      </span>
      <span className="relative h-20 w-1.5 overflow-hidden rounded-full bg-on-media/25">
        <m.span
          className={cn(
            "absolute inset-0 origin-bottom rounded-full transition-colors",
            done ? "bg-success" : "bg-on-media",
          )}
          initial={false}
          animate={{ scaleY: Math.min(Math.max(reach, 0), 1) }}
          transition={spring}
        />
      </span>
    </div>
  );
}

export function CameraViewfinder({
  videoRef,
  hasFrame,
  onPlaying,
  photo,
  flash,
  ready,
  turn,
  guidance,
  error,
}: CameraViewfinderProps) {
  const { t } = useTranslation();
  return (
    <div className="relative aspect-4/3 w-full overflow-hidden rounded-lg bg-interview-panel">
      {error ? (
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 px-6 text-center text-sm text-on-media">
          {error}
        </div>
      ) : photo ? (
        <>
          <img
            src={photo.url}
            alt={t("identity.altCaptured")}
            className="size-full -scale-x-100 object-cover"
          />
          {flash && (
            <m.span
              key={photo.url}
              aria-hidden
              className="pointer-events-none absolute inset-0 bg-on-media"
              initial={{ opacity: 0.85 }}
              animate={{ opacity: 0 }}
              transition={{ duration: duration.page, ease: easeOut }}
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
          {hasFrame && <FrameCorners ready={ready} />}
          <AnimatePresence>
            {hasFrame && turn && (
              <m.div
                dir="ltr"
                aria-hidden
                className="pointer-events-none absolute inset-0"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: duration.slow, ease: easeOut }}
              >
                <TurnCue edge="start" reach={turn.left} active />
                <TurnCue edge="end" reach={turn.right} active={turn.left >= 1} />
              </m.div>
            )}
          </AnimatePresence>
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
    </div>
  );
}
