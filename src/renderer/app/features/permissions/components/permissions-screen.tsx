import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { useSessionStore } from "@/features/session";
import { Panel } from "@/components/panel";
import { Spinner } from "@/components/motion";
import { Button } from "@/components/ui/button";
import { SetupAction, SetupContinue, SetupStep, useAdvance } from "@/features/setup";
import { screenAccessQuery } from "../queries/permissions.queries";
import { useDeviceCheck } from "../hooks/use-device-check";
import { DeviceRow } from "./device-row";
import { ScreenAccessRow } from "./screen-access-row";
import { WifiAccessRow } from "./wifi-access-row";

export function PermissionsScreen() {
  const { t } = useTranslation();
  const camera = useDeviceCheck("camera");
  const microphone = useDeviceCheck("microphone");
  const { advance, refusalKey, isPending } = useAdvance("identity");
  const screen = useQuery(screenAccessQuery());
  const practice = useSessionStore((state) => state.snapshot.practice);
  const [isAsking, setIsAsking] = useState(false);

  const screenReady = screen.data ? !screen.data.required || screen.data.granted : false;
  const allowed = [
    camera.state.status === "allowed",
    microphone.state.status === "allowed",
    screenReady,
  ];
  const isReady = allowed.every(Boolean);
  const isRequesting =
    camera.state.status === "requesting" || microphone.state.status === "requesting";
  // Only untouched devices are asked in one go; a denied one has its own Try again.
  const untouched = [camera, microphone].filter((device) => device.state.status === "idle");

  const requestAll = async () => {
    setIsAsking(true);
    for (const device of untouched) await device.request();
    setIsAsking(false);
  };

  return (
    <SetupStep
      title={t("perm.title")}
      lead={t(practice ? "perm.subPractice" : "perm.sub")}
      busy={isPending || isRequesting}
      error={refusalKey ? t(refusalKey) : screen.isError ? t("perm.screenCheckFailed") : null}
      aside={
        screen.isError && (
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
          </>
        )
      }
      status={
        isReady && (
          <span className="sr-only">{t("perm.allGranted", { total: allowed.length })}</span>
        )
      }
      actions={<SetupContinue pending={isPending} disabled={!isReady} onClick={() => advance()} />}
    >
      <Panel>
        <ul>
          <DeviceRow
            kind="camera"
            state={camera.state}
            onRequest={(id) => void camera.request(id)}
          />
          <DeviceRow
            kind="microphone"
            state={microphone.state}
            onRequest={(id) => void microphone.request(id)}
          />
          <ScreenAccessRow
            access={screen}
            tone={
              screenReady
                ? "granted"
                : screen.isPending
                  ? "checking"
                  : screen.data
                    ? "blocked"
                    : "idle"
            }
          />
          <WifiAccessRow />
        </ul>
        {(untouched.length > 0 || isAsking) && (
          <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3 border-t px-6 py-4">
            <p className="text-sm text-muted-foreground">{t("perm.allowNote")}</p>
            <Button
              className="h-11 press px-5 text-base"
              disabled={isRequesting}
              onClick={() => void requestAll()}
            >
              <Spinner show={isAsking} />
              {t("perm.allowBoth")}
            </Button>
          </div>
        )}
      </Panel>
    </SetupStep>
  );
}
