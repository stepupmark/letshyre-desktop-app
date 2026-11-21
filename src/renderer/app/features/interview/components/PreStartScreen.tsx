import { useMutation, useQuery } from "@tanstack/react-query";
import { LoaderCircle } from "lucide-react";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import type { InterviewView } from "@shared/interview/interview-machine";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { useFramingCheck } from "@/features/vision";
import { emergencyKeys } from "@/lib/emergency-keys";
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

const STRIKES = ["window", "people", "devices", "apps"] as const;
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
      <div
        className="mx-auto flex max-w-md flex-col items-center gap-4 py-24 text-center"
        role="status"
      >
        <LoaderCircle aria-hidden className="size-8 animate-spin text-primary" />
        <PageTitle>{tCommon("initialLoading.heading")}</PageTitle>
        <p className="text-muted-foreground">{t("preStart.preparing")}</p>
        <Button variant="ghost" disabled={leave.isPending} onClick={() => leave.mutate()}>
          {t("preStart.cancel")}
        </Button>
      </div>
    );
  }

  return (
    <div className="mx-auto flex max-w-2xl flex-col gap-6 py-12">
      <div className="flex flex-col gap-2">
        <PageTitle>{t("preStart.rules.title")}</PageTitle>
        <p className="text-muted-foreground">{t("preStart.rules.intro")}</p>
      </div>
      <section className="flex flex-col gap-2">
        <h2 className="font-semibold">{t("preStart.rules.strikesTitle")}</h2>
        <ul className="list-disc space-y-1 ps-5 text-sm">
          {STRIKES.map((key) => (
            <li key={key}>{t(`preStart.rules.strikes.${key}`)}</li>
          ))}
        </ul>
      </section>
      <section className="flex flex-col gap-2">
        <h2 className="font-semibold">{t("preStart.rules.limitsTitle")}</h2>
        <ul className="list-disc space-y-1 ps-5 text-sm">
          <li>{t("preStart.rules.limits.strikes", { max: view.maxStrikes })}</li>
          <li>{t("preStart.rules.limits.network", { max: view.maxDisconnects })}</li>
        </ul>
      </section>

      <section className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <video
          ref={cameraRef}
          muted
          playsInline
          aria-hidden
          className="h-36 w-48 shrink-0 -scale-x-100 rounded-lg bg-black object-cover"
        />
        <div className="flex flex-col gap-1">
          <h2 className="font-semibold">{t("preStart.camera.title")}</h2>
          <p className="text-sm" role="status">
            {statusText}
          </p>
          {!framed && canSkip && (
            <p className="text-xs text-muted-foreground">{t("preStart.camera.stillFailing")}</p>
          )}
        </div>
      </section>

      {disk.data?.enough === false && <Alert>{t("preStart.lowDisk")}</Alert>}
      {tier.data?.tier === "C" && (
        <p className="text-sm text-muted-foreground">{t("preStart.slowDevice")}</p>
      )}
      <p className="text-sm text-muted-foreground">
        {tDesktop("interviewWindow.emergency", { keys: emergencyKeys() })}
      </p>

      {failure && (
        <Alert>
          <strong className="block">{tCommon(failure.title)}</strong>
          {tCommon(failure.description)}
        </Alert>
      )}

      <p className="text-sm text-muted-foreground">{tDesktop("interviewWindow.beginNote")}</p>
      <div className="flex justify-between gap-3">
        <Button variant="ghost" disabled={leave.isPending} onClick={() => leave.mutate()}>
          {tDesktop("interviewWindow.leave")}
        </Button>
        <Button disabled={!framed && !canSkip} onClick={() => begin.mutate()}>
          {failure ? tCommon("startFailed.retry") : tDesktop("interviewWindow.begin")}
        </Button>
      </div>
    </div>
  );
}
