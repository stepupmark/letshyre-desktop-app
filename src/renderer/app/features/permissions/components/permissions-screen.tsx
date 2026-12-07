import { useQuery } from "@tanstack/react-query";
import { LoaderCircle } from "lucide-react";
import { useTranslation } from "react-i18next";
import { SetupStep, useAdvance } from "@/features/setup";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { screenAccessQuery } from "../queries/permissions.queries";
import { useDeviceCheck } from "../hooks/use-device-check";
import { DevicePreview } from "./device-preview";
import { DeviceRow } from "./device-row";
import { ScreenAccessRow } from "./screen-access-row";

export function PermissionsScreen() {
  const { t } = useTranslation();
  const camera = useDeviceCheck("camera");
  const microphone = useDeviceCheck("microphone");
  const { advance, refusalKey, isPending } = useAdvance("identity");
  const screen = useQuery(screenAccessQuery());

  const cameraOn = camera.state.status === "allowed";
  const micOn = microphone.state.status === "allowed";
  const screenReady = screen.data ? !screen.data.required || screen.data.granted : false;
  const screenMissing = screen.data ? screen.data.required && !screen.data.granted : false;
  const isReady = cameraOn && micOn && screenReady;
  const isRequesting =
    camera.state.status === "requesting" || microphone.state.status === "requesting";
  // Only untouched devices are asked in one go; a denied one has its own Try again.
  const untouched = [camera, microphone].filter((device) => device.state.status === "idle");
  const missing = [!cameraOn, !micOn, screenMissing].filter(Boolean).length;
  const allowLabel =
    untouched.length > 1
      ? t("perm.allowBoth")
      : untouched[0]?.kind === "camera"
        ? t("perm.allowCamera")
        : t("perm.allowMic");

  const requestAll = async () => {
    for (const device of untouched) await device.request();
  };

  return (
    <SetupStep
      title={t("perm.title")}
      lead={t("perm.sub")}
      statusTone={isReady ? "success" : "muted"}
      status={
        isReady ? t("perm.allGranted") : missing > 0 ? t("perm.missing", { count: missing }) : ""
      }
      actions={
        <>
          {screen.isError ? (
            <Button disabled={screen.isFetching} onClick={() => void screen.refetch()}>
              {t("perm.retryScreenCheck")}
            </Button>
          ) : (
            untouched.length > 0 && (
              <Button disabled={isRequesting} onClick={() => void requestAll()}>
                {isRequesting && <LoaderCircle aria-hidden className="animate-spin" />}
                {allowLabel}
              </Button>
            )
          )}
          <Button
            variant={untouched.length > 0 ? "outline" : "default"}
            disabled={!isReady || isPending}
            onClick={() => advance()}
          >
            {isPending ? t("perm.starting") : t("languageSelection.continue")}
          </Button>
        </>
      }
    >
      {/* Fills the height left in the window, so the preview grows without a scroll bar. */}
      <div data-fill className="grid min-h-0 flex-1 gap-4 md:grid-cols-2">
        <DevicePreview cameraOn={cameraOn} micOn={micOn} />

        <ul className="flex flex-col self-start overflow-hidden rounded-xl border bg-card">
          <DeviceRow kind="camera" state={camera.state} onRequest={() => void camera.request()} />
          <DeviceRow
            kind="microphone"
            state={microphone.state}
            onRequest={() => void microphone.request()}
          />
          <ScreenAccessRow access={screen} />
        </ul>
      </div>

      {refusalKey && (
        <Alert variant="destructive">
          <AlertDescription>{t(refusalKey)}</AlertDescription>
        </Alert>
      )}
      {screen.isError && (
        <Alert variant="destructive">
          <AlertDescription>{t("perm.screenCheckFailed")}</AlertDescription>
        </Alert>
      )}
    </SetupStep>
  );
}
