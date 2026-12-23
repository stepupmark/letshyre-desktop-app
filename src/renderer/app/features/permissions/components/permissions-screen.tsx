import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { RoomPlan, type PartState } from "@/components/room-plan";
import { Spinner } from "@/components/motion";
import { Button } from "@/components/ui/button";
import { SetupAction, SetupContinue, SetupStep, useAdvance } from "@/features/setup";
import { cn } from "@/lib/cn";
import { screenAccessQuery } from "../queries/permissions.queries";
import { useDeviceCheck, type DeviceState } from "../hooks/use-device-check";
import { useCameraPreview } from "../hooks/use-device-preview";
import { useDevicesStore } from "../stores/devices.store";
import { DeviceRow } from "./device-row";
import type { PermissionTone } from "./permission-row";
import { ScreenAccessRow } from "./screen-access-row";

const PART: Record<PermissionTone, PartState> = {
  idle: "idle",
  checking: "live",
  granted: "passed",
  blocked: "fault",
};

const toneOf = ({ status }: DeviceState): PermissionTone =>
  status === "allowed"
    ? "granted"
    : status === "denied"
      ? "blocked"
      : status === "requesting"
        ? "checking"
        : "idle";

export function PermissionsScreen() {
  const { t } = useTranslation();
  const camera = useDeviceCheck("camera");
  const microphone = useDeviceCheck("microphone");
  const { advance, refusalKey, isPending } = useAdvance("identity");
  const screen = useQuery(screenAccessQuery());
  const cameraId = useDevicesStore((state) => state.cameraId);

  const cameraOn = camera.state.status === "allowed";
  const { videoRef, error: cameraError, retry } = useCameraPreview(cameraOn, cameraId);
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

  const cameraTone = cameraError ? "blocked" : toneOf(camera.state);
  const micTone = toneOf(microphone.state);
  const screenTone = screenReady
    ? "granted"
    : screen.isPending
      ? "checking"
      : screen.data
        ? "blocked"
        : "idle";

  const requestAll = async () => {
    for (const device of untouched) await device.request();
  };

  return (
    <SetupStep
      title={t("perm.title")}
      lead={t("perm.sub")}
      stage={
        <RoomPlan
          closeUp
          className="hidden md:not-cramped:block"
          parts={{
            camera: PART[cameraTone],
            microphone: PART[micTone],
            screen: PART[screenTone],
          }}
          screen={
            cameraOn &&
            !cameraError && (
              <video
                ref={videoRef}
                autoPlay
                muted
                playsInline
                onPlaying={(event) => {
                  event.currentTarget.dataset["playing"] = "";
                }}
                className="size-full -scale-x-100 object-cover transition-[clip-path] duration-(--duration-slow) ease-(--ease-out) [clip-path:inset(0_50%)] data-playing:[clip-path:inset(0)]"
              />
            )
          }
        />
      }
      busy={isPending || isRequesting}
      error={refusalKey ? t(refusalKey) : screen.isError ? t("perm.screenCheckFailed") : null}
      aside={
        !isReady &&
        untouched.length > 1 && (
          <Button variant="outline" disabled={isRequesting} onClick={() => void requestAll()}>
            <Spinner show={isRequesting} />
            {t("perm.allowAll")}
          </Button>
        )
      }
      statusTone={isReady ? "success" : blocked ? "error" : "muted"}
      status={
        <span className="font-figures font-medium">
          {t("perm.grantedCount", {
            count: allowed.filter(Boolean).length,
            total: allowed.length,
          })}
          {isReady && t("perm.readySuffix")}
          {!isReady && blocked && t("perm.actionSuffix")}
        </span>
      }
      actions={
        <>
          {screen.isError && (
            <SetupAction
              variant="outline"
              disabled={screen.isFetching}
              onClick={() => void screen.refetch()}
            >
              <Spinner show={screen.isFetching} />
              {t("perm.retryScreenCheck")}
            </SetupAction>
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
      <ul className="divide-y border-y">
        <DeviceRow
          kind="camera"
          state={camera.state}
          tone={cameraTone}
          lost={cameraError && { errorKey: cameraError, retry: retry }}
          onRequest={() => void camera.request()}
        />
        <DeviceRow
          kind="microphone"
          state={microphone.state}
          tone={micTone}
          onRequest={() => void microphone.request()}
        />
        <ScreenAccessRow access={screen} tone={screenTone} />
      </ul>
    </SetupStep>
  );
}
