import { Camera, LoaderCircle, Mic } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/button";
import { useCameraPreview } from "../hooks/use-device-preview";
import type { DeviceKind, DeviceState } from "../hooks/use-device-check";
import { useDevicesStore } from "../stores/devices.store";
import { CameraProof, MicProof } from "./device-proof";
import { DevicePicker } from "./device-picker";
import { AllowedMark, PermissionCard } from "./permission-card";

const COPY = {
  camera: { icon: Camera, name: "perm.cameraName", desc: "perm.cameraDesc" },
  microphone: { icon: Mic, name: "perm.micName", desc: "perm.micDesc" },
} as const;

type DeviceCardProps = { kind: DeviceKind; state: DeviceState; onRequest: () => void };

export function DeviceCard({ kind, state, onRequest }: DeviceCardProps) {
  const { t } = useTranslation();
  const copy = COPY[kind];
  const label = t(copy.name);
  const allowed = state.status === "allowed";
  const [wasAllowed] = useState(allowed);
  const deviceId = useDevicesStore((store) =>
    kind === "camera" ? store.cameraId : store.microphoneId,
  );
  const camera = useCameraPreview(kind === "camera" && allowed, deviceId);
  const errorKey = state.status === "denied" ? state.errorKey : camera.error;

  const status = allowed ? (
    <AllowedMark quiet={wasAllowed} />
  ) : state.status === "requesting" ? (
    <span className="flex items-center gap-1.5 text-sm text-muted-foreground">
      <LoaderCircle aria-hidden className="size-4 animate-spin" />
      {t("perm.requesting")}
    </span>
  ) : (
    <Button variant="outline" aria-label={t("perm.allowDevice", { label })} onClick={onRequest}>
      {state.status === "denied" ? t("perm.tryAgain") : t("perm.allowShort")}
    </Button>
  );

  return (
    <PermissionCard
      icon={copy.icon}
      name={label}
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
      stateKey={state.status}
      done={allowed}
      note={
        errorKey && (
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
            <p role="alert" className="min-w-0 flex-1 text-sm text-pretty text-destructive">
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
