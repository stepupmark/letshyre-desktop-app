import { CameraOff, LoaderCircle } from "lucide-react";
import { useState, type ReactNode, type Ref, type SyntheticEvent } from "react";
import { useTranslation } from "react-i18next";
import type { InterviewView } from "@shared/interview/interview-machine";
import { cn } from "@/lib/cn";
import type { Health } from "./interview-health";

type SidePanelProps = {
  view: InterviewView;
  health: Health;
  cameraRef: Ref<HTMLVideoElement>;
  onCameraFrame: (() => void) | undefined;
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

export function SidePanel({ view, health, cameraRef, onCameraFrame, children }: SidePanelProps) {
  const { t } = useTranslation();

  return (
    <aside
      aria-label={t("interviewWindow.railLabel")}
      className="flex min-w-0 flex-wrap items-center gap-x-5 gap-y-3 border-b bg-surface-tint p-4 sm:px-6 md:not-cramped:sticky md:not-cramped:top-0 md:not-cramped:h-dvh md:not-cramped:flex-col md:not-cramped:flex-nowrap md:not-cramped:items-stretch md:not-cramped:gap-5 md:not-cramped:overflow-y-auto md:not-cramped:border-b-0 md:not-cramped:p-5 md:not-cramped:short:gap-4"
    >
      <div className="flex items-center justify-between gap-3">
        <img src="/logo.png" alt="LetsHyre" className="h-6 w-auto" />
        {view.practice && (
          <span className="text-sm font-medium text-brand-text">{t("practice.badge")}</span>
        )}
      </div>
      <CameraView
        cameraRef={cameraRef}
        onFrame={onCameraFrame}
        working={health.camera}
        recording={!view.practice && health.recording === "on"}
      />
      <p
        className={cn(
          "flex items-center justify-between gap-3 text-sm transition-colors duration-(--duration-page)",
          view.strikes === 0 ? "text-muted-foreground" : "font-medium text-warning",
        )}
      >
        <span>{t("interviewWindow.strikes")}</span>
        <span className="font-figures">
          {t("interviewWindow.strikesOf", { count: view.strikes, max: view.maxStrikes })}
        </span>
      </p>
      <div className="w-full empty:hidden">{children}</div>
    </aside>
  );
}

type CameraViewProps = {
  cameraRef: Ref<HTMLVideoElement>;
  onFrame: (() => void) | undefined;
  working: boolean;
  recording: boolean;
};

// One <video> for every width, so the camera stream is never reattached on resize.
function CameraView({ cameraRef, onFrame, working, recording }: CameraViewProps) {
  const { t } = useTranslation();
  const [aspect, setAspect] = useState(WIDEST);
  const [hasFrame, setHasFrame] = useState(false);

  const fitFrame = (event: SyntheticEvent<HTMLVideoElement>) => {
    const next = aspectOf(event.currentTarget);
    if (next) setAspect(next);
  };

  return (
    <div
      style={{ aspectRatio: aspect }}
      className="relative w-24 shrink-0 overflow-hidden rounded-lg bg-card md:not-cramped:max-h-[40dvh] md:not-cramped:w-full"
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
        <div className="absolute inset-0 grid place-content-center justify-items-center gap-2 bg-card text-sm text-muted-foreground">
          {working ? (
            <LoaderCircle aria-hidden className="size-5 animate-spin motion-reduce:animate-none" />
          ) : (
            <CameraOff aria-hidden className="size-5" />
          )}
          <span className="sr-only md:not-cramped:not-sr-only">
            {t(working ? "interviewWindow.cameraStarting" : "interviewWindow.cameraOff")}
          </span>
        </div>
      )}
      {recording && hasFrame && (
        <p className="absolute start-2.5 bottom-2.5 hidden items-center gap-2 rounded-md bg-scrim/80 px-2.5 py-1 text-xs font-medium text-on-media md:not-cramped:flex">
          <span aria-hidden className="size-1.75 rounded-full bg-destructive" />
          {t("interviewWindow.recording")}
        </p>
      )}
    </div>
  );
}
