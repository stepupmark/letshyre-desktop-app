import { CameraOff, LoaderCircle } from "lucide-react";
import { useState, type ReactNode, type Ref, type SyntheticEvent } from "react";
import { useTranslation } from "react-i18next";
import type { InterviewView } from "@shared/interview/interview-machine";
import { Stage } from "@/components/stage";
import { StrikeMarks, strikeTone } from "@/components/strike-marks";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/cn";
import type { ClockProps } from "../hooks/use-time-left";
import { Countdown } from "./countdown";
import type { Health } from "./interview-health";

type InterviewStageProps = {
  view: InterviewView;
  clock: ClockProps;
  health: Health;
  cameraRef: Ref<HTMLVideoElement>;
  onCameraFrame: (() => void) | undefined;
  onLeave: () => void;
  // Hints and problems, under the camera where the candidate looks anyway.
  children: ReactNode;
};

const WIDEST = 16 / 9;
const TALLEST = 3 / 4;

// Keeps the frame's own shape so nothing is cropped, within bounds a rotated or odd camera can't break.
const aspectOf = (video: HTMLVideoElement): number | null =>
  video.videoWidth && video.videoHeight
    ? Math.min(WIDEST, Math.max(TALLEST, video.videoWidth / video.videoHeight))
    : null;

export function InterviewStage({
  view,
  clock,
  health,
  cameraRef,
  onCameraFrame,
  onLeave,
  children,
}: InterviewStageProps) {
  const { t } = useTranslation();
  const tone = strikeTone(view.strikes, view.maxStrikes);

  return (
    <Stage className="border-b border-brand/20 md:not-cramped:sticky md:not-cramped:top-0 md:not-cramped:h-dvh md:not-cramped:overflow-y-auto md:not-cramped:border-b-0">
      <aside
        aria-label={t("interviewWindow.railLabel")}
        className="flex flex-wrap items-center gap-x-5 gap-y-3 p-4 sm:px-6 md:not-cramped:min-h-full md:not-cramped:flex-col md:not-cramped:flex-nowrap md:not-cramped:items-stretch md:not-cramped:gap-5 md:not-cramped:p-6 md:not-cramped:short:gap-4"
      >
        <div className="flex w-full items-center justify-between gap-3">
          <img src="/logo.png" alt="LetsHyre" className="h-6 w-auto" />
          {view.practice && (
            <span className="text-sm font-semibold text-brand-text">{t("practice.badge")}</span>
          )}
        </div>

        <CameraView cameraRef={cameraRef} onFrame={onCameraFrame} working={health.camera} />

        <div className="order-last w-full empty:hidden md:not-cramped:order-none md:not-cramped:min-h-20 md:not-cramped:flex-1 md:not-cramped:empty:block">
          {children}
        </div>

        <div className="flex min-w-0 flex-1 flex-wrap items-center gap-x-6 gap-y-1 text-sm md:not-cramped:flex-none md:not-cramped:flex-col md:not-cramped:items-stretch md:not-cramped:gap-0 md:not-cramped:divide-y md:not-cramped:divide-brand/20 md:not-cramped:border-t md:not-cramped:border-brand/20">
          <div className="flex items-center justify-between gap-3 md:not-cramped:py-2.5">
            <span className="text-muted-foreground">{t("interviewWindow.timeLeft")}</span>
            <Countdown {...clock} />
          </div>
          <div
            className={cn(
              "flex items-center justify-between gap-3 transition-colors duration-(--duration-page) md:not-cramped:py-3",
              tone === "clear" ? "text-muted-foreground" : "font-medium",
              tone === "struck" && "text-warning",
              tone === "final" && "text-destructive",
            )}
          >
            <span>{t("interviewWindow.strikes")}</span>
            <span className="flex items-center gap-2.5">
              <span className="font-figures">
                {t("interviewWindow.strikesOf", { count: view.strikes, max: view.maxStrikes })}
              </span>
              <StrikeMarks count={view.strikes} max={view.maxStrikes} />
            </span>
          </div>
          {!view.practice && health.recording && (
            <p className="hidden items-center gap-2 text-muted-foreground md:not-cramped:flex md:not-cramped:py-3">
              <span aria-hidden className="size-2 rounded-full bg-destructive" />
              {t("interviewWindow.recording")}
            </p>
          )}
        </div>
        <Button
          variant="outline"
          size="lg"
          className="border-input md:not-cramped:self-start"
          onClick={onLeave}
        >
          {t("interviewWindow.exitButton")}
        </Button>
      </aside>
    </Stage>
  );
}

// One <video> for every width, so the camera stream is never reattached on resize.
function CameraView({
  cameraRef,
  onFrame,
  working,
}: {
  cameraRef: Ref<HTMLVideoElement>;
  onFrame: (() => void) | undefined;
  working: boolean;
}) {
  const { t } = useTranslation();
  const [aspect, setAspect] = useState(4 / 3);
  const [hasFrame, setHasFrame] = useState(false);

  const fitFrame = (event: SyntheticEvent<HTMLVideoElement>) => {
    const next = aspectOf(event.currentTarget);
    if (next) setAspect(next);
  };

  return (
    <figure className="flex w-24 shrink-0 flex-col gap-2 md:not-cramped:w-full">
      <div
        style={{ aspectRatio: aspect }}
        className="relative overflow-hidden rounded-lg border border-brand/20 bg-card md:not-cramped:max-h-[40dvh]"
      >
        <video
          ref={cameraRef}
          onLoadedMetadata={fitFrame}
          onResize={fitFrame}
          onLoadedData={() => {
            setHasFrame(true);
            onFrame?.();
          }}
          onEmptied={() => setHasFrame(false)}
          muted
          playsInline
          aria-hidden
          className="size-full -scale-x-100 object-contain"
        />
        {(!working || !hasFrame) && (
          <div className="absolute inset-0 grid place-items-center bg-card text-muted-foreground">
            {working ? (
              <LoaderCircle
                aria-hidden
                className="size-5 animate-spin motion-reduce:animate-none"
              />
            ) : (
              <CameraOff aria-hidden className="size-5" />
            )}
          </div>
        )}
      </div>
      <figcaption className="hidden text-sm text-muted-foreground md:not-cramped:block">
        {t(
          !working
            ? "interviewWindow.cameraOff"
            : hasFrame
              ? "interviewWindow.cameraYou"
              : "interviewWindow.cameraStarting",
        )}
      </figcaption>
    </figure>
  );
}
