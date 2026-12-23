import { CameraOff, LoaderCircle, Video } from "lucide-react";
import { useState, type Ref, type SyntheticEvent } from "react";
import { useTranslation } from "react-i18next";
import { SectionTitle } from "@/components/section-title";
import { HealthStatus, type Health } from "./interview-health";

type InterviewRailProps = {
  cameraRef: Ref<HTMLVideoElement>;
  onCameraFrame: (() => void) | undefined;
  health: Health;
  practice: boolean;
};

const WIDEST = 16 / 9;
const TALLEST = 3 / 4;

// Keeps the frame's own shape so nothing is cropped, within bounds a rotated or odd camera can't break.
const aspectOf = (video: HTMLVideoElement): number | null =>
  video.videoWidth && video.videoHeight
    ? Math.min(WIDEST, Math.max(TALLEST, video.videoWidth / video.videoHeight))
    : null;

// One <video> for every width, so the camera stream is never reattached on resize.
export function InterviewRail({ cameraRef, onCameraFrame, health, practice }: InterviewRailProps) {
  const { t } = useTranslation();
  const [aspect, setAspect] = useState(4 / 3);
  const [hasFrame, setHasFrame] = useState(false);
  const live = health.camera && hasFrame;

  const fitFrame = (event: SyntheticEvent<HTMLVideoElement>) => {
    const next = aspectOf(event.currentTarget);
    if (next) setAspect(next);
  };

  return (
    <aside
      aria-label={t("interviewWindow.railLabel")}
      className="flex items-center gap-4 md:sticky md:top-22 md:flex-col md:items-stretch md:gap-5 md:self-start cramped:static"
    >
      <figure
        style={{ aspectRatio: aspect }}
        className="relative w-32 shrink-0 overflow-hidden rounded-lg border bg-surface-tint md:max-h-[60dvh] md:w-full md:rounded-xl"
      >
        <video
          ref={cameraRef}
          onLoadedMetadata={fitFrame}
          onResize={fitFrame}
          onLoadedData={() => {
            setHasFrame(true);
            onCameraFrame?.();
          }}
          onEmptied={() => setHasFrame(false)}
          muted
          playsInline
          aria-hidden
          className="size-full -scale-x-100 object-contain"
        />
        {!live && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-surface-tint p-3 text-center text-sm font-medium text-muted-foreground">
            {health.camera ? (
              <LoaderCircle
                aria-hidden
                className="size-5 animate-spin motion-reduce:animate-none"
              />
            ) : (
              <CameraOff aria-hidden className="size-5" />
            )}
            <span className="hidden md:block">
              {t(health.camera ? "interviewWindow.cameraStarting" : "interviewWindow.cameraOff")}
            </span>
          </div>
        )}
        <figcaption className="hidden md:contents">
          {live && (
            <span className="absolute start-3 top-3 inline-flex items-center gap-1.5 rounded-md bg-scrim/75 px-2 py-1 text-sm font-semibold text-on-media">
              <Video aria-hidden className="size-3.5" />
              {t("interviewWindow.cameraLive")}
            </span>
          )}
          <span className="absolute start-3 bottom-3 rounded-md bg-scrim/75 px-2 py-1 text-sm font-semibold text-on-media">
            {t("interviewWindow.cameraYou")}
          </span>
        </figcaption>
      </figure>

      <section
        aria-labelledby="rail-status"
        className="flex min-w-0 flex-1 flex-col gap-2 md:flex-none md:rounded-xl md:border md:bg-card md:p-5"
      >
        <SectionTitle as="h2" size="label" id="rail-status" className="sr-only md:not-sr-only">
          {t("interviewWindow.railStatus")}
        </SectionTitle>
        <HealthStatus health={health} practice={practice} />
      </section>
    </aside>
  );
}
