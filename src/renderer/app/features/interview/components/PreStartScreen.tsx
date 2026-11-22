import { useMutation, useQuery } from "@tanstack/react-query";
import { CircleCheck, Gauge, LoaderCircle } from "lucide-react";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import type { InterviewView } from "@shared/interview/interview-machine";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { EmergencyNote, Limit, RuleList, STRIKE_RULES } from "@/features/rules";
import { useFramingCheck } from "@/features/vision";
import { cn } from "@/lib/cn";
import {
  beginInterview,
  diskSpaceQuery,
  exitInterview,
  visionTierQuery,
} from "../api/interview.api";
import { PageTitle } from "@/components/ui/page-title";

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
  const begin = useMutation({ mutationKey: ["interview", "begin"], mutationFn: beginInterview });
  const leave = useMutation({ mutationKey: ["interview", "exit"], mutationFn: exitInterview });
  const starting = view.phase === "starting" || begin.isPending;
  const failure = view.startFailure ? FAILURE_COPY[view.startFailure] : null;
  const { videoRef: cameraRef, status: framing } = useFramingCheck(!starting);
  const [canSkip, setCanSkip] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => setCanSkip(true), SKIP_AFTER_MS);
    return () => clearTimeout(timer);
  }, []);
  const disk = useQuery(diskSpaceQuery());
  const tier = useQuery(visionTierQuery());
  const framed = framing === "ready" || framing === "unavailable";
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
      <div className="mx-auto flex w-full max-w-4xl flex-1 flex-col gap-6 px-6 pt-10">
        <header className="flex max-w-[60ch] flex-col gap-2">
          <PageTitle>{t("preStart.rules.title")}</PageTitle>
          <p className="text-pretty text-muted-foreground">{t("preStart.rules.intro")}</p>
        </header>

        <div className="grid items-start gap-4 md:grid-cols-2">
          <section className="flex flex-col overflow-hidden rounded-xl border bg-card">
            <div className="relative aspect-4/3 overflow-hidden bg-foreground">
              <video
                ref={cameraRef}
                muted
                playsInline
                aria-hidden
                className="size-full -scale-x-100 object-cover"
              />
              <div
                aria-hidden
                className="pointer-events-none absolute inset-0 grid place-items-center"
              >
                <div
                  className={cn(
                    "aspect-3/4 h-4/5 rounded-[50%] border-2 shadow-[0_0_0_100vmax_rgb(0_0_0/0.4)] transition-colors",
                    framing === "ready" ? "border-success" : "border-dashed border-white/80",
                  )}
                />
              </div>
            </div>
            <div className="flex flex-col gap-1 px-5 py-4">
              <h2 className="font-semibold">{t("preStart.camera.title")}</h2>
              <p
                role="status"
                className={cn(
                  "flex items-center gap-2 text-sm",
                  framing === "ready" ? "font-medium text-success" : "text-muted-foreground",
                )}
              >
                {framing === "ready" && <CircleCheck aria-hidden className="size-4" />}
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
            </div>
          </section>

          <div className="flex flex-col gap-4">
            <RuleList
              title={t("preStart.rules.strikesTitle")}
              tone="strike"
              items={STRIKE_RULES.map((rule) => ({
                ...rule,
                text: t(`preStart.rules.strikes.${rule.key}`),
              }))}
            />
            <ul className="grid grid-cols-2 gap-3">
              <Limit value={view.maxStrikes}>
                {t("preStart.rules.limits.strikes", { max: view.maxStrikes })}
              </Limit>
              <Limit value={view.maxDisconnects}>
                {t("preStart.rules.limits.network", { max: view.maxDisconnects })}
              </Limit>
            </ul>
          </div>
        </div>

        {disk.data?.enough === false && <Alert>{t("preStart.lowDisk")}</Alert>}
        {tier.data?.tier === "C" && (
          <p className="flex items-start gap-2 rounded-lg border border-warning/40 bg-warning-soft px-4 py-3 text-sm text-warning">
            <Gauge aria-hidden className="mt-0.5 size-4 shrink-0" />
            {t("preStart.slowDevice")}
          </p>
        )}
        <EmergencyNote />

        {failure && (
          <Alert>
            <strong className="block">{tCommon(failure.title)}</strong>
            {tCommon(failure.description)}
          </Alert>
        )}
      </div>

      <footer className="sticky bottom-0 border-t bg-background">
        <div className="mx-auto flex max-w-4xl items-center gap-3 px-6 py-4">
          <p className="me-auto text-sm text-muted-foreground">
            {tDesktop("interviewWindow.beginNote")}
          </p>
          <Button variant="ghost" disabled={leave.isPending} onClick={() => leave.mutate()}>
            {tDesktop("interviewWindow.leave")}
          </Button>
          <Button size="lg" disabled={!framed && !canSkip} onClick={() => begin.mutate()}>
            {failure ? tCommon("startFailed.retry") : tDesktop("interviewWindow.begin")}
          </Button>
        </div>
      </footer>
    </div>
  );
}
