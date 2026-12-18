import { CameraOff } from "lucide-react";
import type { Ref } from "react";
import { useTranslation } from "react-i18next";
import { Fill } from "@/components/motion";
import { SectionTitle } from "@/components/section-title";
import { StrikeCount } from "@/components/strike-count";
import type { ViolationCode } from "@shared/interview/violation-policy";
import { VIOLATION_COPY } from "../lib/interview-copy";
import { HealthStatus, type Health } from "./interview-health";

type InterviewRailProps = {
  cameraRef: Ref<HTMLVideoElement>;
  onCameraFrame: (() => void) | undefined;
  health: Health;
  practice: boolean;
  strikes: number;
  maxStrikes: number;
  lastStrike: ViolationCode | null;
};

// One <video> for every width, so the camera stream is never reattached on resize.
export function InterviewRail({
  cameraRef,
  onCameraFrame,
  health,
  practice,
  strikes,
  maxStrikes,
  lastStrike,
}: InterviewRailProps) {
  const { t } = useTranslation();
  const { t: tInterview } = useTranslation("interview");
  const isFinal = strikes > 0 && strikes >= maxStrikes - 1;

  return (
    <aside
      aria-label={t("interviewWindow.railLabel")}
      className="flex items-center gap-4 lg:sticky lg:top-22 lg:flex-col lg:gap-6 lg:self-start"
    >
      <figure className="relative w-20 shrink-0 overflow-hidden rounded-lg bg-interview-panel lg:w-full lg:rounded-xl">
        <video
          ref={cameraRef}
          onLoadedData={onCameraFrame}
          muted
          playsInline
          aria-hidden
          className="aspect-4/3 w-full -scale-x-100 object-cover"
        />
        <figcaption className="absolute inset-x-0 bottom-0 hidden items-center gap-1.5 bg-scrim/70 px-3 py-2 text-xs font-medium text-on-media lg:flex">
          {health.camera ? (
            <>
              {t("interviewWindow.cameraYou")}
              <span aria-hidden>·</span>
              {t("interviewWindow.cameraOn")}
            </>
          ) : (
            <>
              <CameraOff aria-hidden className="size-3.5" />
              {t("interviewWindow.cameraOff")}
            </>
          )}
        </figcaption>
      </figure>

      <div className="flex min-w-0 flex-1 flex-wrap items-center gap-x-6 gap-y-2 lg:w-full lg:flex-none lg:flex-col lg:flex-nowrap lg:items-stretch lg:gap-6">
        <section aria-labelledby="rail-status" className="flex flex-col gap-2">
          <SectionTitle as="h2" size="label" id="rail-status" className="sr-only lg:not-sr-only">
            {t("interviewWindow.railStatus")}
          </SectionTitle>
          <HealthStatus health={health} practice={practice} />
        </section>

        <section aria-labelledby="rail-strikes" className="flex flex-col gap-2 lg:border-t lg:pt-6">
          <SectionTitle as="h2" size="label" id="rail-strikes" className="sr-only lg:not-sr-only">
            {t("interviewWindow.railStrikes")}
          </SectionTitle>
          <StrikeCount count={strikes} max={maxStrikes} />
          <div aria-hidden className="hidden gap-1 lg:flex">
            {Array.from({ length: Math.min(maxStrikes, 10) }, (_, index) => (
              <Fill
                key={index}
                amount={index < strikes ? 1 : 0}
                play={false}
                className="h-1.5 flex-1 rounded-full bg-border"
                fillClassName={isFinal ? "bg-destructive" : "bg-warning"}
              />
            ))}
          </div>
          {lastStrike && (
            <p className="text-sm text-muted-foreground">
              {t("interviewWindow.lastStrike", {
                reason: tInterview(VIOLATION_COPY[lastStrike].title),
              })}
            </p>
          )}
          {isFinal && (
            <p className="text-sm font-medium text-destructive">
              {t("interviewWindow.finalStrike")}
            </p>
          )}
        </section>
      </div>
    </aside>
  );
}
