import { useQuery } from "@tanstack/react-query";
import { Camera, LoaderCircle, Mic } from "lucide-react";
import { useTranslation } from "react-i18next";
import { SetupStep, useAdvance } from "@/features/setup";
import { LevelMeter } from "@/features/voice";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { screenAccessQuery } from "../queries/permissions.queries";
import { useDeviceCheck } from "../hooks/use-device-check";
import { useDevicePreview } from "../hooks/use-device-preview";
import { useDevicesStore } from "../stores/devices.store";
import { DeviceRow } from "./device-row";
import { ScreenAccessRow } from "./screen-access-row";

export function PermissionsScreen() {
  const { t } = useTranslation();
  const camera = useDeviceCheck("camera");
  const microphone = useDeviceCheck("microphone");
  const { cameraId, microphoneId } = useDevicesStore();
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
  const { videoRef, level, cameraError, retryCamera } = useDevicePreview(
    { on: cameraOn, id: cameraId },
    { on: micOn, id: microphoneId },
  );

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
      <div className="grid items-start gap-4 md:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)]">
        <section
          aria-label={t("perm.previewLabel")}
          className="flex flex-col overflow-hidden rounded-xl border bg-card"
        >
          <div className="relative grid aspect-video place-items-center bg-interview-panel text-background">
            {cameraOn && cameraError ? (
              <span className="flex flex-col items-center gap-3 px-6 text-center text-sm text-background/80">
                <span role="alert">{t(cameraError, { label: t("perm.cameraName") })}</span>
                <Button size="sm" variant="secondary" onClick={retryCamera}>
                  {t("perm.tryAgain")}
                </Button>
              </span>
            ) : cameraOn ? (
              <video
                ref={videoRef}
                autoPlay
                muted
                playsInline
                onPlaying={(event) => {
                  event.currentTarget.dataset.playing = "";
                }}
                className="absolute inset-0 size-full -scale-x-100 object-cover opacity-0 transition-opacity duration-(--duration-slow) data-playing:opacity-100"
              />
            ) : (
              <span className="flex flex-col items-center gap-2 px-6 text-center text-sm text-background/80">
                <Camera aria-hidden className="size-6" />
                {t("perm.previewEmpty")}
              </span>
            )}
          </div>
          <div className="flex min-h-12 flex-wrap items-center gap-x-3 gap-y-1 border-t bg-surface-tint px-4 py-2 text-sm">
            <Mic aria-hidden className="size-4 shrink-0 text-muted-foreground" />
            {micOn ? (
              <>
                <LevelMeter level={level} />
                <span className="text-muted-foreground">{t("perm.speakToTest")}</span>
              </>
            ) : (
              <span className="text-muted-foreground">{t("perm.micEmpty")}</span>
            )}
          </div>
        </section>

        <ul className="flex flex-col overflow-hidden rounded-xl border bg-card">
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
