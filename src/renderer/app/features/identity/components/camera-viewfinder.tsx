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
  turn: { reach: Reach; position: number | null } | null;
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

function TurnEnd({ done, side }: { done: boolean; side: "left" | "right" }) {
  const Chevron = side === "left" ? ChevronLeft : ChevronRight;
  return (
    <span
      className={cn(
        "grid size-5 place-items-center rounded-full transition-colors duration-(--duration-base)",
        done ? "bg-success text-on-media" : "text-on-media",
      )}
    >
      {done ? <CheckDraw className="size-3.5" /> : <Chevron className="size-4" />}
    </span>
  );
}

// How far the head has turned each way, drawn as it happens. The picture is mirrored, so this
// stays left-to-right in every language: it follows the face, not the reading order.
function TurnMeter({ reach, position }: { reach: Reach; position: number | null }) {
  return (
    <div
      dir="ltr"
      aria-hidden
      className="flex items-center gap-2 rounded-full bg-scrim/60 px-2 py-1.5"
    >
      <TurnEnd done={reach.left >= 1} side="left" />
      <div className="relative h-1.5 w-36 rounded-full bg-on-media/25">
        <m.span
          className={cn(
            "absolute inset-y-0 end-1/2 w-1/2 origin-right rounded-s-full transition-colors",
            reach.left >= 1 ? "bg-success" : "bg-on-media/80",
          )}
          initial={false}
          animate={{ scaleX: Math.min(reach.left, 1) }}
          transition={spring}
        />
        <m.span
          className={cn(
            "absolute inset-y-0 start-1/2 w-1/2 origin-left rounded-e-full transition-colors",
            reach.right >= 1 ? "bg-success" : "bg-on-media/80",
          )}
          initial={false}
          animate={{ scaleX: Math.min(reach.right, 1) }}
          transition={spring}
        />
        <m.div
          className="absolute inset-0"
          initial={false}
          animate={{ x: `${(position ?? 0) * 50}%`, opacity: position === null ? 0 : 1 }}
          transition={spring}
        >
          <span className="absolute start-1/2 top-1/2 -ms-2 -mt-2 size-4 rounded-full border-2 border-scrim/40 bg-on-media" />
        </m.div>
      </div>
      <TurnEnd done={reach.right >= 1} side="right" />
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
          <div className="pointer-events-none absolute inset-x-3 bottom-3 flex flex-col items-center gap-2">
            <p
              role="status"
              className="rounded-md bg-scrim/60 px-3 py-1.5 text-center text-sm font-medium text-on-media empty:hidden"
            >
              {hasFrame ? guidance : null}
            </p>
            <AnimatePresence>
              {hasFrame && turn && (
                <m.div
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: 4 }}
                  transition={{ duration: duration.slow, ease: easeOut }}
                >
                  <TurnMeter reach={turn.reach} position={turn.position} />
                </m.div>
              )}
            </AnimatePresence>
          </div>
        </>
      )}
    </div>
  );
}
