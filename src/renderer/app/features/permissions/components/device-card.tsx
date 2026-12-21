import { Camera, Mic } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Spinner } from "@/components/motion";
import { Button } from "@/components/ui/button";
import { useCameraPreview } from "../hooks/use-device-preview";
import type { DeviceKind, DeviceState } from "../hooks/use-device-check";
import { useDevicesStore } from "../stores/devices.store";
import { CameraProof, MicProof } from "./device-proof";
import { DevicePicker } from "./device-picker";
import { BlockedPill, GrantedPill, PermissionCard, type PermissionTone } from "./permission-card";

const COPY = {
  camera: {
    icon: Camera,
    name: "perm.cameraName",
    desc: "perm.cameraDesc",
    meta: "perm.metaCamera",
  },
  microphone: { icon: Mic, name: "perm.micName", desc: "perm.micDesc", meta: "perm.metaMic" },
} as const;

type DeviceCardProps = {
  kind: DeviceKind;
  state: DeviceState;
  onRequest: () => void;
  order: number;
  play: boolean;
};

export function DeviceCard({ kind, state, onRequest, order, play }: DeviceCardProps) {
  const { t } = useTranslation();
  const copy = COPY[kind];
  const label = t(copy.name);
  const allowed = state.status === "allowed";
  const deviceId = useDevicesStore((store) =>
    kind === "camera" ? store.cameraId : store.microphoneId,
  );
  const camera = useCameraPreview(kind === "camera" && allowed, deviceId);
  const errorKey = state.status === "denied" ? state.errorKey : camera.error;

  const tone: PermissionTone =
    state.status === "denied" || camera.error
      ? "blocked"
      : allowed
        ? "granted"
        : state.status === "requesting"
          ? "checking"
          : "idle";

  const status = allowed ? (
    camera.error ? (
      <BlockedPill />
    ) : (
      <GrantedPill />
    )
  ) : (
    <>
      {state.status === "denied" && <BlockedPill />}
      <Button
        variant="outline"
        aria-label={t("perm.allowDevice", { label })}
        disabled={state.status === "requesting"}
        onClick={onRequest}
        className="h-9 min-w-22 bg-card px-3.5 text-[0.8125rem] hover:bg-subtle"
      >
        <Spinner show={state.status === "requesting"} />
        {state.status === "requesting"
          ? t("perm.checking")
          : state.status === "denied"
            ? t("perm.tryAgain")
            : t("perm.allowShort")}
      </Button>
    </>
  );

  return (
    <PermissionCard
      order={order}
      play={play}
      icon={copy.icon}
      name={label}
      meta={t(copy.meta)}
      tone={tone}
      desc={t(copy.desc)}
      detail={allowed && <DevicePicker kind={kind} />}
      proof={
        allowed &&
        !camera.error &&
        (kind === "camera" ? (
          <CameraProof videoRef={camera.videoRef} />
        ) : (
          <MicProof id={deviceId} />
        ))
      }
      state={status}
      stateKey={tone}
      note={
        errorKey && (
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
            <p role="alert" className="min-w-0 flex-1 text-pretty text-destructive">
              {t(errorKey, { label })}
            </p>
            {allowed && (
              <Button size="sm" variant="outline" onClick={camera.retry}>
                {t("perm.tryAgain")}
              </Button>
            )}
          </div>
        )
      }
    />
  );
}
