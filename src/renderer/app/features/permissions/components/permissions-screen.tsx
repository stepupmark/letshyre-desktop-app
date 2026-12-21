import { useQuery } from "@tanstack/react-query";
import { CircleCheck } from "lucide-react";
import { m } from "motion/react";
import { useTranslation } from "react-i18next";
import { Spinner, useFirstTime } from "@/components/motion";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { SetupContinue, SetupStep, useAdvance } from "@/features/setup";
import { stagger } from "@/lib/motion";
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
          <Badge variant="outline" className="h-8 gap-1.5 px-3 text-sm text-success">
            <CircleCheck aria-hidden />
            {t("perm.allDevicesReady")}
          </Badge>
        ) : (
          untouched.length > 1 && (
            <Button variant="secondary" disabled={isRequesting} onClick={() => void requestAll()}>
              <Spinner show={isRequesting} />
              {t("perm.allowAll")}
            </Button>
          )
        )
      }
      statusTone={isReady ? "success" : "muted"}
      status={
        <>
          <ReadinessMeter done={allowed} />
          <span>
            {isReady
              ? t("perm.allGranted")
              : t("perm.allowedCount", {
                  count: allowed.filter(Boolean).length,
                  total: allowed.length,
                })}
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
          <SetupContinue pending={isPending} disabled={!isReady} onClick={() => advance()} />
        </>
      }
    >
      <m.ul
        variants={stagger(0.05)}
        initial={play ? "hidden" : false}
        animate="shown"
        className="flex flex-col gap-3"
      >
        <DeviceCard kind="camera" state={camera.state} onRequest={() => void camera.request()} />
        <DeviceCard
          kind="microphone"
          state={microphone.state}
          onRequest={() => void microphone.request()}
        />
        <ScreenAccessCard access={screen} />
      </m.ul>
    </SetupStep>
  );
}
