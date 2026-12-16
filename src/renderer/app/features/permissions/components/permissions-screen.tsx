import { useQuery } from "@tanstack/react-query";
import { useId } from "react";
import { useTranslation } from "react-i18next";
import { Fill, Spinner } from "@/components/motion";
import { SectionTitle } from "@/components/section-title";
import { SetupContinue, SetupStep, useAdvance } from "@/features/setup";
import { Button } from "@/components/ui/button";
import { screenAccessQuery } from "../queries/permissions.queries";
import { useDeviceCheck } from "../hooks/use-device-check";
import { DevicePreview } from "./device-preview";
import { DeviceRow } from "./device-row";
import { ScreenAccessRow } from "./screen-access-row";

export function PermissionsScreen() {
  const { t } = useTranslation();
  const listId = useId();
  const camera = useDeviceCheck("camera");
  const microphone = useDeviceCheck("microphone");
  const { advance, refusalKey, isPending } = useAdvance("identity");
  const screen = useQuery(screenAccessQuery());

  const cameraOn = camera.state.status === "allowed";
  const micOn = microphone.state.status === "allowed";
  const screenReady = screen.data ? !screen.data.required || screen.data.granted : false;
  const screenMissing = screen.data ? screen.data.required && !screen.data.granted : false;
  const isReady = cameraOn && micOn && screenReady;
  const allowed = [cameraOn, micOn, screenReady];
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
      error={refusalKey ? t(refusalKey) : screen.isError ? t("perm.screenCheckFailed") : null}
      statusTone={isReady ? "success" : "muted"}
      status={
        isReady ? t("perm.allGranted") : missing > 0 ? t("perm.missing", { count: missing }) : ""
      }
      actions={
        <>
          {screen.isError ? (
            <Button disabled={screen.isFetching} onClick={() => void screen.refetch()}>
              <Spinner show={screen.isFetching} />
              {t("perm.retryScreenCheck")}
            </Button>
          ) : (
            untouched.length > 0 && (
              <Button disabled={isRequesting} onClick={() => void requestAll()}>
                <Spinner show={isRequesting} />
                {allowLabel}
              </Button>
            )
          )}
          <SetupContinue
            variant={untouched.length > 0 ? "outline" : "default"}
            pending={isPending}
            disabled={!isReady}
            onClick={() => advance()}
          />
        </>
      }
    >
      {/* Fills the height left in the window, but stops where the preview reaches 4:3 so both
          cards end level: half the width less the gap, times 0.75, plus the mic bar. */}
      <div className="@container flex min-h-0 flex-1 flex-col">
        <div className="grid min-h-0 flex-1 gap-4 md:max-h-[calc((100cqw-1rem)*0.375+60px)] md:grid-cols-2">
          <DevicePreview cameraOn={cameraOn} micOn={micOn} />

          <section
            aria-labelledby={listId}
            className="flex flex-col overflow-hidden rounded-xl border bg-card"
          >
            <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 border-b px-5 py-4">
              <SectionTitle id={listId} size="label">
                {t("perm.listTitle")}
              </SectionTitle>
              <div className="flex items-center gap-3 text-sm">
                <div className="flex w-24 gap-1.5" aria-hidden>
                  {allowed.map((done, index) => (
                    <Fill
                      key={index}
                      amount={done ? 1 : 0}
                      play={false}
                      className="h-1.5 flex-1 rounded-full bg-muted"
                      fillClassName="bg-success"
                    />
                  ))}
                </div>
                <span className="text-muted-foreground tabular-nums">
                  {t("perm.allowedCount", {
                    count: allowed.filter(Boolean).length,
                    total: allowed.length,
                  })}
                </span>
              </div>
            </div>
            <ul className="flex flex-col">
              <DeviceRow
                kind="camera"
                state={camera.state}
                onRequest={() => void camera.request()}
              />
              <DeviceRow
                kind="microphone"
                state={microphone.state}
                onRequest={() => void microphone.request()}
              />
              <ScreenAccessRow access={screen} />
            </ul>
          </section>
        </div>
      </div>
    </SetupStep>
  );
}
