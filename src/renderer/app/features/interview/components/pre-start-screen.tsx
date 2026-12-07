import { useMutation, useQuery } from "@tanstack/react-query";
import { Gauge, LoaderCircle } from "lucide-react";
import { useId, useState } from "react";
import { useTranslation } from "react-i18next";
import type { InterviewView } from "@shared/interview/interview-machine";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { EmergencyNote } from "@/features/rules";
import { useFramingCheck } from "@/features/vision";
import { FaceOval } from "@/components/face-oval";
import { DoneMark } from "@/components/motion";
import { Notice } from "@/components/notice";
import { cn } from "@/lib/cn";
import { useCountdown } from "@/lib/use-countdown";
import { beginMutation, exitMutation } from "../mutations/interview.mutations";
import { diskSpaceQuery, visionTierQuery } from "../queries/interview.queries";
import { PageTitle } from "@/components/page-title";

const FAILURE_COPY = {
  network: { title: "startFailed.network.title", description: "startFailed.network.description" },
  server: { title: "startFailed.server.title", description: "startFailed.server.description" },
  unavailable: {
    title: "startFailed.rejected.title",
    description: "startFailed.rejected.description",
  },
} as const;

// After this long without passing, the candidate may start anyway.
const SKIP_AFTER_MS = 30_000;

// The last screen before the clock starts. Leaving here uses no attempt.
export function PreStartScreen({ view }: { view: InterviewView }) {
  const { t } = useTranslation("interview");
  const { t: tDesktop } = useTranslation();
  const { t: tCommon } = useTranslation("common");
  const begin = useMutation(beginMutation());
  const leave = useMutation(exitMutation());
  const starting = view.phase === "starting" || begin.isPending;
  const failure = view.startFailure
    ? FAILURE_COPY[view.startFailure]
    : begin.isError
      ? FAILURE_COPY.server
      : null;
  const { videoRef: cameraRef, status: framing } = useFramingCheck(!starting);
  const [skipAt] = useState(() => Date.now() + SKIP_AFTER_MS);
  const skipIn = useCountdown(skipAt);
  const canSkip = skipIn === 0;
  const waitId = useId();
  const disk = useQuery(diskSpaceQuery());
  const tier = useQuery(visionTierQuery());
  const framed = framing === "ready" || framing === "unavailable";
  const waiting = !framed && !canSkip;
  const statusText =
    framing === "checking"
      ? t("preStart.camera.starting")
      : framing === "ready"
        ? t("preStart.camera.passed")
        : framing === "unavailable"
          ? t("preStart.camera.unavailable")
          : t(`preStart.camera.status.${framing}`);

  if (starting) {
    return (
      <div className="grid min-h-screen place-items-center px-6">
        <div className="flex max-w-md flex-col items-center gap-4 text-center" role="status">
          <LoaderCircle aria-hidden className="size-7 animate-spin text-primary" />
          <PageTitle size="notice">{tCommon("initialLoading.heading")}</PageTitle>
          <p className="text-pretty text-muted-foreground">{t("preStart.preparing")}</p>
          <Button variant="ghost" disabled={leave.isPending} onClick={() => leave.mutate()}>
            {t("preStart.cancel")}
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen flex-col">
      <div className="mx-auto flex w-full max-w-4xl flex-1 flex-col gap-5 px-6 py-6">
        <header className="flex flex-col gap-2">
          <PageTitle>{t("preStart.camera.title")}</PageTitle>
          <p className="text-pretty text-muted-foreground">{t("preStart.camera.description")}</p>
        </header>

        <section className="grid items-center gap-4 rounded-xl border bg-card p-4 md:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)]">
          <div className="relative aspect-4/3 max-h-[45vh] overflow-hidden rounded-lg bg-interview-panel">
            <video
              ref={cameraRef}
              muted
              playsInline
              aria-hidden
              onPlaying={(event) => {
                event.currentTarget.dataset.playing = "";
              }}
              className="size-full -scale-x-100 object-cover opacity-0 transition-opacity duration-(--duration-slow) data-playing:opacity-100"
            />
            <FaceOval ready={framing === "ready"} />
          </div>
          <div className="flex flex-col gap-3 rounded-lg bg-surface-tint p-4">
            <p
              role="status"
              className={cn(
                "flex items-center gap-2 text-sm",
                framing === "ready" ? "font-medium text-success" : "text-muted-foreground",
              )}
            >
              {framing === "ready" && <DoneMark className="size-4" />}
              {framing === "checking" && (
                <LoaderCircle aria-hidden className="size-4 animate-spin" />
              )}
              {statusText}
            </p>
            {!framed && canSkip && (
              <p className="text-sm text-pretty text-muted-foreground">
                {t("preStart.camera.stillFailing")}
              </p>
            )}
            <p className="text-sm text-pretty text-muted-foreground">
              {tDesktop("interviewWindow.beginNote")}
            </p>
          </div>
        </section>

        {disk.data?.enough === false && (
          <Alert variant="destructive">
            <AlertDescription>{t("preStart.lowDisk")}</AlertDescription>
          </Alert>
        )}
        {tier.data?.tier === "C" && (
          <Notice tone="warning" icon={Gauge}>
            {t("preStart.slowDevice")}
          </Notice>
        )}
        <EmergencyNote />

        {failure && (
          <Alert variant="destructive">
            <AlertTitle>{tCommon(failure.title)}</AlertTitle>
            <AlertDescription>{tCommon(failure.description)}</AlertDescription>
          </Alert>
        )}
      </div>

      <footer className="sticky bottom-0 z-10 border-t bg-card">
        <div className="mx-auto flex max-w-4xl flex-wrap items-center justify-end gap-3 px-6 py-3">
          {waiting && (
            <p id={waitId} className="me-auto text-sm text-muted-foreground tabular-nums">
              {t("preStart.camera.waitHint", { seconds: skipIn })}
            </p>
          )}
          <Button variant="ghost" disabled={leave.isPending} onClick={() => leave.mutate()}>
            {tDesktop("interviewWindow.leave")}
          </Button>
          <Button
            size="lg"
            disabled={waiting}
            aria-describedby={waiting ? waitId : undefined}
            onClick={() => begin.mutate()}
          >
            {failure ? tCommon("startFailed.retry") : tDesktop("interviewWindow.begin")}
          </Button>
        </div>
      </footer>
    </div>
  );
}
