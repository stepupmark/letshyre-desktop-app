import { useQuery } from "@tanstack/react-query";
import { Check } from "lucide-react";
import { m } from "motion/react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Spinner, useFirstTime } from "@/components/motion";
import { Button } from "@/components/ui/button";
import { SetupContinue, SetupStep, useAdvance } from "@/features/setup";
import { cn } from "@/lib/cn";
import { duration, easeOut } from "@/lib/motion";
import { screenAccessQuery } from "../queries/permissions.queries";
import { useDeviceCheck } from "../hooks/use-device-check";
import { DeviceCard } from "./device-card";
import { ReadinessMeter } from "./readiness-meter";
import { ScreenAccessCard } from "./screen-access-card";

export function PermissionsScreen() {
  const { t } = useTranslation();
  const camera = useDeviceCheck("camera");
  const microphone = useDeviceCheck("microphone");
  const { advance, refusalKey, isPending } = useAdvance("identity");
  const screen = useQuery(screenAccessQuery());
  const play = useFirstTime("permissions-cards");

  const cameraOn = camera.state.status === "allowed";
  const micOn = microphone.state.status === "allowed";
  const screenReady = screen.data ? !screen.data.required || screen.data.granted : false;
  const isReady = cameraOn && micOn && screenReady;
  const allowed = [cameraOn, micOn, screenReady];
  const isRequesting =
    camera.state.status === "requesting" || microphone.state.status === "requesting";
  // Only untouched devices are asked in one go; a denied one has its own Try again.
  const blocked =
    camera.state.status === "denied" ||
    microphone.state.status === "denied" ||
    Boolean(screen.data?.required && !screen.data.granted);
  const [wasReady] = useState(cameraOn && micOn);
  const untouched = [camera, microphone].filter((device) => device.state.status === "idle");

  const requestAll = async () => {
    for (const device of untouched) await device.request();
  };

  return (
    <SetupStep
      title={t("perm.title")}
      lead={t("perm.sub")}
      busy={isPending || isRequesting}
      error={refusalKey ? t(refusalKey) : screen.isError ? t("perm.screenCheckFailed") : null}
      aside={
        isReady ? (
          <m.span
            initial={{ opacity: 0, scale: 0.96 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: duration.base, ease: easeOut }}
            className="inline-flex h-8 items-center gap-1.5 rounded-full border border-success/15 bg-success-muted px-3 text-xs font-medium text-success"
          >
            <Check aria-hidden className="size-3.5" strokeWidth={2.2} />
            {t("perm.allDevicesReady")}
          </m.span>
        ) : (
          untouched.length > 1 && (
            <Button
              variant="outline"
              disabled={isRequesting}
              onClick={() => void requestAll()}
              className="h-8 bg-subtle px-3.5 text-[0.78rem] hover:bg-subtle-hover"
            >
              <Spinner show={isRequesting} />
              {t("perm.allowAll")}
            </Button>
          )
        )
      }
      statusTone={isReady ? "success" : blocked ? "error" : "muted"}
      status={
        <>
          <ReadinessMeter done={allowed} ready={isReady} />
          <span className="text-[0.78rem] font-medium tabular-nums">
            {t("perm.grantedCount", {
              count: allowed.filter(Boolean).length,
              total: allowed.length,
            })}
            {isReady && t("perm.readySuffix")}
            {!isReady && blocked && t("perm.actionSuffix")}
          </span>
        </>
      }
      actions={
        <>
          {screen.isError && (
            <Button
              variant="outline"
              disabled={screen.isFetching}
              onClick={() => void screen.refetch()}
            >
              <Spinner show={screen.isFetching} />
              {t("perm.retryScreenCheck")}
            </Button>
          )}
          <SetupContinue
            pending={isPending}
            disabled={!isReady}
            onClick={() => advance()}
            className={cn(isReady && !wasReady && "motion-safe:animate-ready-pop")}
          />
        </>
      }
    >
      <ul className="flex flex-col gap-3">
        <DeviceCard
          kind="camera"
          state={camera.state}
          onRequest={() => void camera.request()}
          order={0}
          play={play}
        />
        <DeviceCard
          kind="microphone"
          state={microphone.state}
          onRequest={() => void microphone.request()}
          order={1}
          play={play}
        />
        <ScreenAccessCard access={screen} order={2} play={play} />
      </ul>
    </SetupStep>
  );
}
