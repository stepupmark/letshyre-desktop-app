import { useQuery } from "@tanstack/react-query";
import { CircleCheck } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Panel } from "@/components/panel";
import { Spinner } from "@/components/motion";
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

  const screenReady = screen.data ? !screen.data.required || screen.data.granted : false;
  const allowed = [
    camera.state.status === "allowed",
    microphone.state.status === "allowed",
    screenReady,
  ];
  const isReady = allowed.every(Boolean);
  const count = allowed.filter(Boolean).length;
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
        (screen.isError || untouched.length > 1) && (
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
            {untouched.length > 1 && (
              <SetupAction
                variant="outline"
                disabled={isRequesting}
                onClick={() => void requestAll()}
              >
                <Spinner show={isRequesting} />
                {t("perm.allowAll")}
              </SetupAction>
            )}
          </>
        )
      }
      statusTone={isReady ? "success" : "muted"}
      status={
        isReady ? (
          <>
            <CircleCheck aria-hidden className="size-4.5" />
            {t("perm.allGranted", { total: allowed.length })}
          </>
        ) : (
          t("perm.grantedCount", { count, total: allowed.length })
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
      </Panel>
    </SetupStep>
  );
}
